# Архитектура распределённой системы микросервисов «UrFU HeatBalance»

Данный документ содержит архитектурные схемы и диаграммы взаимодействия компонентов системы для включения в раздел **«Приложение»** отчёта по производственной/летней практике.

---

## 1. Общая архитектурная схема системы (High-Level Architecture)

```mermaid
flowchart TB
    subgraph Clients ["Клиентский уровень & Внешние источники"]
        UserBrowser["🌐 Веб-браузер пользователя (React 19 SPA)"]
        IoTSensors["📡 Промышленные IoT-датчики / Контроллеры (15 типов)"]
    end

    subgraph EntryPoint ["Точка входа & Безопасность"]
        Nginx["🛡️ Nginx Reverse Proxy / SSL (Port 80 / 443)"]
        YarpGW["🚪 YARP API Gateway (Port 8080)"]
    end

    subgraph AuthLayer ["Аутентификация & Управление доступом"]
        AuthService["🔑 Auth Service (OpenIddict / Identity) [Port 5001]"]
        AuthDB[("🗄️ PostgreSQL (Auth DB)")]
    end

    subgraph CoreServices ["Сервисы управления данными и расчётами"]
        DatasetService["📁 Dataset Service [Port 5100]"]
        RunService["⚡ Run Service (История расчётов) [Port 5200]"]
        ReportService["📄 Report Service (Генерация PDF) [Port 5300]"]
        
        DatasetDB[("🗄️ PostgreSQL (Datasets DB)")]
        RunDB[("🗄️ SQLite / DB (Runs DB)")]
        RedisCache[("⚡ Redis Cache 7.0 [Port 6379]")]
    end

    subgraph CalculationEngines ["Микросервисы расчёта тепловых балансов"]
        ConveyorMS["⚙️ Conveyor Kiln Service [Port 5101]"]
        ChamberMS["🔥 Chamber Kiln Service [Port 5102]"]
        ElectricMS["⚡ Electric Kiln Service [Port 5103]"]
        DrumMS["🧪 Drum Dryer Service [Port 5104]"]
    end

    subgraph MessageBus ["Событийно-ориентированная шина сообщений (Event Bus)"]
        RabbitMQ["🐰 RabbitMQ 3.x (MassTransit) [Port 5672]"]
    end

    subgraph IIoTLayer ["Промышленный IoT и Телеметрия"]
        IoTService["🌐 IoT Service [Port 5400]"]
        IoTDB[("🗄️ PostgreSQL (IoT DB)")]
    end

    subgraph AnalyticsLayer ["Интеллектуальная предиктивная аналитика"]
        AnalyticsService["📈 Analytics Service (.NET 10) [Port 5007]"]
    end

    %% Маршрутизация трафика
    UserBrowser -->|"HTTPS (Порт 443)"| Nginx
    IoTSensors -->|"HTTP POST /api/v1/iot/telemetry (X-Device-Token)"| Nginx
    Nginx -->|"Статика SPA"| UserBrowser
    Nginx -->|"REST API /api/*"| YarpGW

    %% YARP Gateway маршруты
    YarpGW -->|" /connect/*, /Identity/*, /api/auth/*"| AuthService
    YarpGW -->|" /api/v1/datasets/*"| DatasetService
    YarpGW -->|" /api/v1/runs/*"| RunService
    YarpGW -->|" /api/v1/reports/*"| ReportService
    YarpGW -->|" /api/v1/conveyor/*"| ConveyorMS
    YarpGW -->|" /api/v1/chamber/*"| ChamberMS
    YarpGW -->|" /api/v1/electric/*"| ElectricMS
    YarpGW -->|" /api/v1/drum/*"| DrumMS
    YarpGW -->|" /api/v1/iot/*"| IoTService
    YarpGW -->|" /api/v1/analytics/* (Admin Only)"| AnalyticsService

    %% Базы данных и кэш
    AuthService <--> AuthDB
    DatasetService <--> DatasetDB
    DatasetService <--> RedisCache
    RunService <--> RunDB
    IoTService <--> IoTDB

    %% Шина сообщений RabbitMQ
    IoTService -->|"TelemetryReceivedEvent"| RabbitMQ
    RabbitMQ -->|"Consume TelemetryReceivedEvent"| IoTService
    IoTService -->|"SaveRunCommand"| RabbitMQ
    RabbitMQ -->|"Consume SaveRunCommand"| RunService
    DatasetService -->|"DatasetDeletedEvent"| RabbitMQ

    %% Прямые вызовы расчётных модулей
    IoTService -->|"HTTP CalculateAsync"| ConveyorMS
    IoTService -->|"HTTP CalculateAsync"| ChamberMS
    IoTService -->|"HTTP CalculateAsync"| ElectricMS
    IoTService -->|"HTTP CalculateAsync"| DrumMS
    RunService -->|"HTTP CalculateAsync"| ConveyorMS
    RunService -->|"HTTP CalculateAsync"| ChamberMS
    RunService -->|"HTTP CalculateAsync"| ElectricMS
    RunService -->|"HTTP CalculateAsync"| DrumMS

    %% Агрегация данных для Аналитики
    AnalyticsService -.->|"HTTP GET /api/v1/runs"| RunService
    AnalyticsService -.->|"HTTP GET /api/v1/datasets?all=true"| DatasetService
    AnalyticsService -.->|"HTTP GET /api/v1/iot/groups & telemetry"| IoTService
```

---

## 2. Диаграмма потоков данных при обработке IoT-телеметрии и расчётов (Event-Driven Data Flow)

```mermaid
sequenceDiagram
    autonumber
    actor Sensor as 📡 Датчик / Эмулятор
    participant Nginx as 🛡️ Nginx Gateway
    participant IoT as 🌐 IoT Service
    participant Rabbit as 🐰 RabbitMQ (MassTransit)
    participant Calc as ⚙️ Calculation Service (Печь)
    participant Run as ⚡ Run Service
    participant DB as 🗄️ PostgreSQL (IoT DB)

    Note over Sensor, IoT: 1. Поступление телеметрии
    Sensor->>Nginx: POST /api/iot/telemetry (Header: X-Device-Token)
    Nginx->>IoT: Проксирование запроса
    IoT->>DB: Проверка токена и запись TelemetryLog (Status = Pending)
    IoT->>Rabbit: Publish(TelemetryReceivedEvent)
    IoT-->>Sensor: 202 Accepted (logId)

    Note over Rabbit, Run: 2. Асинхронный расчёт и сохранение
    Rabbit->>IoT: Deliver TelemetryReceivedEvent to TelemetryReceivedConsumer
    IoT->>IoT: Загрузка шаблона датасета и объединение с телеметрией
    IoT->>Calc: HTTP POST /api/v1/{furnace}/calculate (MergedPayloadJson)
    Calc-->>IoT: Ответ с тепловым балансом и КПД (η)
    IoT->>DB: Обновление TelemetryLog (Status = Success, КПД, ResultJson)
    IoT->>Rabbit: Publish(SaveRunCommand)
    Rabbit->>Run: Deliver SaveRunCommand to SaveRunConsumer
    Run->>Run: Сохранение результата в историю расчётов (CalculationRunEntity)
```

---

## 3. Диаграмма архитектуры модуля предиктивной аналитики (Analytics & Optimization Flow)

```mermaid
flowchart LR
    subgraph Client ["Клиентский уровень"]
        AdminUser["👨‍💼 Администратор (AnalyticsPage.jsx)"]
    end

    subgraph Gateway ["Шлюз API"]
        GW["YARP API Gateway<br/>/api/analytics/*"]
    end

    subgraph AnalyticsMS ["HeatBalance.AnalyticsService (.NET 10)"]
        AC["AnalyticsController<br/>[Authorize(Policy = Admin)]"]
        AE["AnalyticsEngine<br/>(Ядро расчётов)"]
        
        subgraph Algorithms ["Математико-статистические алгоритмы"]
            A1["📈 Скользящее среднее (SMA, N=5)<br/>+ Вектор тренда (Slope)"]
            A2["⚠️ Детекция аномалий (Z-Score)<br/>|z| >= 2.0 (Warning)<br/>|z| >= 3.0 (Critical)"]
            A3["📉 Прогноз деградации (МНК)<br/>y = a + bt<br/>Срок достижения порога 15%"]
            A4["💡 Рекомендации по оптимизации<br/>Benchmark Matching с лучшим КПД<br/>Расчёт требуемых Δ% параметров"]
        end
    end

    subgraph DataSources ["Источники данных системы"]
        RS["RunService<br/>(История расчётов 4 типов печей)"]
        DS["DatasetService<br/>(Метаданные установок)"]
        IS["IoTService<br/>(Группы и телеметрия)"]
    end

    AdminUser -->|"HTTP GET /api/analytics/summary"| GW
    GW -->|"JWT Bearer + Admin Policy"| AC
    AC --> AE
    
    AE -->|"GetAllRunsAsync"| RS
    AE -->|"GetAllDatasetsAsync"| DS
    AE -->|"GetGroups & Telemetry"| IS

    AE --> Algorithms
    Algorithms --> AE
    AE -->|"AnalyticsSummaryDto / Trend / Anomalies / Forecast"| AC
    AC -->|"JSON Response"| AdminUser
```

---

## 4. Сводная таблица протоколов взаимодействия и портов

| Компонент / Микросервис | Внутренний порт | Внешний порт | Протокол | Тип взаимодействия | Назначение |
|---|---|---|---|---|---|
| **Nginx Reverse Proxy** | `80`, `443` | `80`, `443` | HTTP / HTTPS | Входная точка | SSL-терминация, отдача React SPA, проксирование `/api/*` |
| **YARP API Gateway** | `8080` | — | HTTP / REST | Reverse Proxy | Маршрутизация, трансформация URL, балансировка |
| **Auth Service** | `8080` | `5001` | HTTP / REST | Синхронный | Аутентификация, OpenIddict JWT токены, RBAC |
| **Dataset Service** | `8080` | `5100` | HTTP / REST | Синхронный | CRUD технологических датасетов, кэширование |
| **Run Service** | `8080` | `5200` | HTTP / AMQP | Смешанный | Хранение истории расчётов, обработка `SaveRunCommand` |
| **Report Service** | `8080` | `5300` | HTTP / REST | Синхронный | Формирование PDF-отчётов по тепловому балансу |
| **Conveyor Kiln Service** | `8080` | `5101` | HTTP / REST | Синхронный | Расчёт баланса конвейерной сушильной печи |
| **Chamber Kiln Service** | `8080` | `5102` | HTTP / REST | Синхронный | Расчёт баланса камерной сушильной печи |
| **Electric Kiln Service** | `8080` | `5103` | HTTP / REST | Синхронный | Расчёт баланса электрической сушильной печи |
| **Drum Dryer Service** | `8080` | `5104` | HTTP / REST | Синхронный | Расчёт баланса сушильного барабана |
| **IoT Service** | `8080` | `5400` | HTTP / AMQP | Смешанный | Сбор телеметрии с 15 датчиков, группы, события |
| **Analytics Service** | `8080` | `5007` | HTTP / REST | Синхронный | SMA тренды, Z-score аномалии, деградация, оптимизация |
| **RabbitMQ Message Bus**| `5672`, `15672`| `5672`, `15672`| AMQP | Асинхронный | Шина событий MassTransit (`TelemetryReceivedEvent` и др.) |
| **Redis Cache** | `6379` | `6379` | RESP (TCP) | Синхронный | Распределённый кэш датасетов и сессий |
| **PostgreSQL Database** | `5432` | — | TCP / SQL | Хранилище | Реляционные базы данных `auth`, `datasets`, `iot` |
