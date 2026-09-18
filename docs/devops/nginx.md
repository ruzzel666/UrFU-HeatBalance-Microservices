# Конфигурация Nginx и SSL

## 1. Схема маршрутизации трафика

Периметральный веб-сервер Nginx выполняет следующие функции:
* SSL-терминация входящих соединений по портам 80 и 443 с автоматическим редиректом на HTTPS.
* Отдача статического бандла основного приложения React на домене `heatbalance.ru`.
* Отдача портала технической документации на домене `heatbalance.online`.
* Проксирование панели Jenkins CI/CD на субдомене `ci.heatbalance.online`.
* Маршрутизация запросов API `/api/*` к шлюзу YARP API Gateway (`http://gateway:8080`).

## 2. Управление SSL-сертификатами

Для доменов используются валидные сертификаты Let's Encrypt и настроен автоматический вызов Certbot для их продления:

```bash
certbot certonly --standalone -d heatbalance.online -d www.heatbalance.online
```
