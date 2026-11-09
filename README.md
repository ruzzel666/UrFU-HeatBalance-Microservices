# UrFU HeatBalance — Промышленная IIoT-платформа теплотехнических расчётов и предиктивной аналитики

[![Platform](https://img.shields.io/badge/.NET-10.0-512BD4?logo=dotnet)](https://dotnet.microsoft.com/)
[![Frontend](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev/)
[![Version](https://img.shields.io/badge/Version-1.6.6-orange?logo=git)](https://github.com/ruzzel666/UrFU-HeatBalance-Microservices)
[![UI Library](https://img.shields.io/badge/Ant_Design-6.x-0170FE?logo=antdesign)](https://ant.design/)
[![Message Broker](https://img.shields.io/badge/RabbitMQ-3.x-FF6600?logo=rabbitmq)](https://www.rabbitmq.com/)
[![Cache](https://img.shields.io/badge/Redis-7.x-DC382D?logo=redis)](https://redis.io/)
[![Database](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql)](https://www.postgresql.org/)
[![Documentation](https://img.shields.io/badge/Docs-VitePress-42B883?logo=vite)](https://heatbalance.online)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**«UrFU HeatBalance»** — распределённый высоконагруженный программный комплекс кафедры «Теплофизика и информатика в металлургии» ИНМТ УрФУ. Платформа объединяет математические модели термодинамических расчётов металлургических печей, систему сбора телеметрии промышленного интернета вещей (IIoT) и математический аппарат предиктивной аналитики технического состояния агрегатов.

---

## 🚀 Ключевые возможности системы

### 1. Расчёт тепловых балансов 4 типов металлургических печей
* **Камерная сушильная печь** (с рециркуляцией и без рециркуляции газов).
* **Сушильный барабан** (горение топлива, баланс сушильного пространства и тепловой баланс барабана).
* **Электрическая сушильная печь** (расчёт электронагревателей ТЭНов, баланс по зонам).
* **Конвейерная сушильная печь** (позонный температурный профиль, баланс движущегося пода).

### 2. Подсистема промышленного интернета вещей (IIoT)
* **15 классов датчиков КИПиА**: термопары рабочих зон и стенок (ТХА, Pt100), пирометры, датчики давления газа и воздуха, расходомеры ($\alpha, \Delta\alpha$), влагомеры сырья, газоанализаторы ($CO_2, O_2, CO$), амперметры/вольтметры, весовые терминалы.
* **Технологические группы (Device Groups)**: объединение датчиков в виртуальные цифровые двойники печей.
* **Алгоритм JSON Deep Merge**: интерполяция телеметрии к единой временной метке и динамическое слияние показаний КИПиА поверх проектного шаблона датасета.
* **Отказоустойчивость**: интеграция с расчётными микросервисами через политики Polly (Retry, Circuit Breaker).
* **Аппаратная безопасность**: авторизация полевых контроллеров по криптографическим токенам `X-Device-Token`.

### 3. Интеллектуальная предиктивная аналитика
* **Конвейер нормализации**: сведение данных ручных расчётов (`RunService`), техкарт (`DatasetService`) и телеметрии (`IoTService`) в единый хронологический ряд `CalculationDataRecord`.
* **Фильтрация шума (SMA)**: простое скользящее среднее с окном $N=5$ для выявления истинного тренда термического КПД ($\eta$).
* **Детекция технологических аномалий (Z-Score)**: классификация отклонений по правилу трёх сигм ($|z| \ge 2.0$ — предупреждение, $|z| \ge 3.0$ — критическая авария: прогар футеровки, обрыв ТЭНа).
* **Прогнозирование износа футеровки (МНК)**: линейная экстраполяция темпа деградации КПД ($\eta(t) = a + bt$) и вычисление даты планово-предупредительного ремонта (ППР).
* **Исторический бенчмаркинг**: поиск эталонного режима ($\eta_{\max}$) и автоматические рекомендации по энергосбережению.

### 4. Безопасность и сквозная изоляция данных (Per-User Isolation)
* **Аутентификация**: OAuth2 / OpenID Connect на базе **OpenIddict** (JWT Bearer tokens).
* **Изоляция на уровне СУБД (EF Core Global Query Filters)**: автоматическое ограничение `WHERE OwnerId = @userId` на все запросы к базе данных.
* **Ролевая модель (RBAC)**: обычный инженер изолированно видит только свои печи и расчёты; администратор имеет доступ к глобальному техническому аудиту (`all = true`).

### 5. Экспорт отчётности и интеграция
* Формирование официальных теплотехнических ведомостей и актов расчёта в **PDF (QuestPDF)** и **Excel (.xlsx, OpenXML)**.
* Экспорт данных в машиночитаемые форматы **CSV, JSON, XML**.

### 6. Интерактивная визуализация и тепловые карты печей
* **Компонент ThermalMap**: интеграция во все 4 калькулятора печей и панель диспетчеризации IIoT.
* **3 режима отображения**: 2D продольный разрез рабочего пространства, разрез футеровки стенок и свода, полноценный 3D цифровой двойник.
* **Инструменты 3D сцены**: свободная орбитальная камера (OrbitControls), динамический срез корпуса (клиппинг 0–100%) для инспекции внутреннего пространства и горелок, каркасный режим (wireframe).
* **Спектральная шкала Turbo (20–1250 °C)** с автоматическим расчётом динамических изотерм и инспекцией значений в любой точке.
* **Слайдер времени (Time Slider)**: мультимедийное воспроизведение прогрева садки и футеровки во времени.

### 7. Современный пользовательский интерфейс и документация
* **Frontend на React 19** с компонентами Ant Design 6.x, TanStack Query v5 и расчетами в фоновом Web Worker.
* **Живой расчет в реальном времени (Split-Pane)**: мгновенный параллельный расчет теплового баланса при вводе технологических параметров.
* **Интеллектуальные поля с размерностями (UnitAwareInput)**: автоматический перевод между физическими единицами (температура, масса, давление, время).
* **Регулируемая ширина столбцов (Resizable Columns)**: drag-to-resize границ колонок в таблице истории расчётов с автоматическим сохранением пропорций в `localStorage` и сбросом в один клик.
* **Мульти-темизация**: 4 цветовые темы (Light, Dark, Emerald, Ocean) с сохранением состояния.
* **Эргономика и навигация**: сворачиваемый сайдбар, прямой доступ к разделу «Аналитика» и кнопка быстрого перехода к технической документации.
* **Мобильная адаптивность**: всплывающее меню Drawer, адаптивные таблицы, полная поддержка смартфонов и планшетов.
* **База знаний и портал документации**: открытый портал на базе **VitePress** ([heatbalance.online](https://heatbalance.online)).

---

## 🏗️ Архитектура распределённой системы

Система построена на принципах Domain-Driven Design (DDD), Database-per-Service и событийно-ориентированной архитектуры (EDA):

```
                                      [ Клиентские приложения ]
                     ┌───────────────────────────┴───────────────────────────┐
                     ▼                                                       ▼
        Веб-интерфейс (React 19 SPA)                          Полевые датчики и ПЛК (15 типов КИПиА)
                     │                                                       │
                     └───────────────────────────┬───────────────────────────┘
                                                 ▼ (HTTPS / TLS 1.3)
                                      [ Nginx Reverse Proxy ]
                                                 │ (:80 / :443)
                                                 ▼
                                     [ YARP API Gateway ] (:8080)
                                                 │
         ┌──────────────┬────────────────┬───────┴────────┬───────────────┬────────────────┐
         ▼              ▼                ▼                ▼               ▼                ▼
     AuthService   DatasetService   RunService       ReportService    IoTService    AnalyticsService
      (:5001)        (:5100)          (:5200)          (:5300)          (:5400)         (:5007)
         │              │                │                                │                │
      Postgres       Postgres         Postgres                         Postgres       Агрегация KPI,
    (auth_db)     (datasets_db)       (runs_db)                        (iot_db)       SMA, Z-Score,
                        │                                                                МНК
                    Redis 7.0
                   Cache-Aside
                        │
                        └───────────────────────┬─────────────────────────┘
                                                ▼
                                    [ RabbitMQ 3.x / MassTransit ]
                                      (Событийная шина: EDA)
                                                ▲
         ┌───────────────────┬──────────────────┴────────────────┬───────────────────┐
         ▼                   ▼                                   ▼                   ▼
  ChamberKilnService   ConveyorKilnService              ElectricKilnService    DrumDryerService
       (:5102)             (:5101)                            (:5103)              (:5104)
```

### Сводная таблица микросервисов:

| Сервис | Порт | Технология | База данных / Хранилище | Назначение |
|---|---|---|---|---|
| **Nginx** | `80`, `443` | Nginx Alpine | — | SSL-терминация, статика SPA и проксирование |
| **HeatBalance.Gateway** | `8080` / `5000` | YARP (.NET 10) | — | Маршрутизация API, балансировка, Health Checks |
| **HeatBalance.Auth** | `5001` | OpenIddict (.NET 10) | PostgreSQL (`heat_balance_auth`) | Сервер авторизации, токены JWT Bearer, RBAC |
| **HeatBalance.DatasetService** | `5100` | ASP.NET Core (.NET 10) | PostgreSQL + Redis 7.0 | Управление наборами данных и технологическими картами |
| **HeatBalance.RunService** | `5200` | ASP.NET Core (.NET 10) | PostgreSQL (`heat_balance_runs`) | Хранение истории запусков расчётов |
| **HeatBalance.ReportService** | `5300` | QuestPDF (.NET 10) | — | Генерация отчётов в форматах PDF и Excel |
| **HeatBalance.IoTService** | `5400` | MassTransit (.NET 10) | PostgreSQL (`heat_balance_iot`) | Приём телеметрии, 15 классов датчиков, Deep Merge |
| **HeatBalance.AnalyticsService** | `5007` | ASP.NET Core (.NET 10) | — | Предиктивная аналитика: SMA, Z-Score, МНК |
| **HeatBalance.ChamberKilnService**| `5102` | .NET 10 Math Engine | — | Математический расчёт камерной сушильной печи |
| **HeatBalance.ConveyorKilnService**| `5101`| .NET 10 Math Engine | — | Математический расчёт конвейерной сушильной печи |
| **HeatBalance.ElectricKilnService**| `5103`| .NET 10 Math Engine | — | Математический расчёт электрической сушильной печи |
| **HeatBalance.DrumDryerService** | `5104` | .NET 10 Math Engine | — | Математический расчёт сушильного барабана |
| **Frontend** | `3000` / `5173` | React 19, Ant Design 5 | LocalStorage | Пользовательский интерфейс, дашборды, IoT-панель |
| **Docs** | `5174` | VitePress, Vue 3 | — | База знаний и интерактивная документация |

---

## 💻 Быстрый запуск в Docker Compose

Полный стек (16 контейнеров: микросервисы, базы данных, брокер, кэш, фронтенд и документация) разворачивается одной командой.

### Предварительные требования:
* [Docker Desktop](https://www.docker.com/products/docker-desktop/) (v24+) с установленным Docker Compose v2.

### Запуск:
1. Клонируйте репозиторий:
   ```bash
   git clone https://github.com/ruzzel666/UrFU-HeatBalance-Microservices.git
   cd UrFU-HeatBalance-Microservices
   ```
2. Настройте файл переменных окружения:
   ```bash
   cp .env.example .env
   # Задайте надежные пароли для POSTGRES_PASSWORD, ADMIN_SEED_PASSWORD, RUN_SERVICE_SECRET и SMTP
   ```
3. Соберите и запустите контейнеры в фоновом режиме:
   ```bash
   docker compose up --build -d
   ```
4. Сервисы станут доступны по адресам:
   * **Веб-интерфейс платформы**: [http://localhost](http://localhost) (или [http://localhost:3000](http://localhost:3000))
   * **Портал документации (VitePress)**: [http://localhost/docs](http://localhost/docs) (или [https://heatbalance.online](https://heatbalance.online))
   * **Шлюз API (YARP Gateway)**: [http://localhost:5000](http://localhost:5000)
   * **Сервер аутентификации (Auth)**: [http://localhost:5001](http://localhost:5001)
   * **RabbitMQ Management UI**: [http://localhost:15672](http://localhost:15672) *(гость: `guest` / `guest`)*
   * **Redis Cache**: `localhost:6379`
   * **PostgreSQL СУБД**: `localhost:5432` *(пользователь: `postgres`, пароль: задается в `.env`)*

---

## 🛠️ Запуск для локальной разработки (Dev Mode)

### Предварительные требования:
* **.NET 10 SDK** ([скачать .NET 10](https://dotnet.microsoft.com/download))
* **Node.js 20+** и пакетный менеджер **npm**
* Локальные или контейнеризированные экземпляры **PostgreSQL 15**, **Redis 7** и **RabbitMQ 3.x**

### 1. Запуск серверной части (.NET 10):
1. Перейдите в каталог бэкенда:
   ```powershell
   cd backend/HeatBalanceSystem2
   ```
2. Автоматический параллельный запуск всех микросервисов:
   ```powershell
   ./run-microservices.ps1
   ```
   *Скрипт выполнит `dotnet restore`, `dotnet build` и откроет каждый микросервис в отдельном консольном процессе.*

### 2. Запуск клиентской части (React 19):
1. Перейдите в каталог фронтенда:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
2. Интерфейс запустится по адресу [http://localhost:5173](http://localhost:5173) с поддержкой Hot Module Replacement (HMR).

### 3. Запуск портала документации (VitePress):
```bash
cd docs
npm install
npm run docs:dev
```
Документация запустится по адресу [http://localhost:5174](http://localhost:5174).

---

## 🧪 Тестирование и верификация

### Запуск модульных тестов бэкенда (xUnit):
Прогон тестов математических моделей, интерполяторов и алгоритмов предиктора:
```bash
cd backend/HeatBalanceSystem2
dotnet test --logger "console;verbosity=detailed"
```

### Проверка сборки фронтенда:
```bash
cd frontend
npm run build
```

### CI/CD Пайплайн (Jenkins):
В корне репозитория настроен [`Jenkinsfile`](file:///c:/Users/gnz29/Documents/GitHub/UrFU-HeatBalance-Microservices/Jenkinsfile), выполняющий автоматизированные шаги конвейера:
1. **Checkout**: получение исходного кода из ветки `main`.
2. **Backend Restore & Build**: компиляция всех микросервисов под .NET 10.
3. **Unit Testing**: выполнение тестов xUnit с публикацией отчёта.
4. **Frontend Build**: линтинг и сборка статического бандла через Vite.
5. **Docker Build & Push**: сборка мультистейдж Docker-образов для всех микросервисов.
6. **Deployment**: автоматическое бесшовное обновление контейнеров в оркестраторе.

---

## 📚 База знаний и документация проекта

Проект сопровождается подробной интерактивной документацией, созданной по методологии **Docs as Code** на движке VitePress:
* Официальный портал: **[https://heatbalance.online](https://heatbalance.online)**
* Исходные тексты документации: каталог [`docs/`](file:///c:/Users/gnz29/Documents/GitHub/UrFU-HeatBalance-Microservices/docs)
* Разделы базы знаний:
  * [Концепция и общая архитектура](https://heatbalance.online/architecture/)
  * [Событийная шина RabbitMQ и кэширование Redis](https://heatbalance.online/architecture/event-bus)
  * [Промышленный IoT и реестр 15 типов датчиков](https://heatbalance.online/iot/)
  * [Алгоритмы группировки и слияния телеметрии (Deep Merge)](https://heatbalance.online/iot/groups)
  * [Предиктивная аналитика, Z-Score и прогнозирование износа МНК](https://heatbalance.online/analytics/)
  * [Спецификации REST API и OpenAPI](https://heatbalance.online/api/)
  * [Руководства оператора и системного администратора](https://heatbalance.online/guides/user)

---

## 👥 Авторы и академическая принадлежность

* **Разработчик**: Зайцев Георгий Николаевич (студент маг. программы 09.04.02/33.15, группа НМТМ-153901)
* **Научный руководитель**: Истомин А.С.
* **Кафедра**: «Теплофизика и информатика в металлургии» (ТИМ)
* **Институт**: Институт новых материалов и технологий (ИНМТ)
* **Университет**: ФГАОУ ВО «Уральский федеральный университет имени первого Президента России Б.Н. Ельцина» (УрФУ), г. Екатеринбург, 2026 г.