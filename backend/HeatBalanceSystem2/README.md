# Микросервисная система тепловых расчетов (Бэкенд)

Этот каталог содержит исходный код бэкенда информационной системы «Тепловой баланс», разработанный на платформе **.NET 9**.

## Структура каталога

* **src/Gateway/HeatBalance.Gateway** — шлюз API на базе YARP (маршрутизация запросов к микросервисам).
* **src/Auth/HeatBalance.Auth** — сервер авторизации на базе OpenIddict (OAuth2 / OIDC).
* **src/Services/HeatBalance.DatasetService** — микросервис для работы с сохраненными вариантами расчетов.
* **src/Services/HeatBalance.RunService** — микросервис управления процессами запусков расчетов.
* **src/Services/HeatBalance.ChamberKilnService** — сервис расчетов камерной печи.
* **src/Services/HeatBalance.DrumDryerService** — сервис расчетов сушильного барабана.
* **src/Services/HeatBalance.ElectricKilnService** — сервис расчетов электрической печи.
* **src/Services/HeatBalance.ConveyorKilnService** — сервис расчетов конвейерной печи.
* **src/Services/HeatBalance.ReportService** — сервис подготовки PDF-отчетов.
* **src/Shared/** — библиотеки общих контрактов и настроек.
* **HeatBalance.Math** — библиотека математических вычислений.
* **HeatBalance.Math.Tests** — юнит-тесты математических моделей.

## Запуск бэкенда для разработки

Для запуска всех микросервисов в локальной среде разработки выполните скрипт из этого каталога:

```powershell
./run-microservices.ps1
```

*Скрипт автоматически остановит старые процессы на занятых портах, соберет решение и запустит все службы.*

Полную инструкцию по запуску и настройке системы (включая фронтенд и Docker Compose) см. в [общем файле README.md в корне репозитория](../../README.md).
