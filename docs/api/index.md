# Обзор API и аутентификация

## 1. Архитектура программных интерфейсов

Все внешние запросы к микросервисам маршрутизируются через шлюз API (`HeatBalance.Gateway`) по протоколу HTTPS.

Базовый URL шлюза: `https://heatbalance.ru/api/`

## 2. Аутентификация по стандарту OAuth2 / OpenID Connect

Для авторизованного доступа к защищённым методам API клиент должен получить JWT токен доступа через сервис `HeatBalance.Auth`:

```http
POST /connect/token
Content-Type: application/x-www-form-urlencoded

grant_type=password&username=operator@urfu.ru&password=Password123!&scope=openid profile email roles api
```

### Формат заголовка для защищённых запросов:

```http
Authorization: Bearer <ВАШ_JWT_ТОКЕН>
```
