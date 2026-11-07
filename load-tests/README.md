# 🚀 Нагрузочное тестирование микросервисов HeatBalance (k6)

В данном каталоге собраны сценарии автоматизированного нагрузочного и регрессионного тестирования производительности микросервисной системы **UrFU HeatBalance** с помощью фреймворка **[Grafana k6](https://k6.io/)**.

---

## 📁 Структура каталога

```
load-tests/
├── README.md                     # Документация и инструкции
├── docker-compose.k6.yml         # Запуск тестов в Docker без локальной установки k6
├── config/
│   └── environments.js           # Профили окружения (docker, local, production)
├── helpers/
│   ├── auth.js                   # M2M аутентификация через OpenIddict (client_credentials)
│   └── payloads.js               # Реалистичные наборы входных данных для печей и IoT
└── scenarios/
    ├── smoke.js                  # Быстрый смоук-тест всех сервисов (CI/CD проверка)
    ├── calculations-load.js      # Нагрузочный тест расчётов (Chamber, Conveyor, Drum, Electric)
    ├── gateway-stress.js         # Стресс-тест Gateway и Nginx (проверка rate-limiting и 429)
    └── iot-telemetry.js          # Нагрузка на шину и приём телеметрии IoT
```

---

## ⚡ Быстрый запуск через Docker (без установки k6)

Для запуска достаточно установленного Docker на машине/сервере:

### 1. Смоук-тест (быстрая проверка работоспособности всех эндпоинтов)
```bash
docker compose -f load-tests/docker-compose.k6.yml run --rm smoke
```
или прямой командой:
```bash
docker run --rm \
  --network urfu-heatbalance-microservices_default \
  -e BASE_URL=http://gateway:8080 \
  -v "$(pwd)/load-tests:/scripts:ro" \
  grafana/k6:latest run /scripts/scenarios/smoke.js
```

### 2. Нагрузочный тест расчётных модулей печей
Имитирует постепенный наплыв до 20-25 одновременных пользователей/инженеров, рассчитывающих тепловой баланс для всех 4 типов сушильных печей:
```bash
docker compose -f load-tests/docker-compose.k6.yml run --rm calculations
```

### 3. Стресс-тест шлюза (Gateway & Nginx Rate-Limit)
Создаёт пиковую нагрузку до 80 виртуальных пользователей, проверяя устойчивость Nginx к перегрузкам (проверяет корректность возврата `429 Too Many Requests` и отсутствие падений `500`/`502`):
```bash
docker compose -f load-tests/docker-compose.k6.yml run --rm stress
```

---

## 🎯 Сценарии тестирования

| Сценарий | Цель | VUs (пользователи) | Длительность | Критерии качества (Thresholds) |
| :--- | :--- | :--- | :--- | :--- |
| `smoke.js` | Проверка доступности API в CI/CD | 2 VU | 20 сек | `http_req_failed < 1%`, `p95 < 1000ms` |
| `calculations-load.js` | Производительность математических сервисов | 5 ➔ 20 VU | 80 сек | `http_req_failed < 2%`, `p95 < 800ms`, `p99 < 1500ms` |
| `gateway-stress.js` | Стресс-тест лимитов Nginx & YARP Gateway | 20 ➔ 80 VU | 55 сек | `server_5xx_errors == 0` |
| `iot-telemetry.js` | Пропускная способность приёма телеметрии датчиков | 5 ➔ 15 VU | 60 сек | `http_req_failed < 5%`, `p95 < 300ms` |

---

## ⚙️ Переменные окружения

| Переменная | По умолчанию | Описание |
| :--- | :--- | :--- |
| `BASE_URL` | `http://gateway:8080` | Базовый URL API Gateway (или `https://heatbalance.ru`) |
| `RUN_SERVICE_SECRET` | `run-service-secret-dev` | Секрет M2M-клиента для получения JWT токена |
| `TARGET_ENV` | `docker` | Профиль окружения (`docker`, `local`, `production`) |
