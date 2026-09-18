# Локальное окружение и сборка

## 1. Необходимый инструментарий

* .NET 10 SDK
* Node.js 22 LTS и пакетный менеджер npm
* Docker Desktop (для локального запуска PostgreSQL, Redis и RabbitMQ)
* Visual Studio 2022 (v17.12+) или VS Code с расширением C# Dev Kit

## 2. Локальный запуск микросервисов

В каталоге `backend/HeatBalanceSystem2` подготовлен скрипт запуска:

```powershell
./run-microservices.ps1
```

Скрипт автоматически стартует все 10 микросервисов в параллельных процессах.
