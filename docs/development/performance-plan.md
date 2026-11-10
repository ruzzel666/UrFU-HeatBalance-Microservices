# План оптимизации производительности UrFU HeatBalance

> Составлен по результатам аудита производительности 09.11.2026. Формат: пункт → что сделать → где → критерий приёмки.
> Статусы: ☐ не начато / 🔧 в работе / ✅ сделано (проверено).

## 0. Базовая линия (замеры ДО начала работ) — 30 мин

- ☐ `npm run build` — сохранить размеры чанков (текущие: vendor-antd 1228 КБ, vendor-three 737 КБ, vendor-export 378 КБ, vendor-react 70 КБ)
- ☐ Скриншоты 3D-моделей всех 4 печей (2D и 3D режимы) — эталон для проверки «качество не изменилось»
- ☐ DevTools Performance: запись 10 с работы 3D-карты в IoT-панели (с сенсорами) — фиксируем commits count и frame rate
- ☐ DevTools Console: `renderer.info.render.calls` (если доступен) или визуальный счётчик draw calls
- ☐ Chrome Task Manager: GPU-потребление при открытой 3D-модели без взаимодействия
- ☐ k6: прогон существующих сценариев, результаты зафиксировать

## 1. Фронтенд — 3D тепловые карты, Фаза 1 (P0, качество без изменений) — 1 день

### 1.1 Стабилизация identity данных (устраняет пересоздание WebGL-контекста)
- **Что**: вынести дефолты props в module-level константы; убрать `inputData` из deps `buildFurnaceGeometry` (данные читаются через `latestPropsRef`); убрать двойную сборку сцены на маунте; добавить `renderer.forceContextLoss()` при dispose
- **Где**: `frontend/src/components/ThermalMap/ThermalMap.jsx:81-82`, `ThermalMap3D.jsx:1280`, двойная сборка `:1349` и `:1620-1622`, dispose `:1615`
- **Критерий**: IoT live-обновление (2.5 с) не вызывает teardown сцены (DevTools Performance); число WebGL-контекстов (`chrome://gpu` или лог) не растёт со временем

### 1.2 Пины сенсоров без покадрового React-ререндера
- **Что**: не вызывать `setProjectedPins(newPins)` в rAF-цикле. Вариант A: позиционировать DOM-пины через refs (transform в animate-цикле). Вариант B: throttle 20–30 Гц + сравнение координат перед setState. Переиспользовать один `THREE.Vector3`
- **Где**: `ThermalMap3D.jsx:1583-1599` (setProjectedPins), `:1588` (new Vector3)
- **Критерий**: React Profiler — ThermalMap3D не ререндерится при вращении камеры с активными сенсорами

### 1.3 Ленивый чанк 3D
- **Что**: `const ThermalMap3D = React.lazy(() => import('./ThermalMap3D'))` + Suspense fallback
- **Где**: `ThermalMap.jsx:17`
- **Критерий**: Network на 2D-странице расчёта не содержит vendor-three; чанк загружается только при переключении в режим 3D

### 1.4 Hover-оптимизация
- **Что**: raycast не чаще 30 Гц, только вне drag; сравнение identity (label/temperature) перед `setHoveredPart`; исключить LineSegments из raycast (three.js layers)
- **Где**: `ThermalMap3D.jsx:1400-1413`
- **Критерий**: ререндер компонента на каждое движение мыши отсутствует (Profiler)

### 1.5 Тени только при rebuild
- **Что**: `renderer.shadowMap.autoUpdate = false` + `shadowMap.needsUpdate = true` после пересборки геометрии
- **Где**: `ThermalMap3D.jsx:1303-1337`
- **Критерий**: тени визуально прежние; в профиле кадра нет второго прохода тени на каждый кадр

### 1.6 Переиспользование Vector3 в проекции пинов
- **Где**: `ThermalMap3D.jsx:1588`
- **Критерий**: нет аллокаций Vector3 в hot-path (Профайлер → allocations)

## 2. Фронтенд — Фаза 2 (on-demand + инстансинг) — 2-3 дня

### 2.1 On-demand рендеринг
- **Что**: рендер только при изменении (drag камеры, слайдер времени, клиппинг/срез, wireframe, тележка/дверь, частицы барабана, конвейерная лента); анимация факелов — кап 30 fps; полная пауза rAF при `document.hidden` (visibilitychange)
- **Где**: rAF-цикл `ThermalMap3D.jsx:1455-1603`
- **Критерий**: открытая 3D-модель без взаимодействия — 0 кадров в Performance-профиле; GPU < 5% в Task Manager

### 2.2 Инстансинг и мержинг геометрии
- **Что**: `InstancedMesh` для повторяющихся деталей (36 зубьев барабана, 12 лопастей, 42 частицы, 12 заготовок конвейера, 8 колёс, 15 колонн buckstay); `BufferGeometryUtils.mergeGeometries` для арки камерной печи (36 мешей, один материал); шаринг материалов по ключу (color+roughness+metalness) в `addBox` вместо нового материала на каждый вызов
- **Где**: `ThermalMap3D.jsx:370-431, 503-540, 978-1043`; `addBox` `:416-426`
- **Критерий**: draw calls ~130 → ≤50 (chamber); hover-подписи деталей работают (InstancedMesh.instanceId); визуально модель идентична эталонным скриншотам

### 2.3 Кэш 2D-поля + изотермы из кэша
- **Что**: поле 96×48 считать один раз в `Float32Array` (useMemo на изменение timeModel/thermalParams), изотермы — marching squares по кэшу; опционально вынести вычисление в Web Worker (шаблон `src/hooks/useLiveCalculation.js`)
- **Где**: `ThermalMap.jsx:1158-1171` (сетка), `:1264-1293` (изотермы, сейчас до ~27 000 вызовов/кадр)
- **Критерий**: при таймлапе «Пуск» поле не пересчитывается на кадр (console.count / профайлер)

### 2.4 DPR-скейл 2D canvas
- **Что**: `canvas.width = 960 * dpr; ctx.scale(dpr, dpr)` — CSS-размер прежний
- **Где**: `ThermalMap.jsx:1866-1871`
- **Критерий**: карта чёткая на retina; физический размер буфера = 960×dpr

### 2.5 useDeferredValue для timeProgress в 2D
- **Критерий**: слайдер времени не блокируется отрисовкой

### 2.6 Свет (опционально, с визуальной проверкой)
- **Что**: 3–5 PointLight → 1–2, факелам — emissive-материал
- **Критерий**: факелы не потеряли вид; при потере — отложить пункт

## 3. Фронтенд — бандл и загрузка — полдня

### 3.1 vendor-export только по требованию
- **Что**: проверить импорты xlsx/jspdf/jszip в `src/utils/batchExportReports.js` и API-модулях — должны быть динамическими (`await import('xlsx')`) внутри функций экспорта
- **Критерий**: чанк vendor-export не грузится при обычной навигации, только при клике «Экспорт»

### 3.2 Аудит иконок
- **Что**: убедиться, что @ant-design/icons импортируются поимённо (не barrel-реэкспорт всего пакета)
- **Критерий**: размер vendor-antd не содержит неиспользуемые иконки

### 3.3 Прекомпрессия ассетов
- **Что**: vite-plugin-compression2 (или аналог) — генерировать .gz/.br при сборке; в nginx включить `gzip_static on` (+`brotli_static on` при наличии модуля — в официальном nginx:1.25-alpine brotli НЕ входит, учитывать)
- **Критерий**: `curl -H "Accept-Encoding: br" -I https://heatbalance.ru/assets/<chunk>` — Content-Encoding br/gzip; vendor-antd по сети ≤ ~400 КБ

### 3.4 Вернуть `chunkSizeWarningLimit` к 700–800 после оптимизаций
- **Где**: `vite.config.js:25` (сейчас 1400 — подавляет, а не решает)

## 4. Фронтенд — React-санитария — полдня

- ☐ 4.1 `React.memo` на ThermalMap, ThermalMap3D, ResultsTable, SankeyChart (после 1.1 пропсы стабильны)
- ☐ 4.2 Виртуализация длинных таблиц: @tanstack/react-virtual или server-side pagination + AntD Table pagination для истории расчётов (`ResultsTable.jsx:80-81`) и `TelemetryHistoryTab.jsx:31-35`
- ☐ 4.3 Исправить 3 react-hooks/exhaustive-deps warnings (HomePage.jsx:457, IoTPanel) — цель: lint 0 warnings

## 5. Бэкенд — 1 день суммарно

### 5.1 B1: Analytics — кэш + проекция
- **Что**: IMemoryCache с TTL 60–120 с на результат FetchAllRecordsAsync; новый лёгкий эндпоинт в RunService `/api/v1/runs/summaries` (только Id, OwnerId, ExecutedAt, Efficiency, CalculationType — без InputJson); Analytics использует его вместо GetAllRuns
- **Где**: `src/Services/HeatBalance.AnalyticsService/Services/AnalyticsEngine.cs:80-96` (сейчас: полная выгрузка runs+datasets по HTTP на каждый запрос, 0 кэша)
- **Критерий**: два подряд GET /analytics — второй < 50 мс; в ответе RunService summaries нет InputJson

### 5.2 B2: RunsController.GetAll — SQL-пагинация
- **Что**: `OrderByDescending(x => x.ExecutedAt)` до ToListAsync + `Skip/Take` с query-параметрами `?limit=100&offset=0` (default limit, максимум 500); миграция составного индекса `(OwnerId, ExecutedAt)`
- **Где**: `src/Services/HeatBalance.RunService/Controllers/RunsController.cs:41` (сейчас: все строки в память, сортировка в памяти)
- **Критерий**: в логах EF — SQL с ORDER BY и LIMIT/OFFSET (нет полной выборки); обратная совместимость ответа для фронта

### 5.3 B3: TelemetryController.GetByDevice — то же + индекс (DeviceId, Timestamp)
- **Где**: `src/Services/HeatBalance.IoTService/Controllers/TelemetryController.cs:88-89`
- **Критерий**: как B2

### 5.4 B4: Лимит InputJson
- **Что**: `[MaxLength(262_144)]` на все три поля InputJson (реальные датасеты < 10 КБ)
- **Где**: `src/Shared/HeatBalance.Contracts/DatasetDtos.cs:11,21,28`
- **Критерий**: POST датасета > 256 КБ возвращает 400 с внятной ошибкой; тест в Services.Tests

### 5.5 B5: Retry шины MassTransit
- **Что**: `UseMessageRetry(Retry.Exponential(3, TimeSpan.FromSeconds(1)))` + `UseDelayedRedelivery` в конфигурации IoT/Run/Dataset
- **Где**: Program.cs трёх сервисов (сейчас grep UseMessageRetry — пусто)
- **Критерий**: временная остановка Postgres не теряет сообщение — после восстановления оно обработано

## 6. Инфраструктура — час

- ☐ 6.1 HTTP/2: `listen 443 ssl http2;` (или `http2 on;` для nginx ≥ 1.25) во всех трёх server-блоках — `nginx/nginx.conf:51,100,147`
- ☐ 6.2 `gzip_static on;` в gzip-блоке (+ brotli_static при наличии модуля — см. 3.3)
- ☐ 6.3 После B4: `client_max_body_size` на /api/ снизить с 50M до 2M
- **Критерий 6.1**: `curl -sI --http2 https://heatbalance.ru` → `HTTP/2 200`

## 7. Замеры ПОСЛЕ + общая приёмка

- ☐ Повторить все замеры п.0, свести таблицу «до/после»
- ☐ `npm run test` (140+), `npm run lint` (0 ошибок, цель 0 warnings), `npm run build` — зелёные
- ☐ `dotnet test` (41+) — зелёный, включая новые тесты пагинации/лимита
- ☐ k6 — результаты не хуже базовых
- ☐ Визуальная сверка 3D/2D с эталонными скриншотами п.0 — качество идентично
- ☐ Деплой в прод, повторный Lighthouse на prod-URL

## Целевые метрики

| Метрика | Базовая | Цель |
|---|---|---|
| Первый заход на 2D-страницу расчёта (JS по сети) | ~1,1 МБ (gzip) | ≤ 0,5 МБ |
| vendor-three на 2D-странице | 737 КБ грузится | 0 (lazy) |
| Кадры GPU в статике (3D открыт) | 60/с непрерывно | 0 |
| Draw calls (chamber, с тенями) | ~260 | ≤ 50 |
| Вычислений поля 2D на кадр таймлапа | ~31 000 | 0 (кэш) |
| WebGL-контекстов за сессию IoT | +1 каждые 2,5 с | 1 всего |
| GET /analytics (повторный) | полная выборка | < 50 мс |
| История 10k записей | выгрузка всей таблицы | LIMIT/OFFSET, мс |
