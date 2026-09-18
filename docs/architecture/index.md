# Архитектура системы

## 1. Общие архитектурные принципы

Система «UrFU HeatBalance» построена в соответствии с принципами микросервисной сервисно-ориентированной архитектуры (Service-Oriented Architecture, SOA) и предметно-ориентированного проектирования (Domain-Driven Design, DDD).

Каждый функциональный блок системы вынесен в изолированный автономный сервис со своей зоной ответственности, собственным жизненным циклом развёртывания и изолированным хранилищем данных (Database-per-Service pattern).

```mermaid
flowchart TB
    subgraph Clients ["Клиентский уровень"]
        SPA["Веб-интерфейс пользователя (React 19 SPA)"]
        IoT["Промышленные контроллеры и IoT-датчики"]
    end

    subgraph Edge ["Периметр и шлюз"]
        Nginx["Nginx Reverse Proxy / SSL (Порты 80, 443)"]
        Gateway["YARP API Gateway (Порт 8080)"]
    end

    subgraph Core ["Сервисы ядра и безопасности"]
        Auth["Auth Service (OpenIddict)"]
        Dataset["Dataset Service (PostgreSQL + Redis)"]
        Run["Run Service (История расчётов)"]
        Report["Report Service (Генерация PDF)"]
    end

    subgraph Engines ["Вычислительные движки печей"]
        Chamber["Chamber Kiln Service"]
        Conveyor["Conveyor Kiln Service"]
        Electric["Electric Kiln Service"]
        Drum["Drum Dryer Service"]
    end

    subgraph Advanced ["Телеметрия и аналитика"]
        IoTService["IoT Service (PostgreSQL)"]
        Analytics["Analytics Service (.NET 10)"]
    end

    subgraph Bus ["Событийная шина"]
        Rabbit["RabbitMQ (MassTransit)"]
    end

    SPA --> Nginx
    IoT --> Nginx
    Nginx --> Gateway
    Gateway --> Auth
    Gateway --> Dataset
    Gateway --> Run
    Gateway --> Report
    Gateway --> Engines
    Gateway --> IoTService
    Gateway --> Analytics

    IoTService --> Rabbit
    Rabbit --> Run
    Rabbit --> IoTService
```

## 2. Уровни системы

1. **Клиентский уровень (Frontend)**: современное веб-приложение на базе React 19 и Ant Design с поддержкой адаптивного интерфейса и динамической темы оформления.
2. **Уровень периметра (Edge & Gateway)**: реверс-прокси Nginx с SSL-терминацией и шлюз API на базе Microsoft YARP.
3. **Уровень прикладных сервисов (Backend Microservices)**: 10 специализированных сервисов на платформе .NET 10.
4. **Уровень шины сообщений и кэширования**: брокер RabbitMQ с библиотекой MassTransit и распределённый кэш Redis 7.0.
5. **Уровень хранения данных (Persistence)**: реляционная СУБД PostgreSQL с независимыми схемами для сервисов авторизации, датасетов и IoT.
