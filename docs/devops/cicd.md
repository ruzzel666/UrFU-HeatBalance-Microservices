# CI/CD автоматизация (Jenkins)

## 1. Непрерывная интеграция и доставка

Для автоматизации сборки и развёртывания проекта развёрнут сервер Jenkins (`https://ci.heatbalance.online`).

## 2. Пайплайн сборки (`Jenkinsfile`)

Пайплайн включает следующие последовательные этапы:
1. **Checkout**: получение исходного кода из Git-репозитория.
2. **Backend Restore & Build**: сборка решения .NET 10 (`dotnet build`).
3. **Backend Unit Testing**: запуск тестов математических моделей (`dotnet test`).
4. **Frontend Build**: компиляция клиентского React-приложения (`npm run build`).
5. **Documentation Build**: сборка портала документации VitePress (`npm run build` в `docs/`).
6. **Containerization & Deploy**: сборка Docker-образов и перезапуск контейнеров через Docker Compose.
