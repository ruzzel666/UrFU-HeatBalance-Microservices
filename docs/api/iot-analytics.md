# Эндпоинты телеметрии и аналитики

## Промышленный IoT (`/api/v1/iot`)

* `POST /api/v1/iot/telemetry` — приём данных телеметрии (заголовок `X-Device-Token`).
* `GET /api/v1/iot/devices` — список зарегистрированных датчиков пользователя.
* `POST /api/v1/iot/devices` — регистрация нового датчика (выбор из 15 типов).
* `GET /api/v1/iot/groups` — перечень технологических групп датчиков.
* `POST /api/v1/iot/groups` — создание новой технологической группы.
* `POST /api/v1/iot/groups/{id}/calculate` — инициирование расчёта по текущим показаниям группы.

## Предиктивная аналитика (`/api/v1/analytics`, доступ: роль `Admin`)

* `GET /api/v1/analytics/summary?scope={scope}&days={days}` — ключевые KPI (средний КПД, тренд, аномалии).
* `GET /api/v1/analytics/efficiency-trend` — временной ряд фактического КПД и сглаженной кривой SMA.
* `GET /api/v1/analytics/anomalies` — журнал зафиксированных аномальных отклонений (Z-Score).
* `GET /api/v1/analytics/degradation` — прогноз скорости деградации и дата достижения порогового уровня 15%.
* `GET /api/v1/analytics/recommendations` — предложения по оптимизации параметров работы печи.
