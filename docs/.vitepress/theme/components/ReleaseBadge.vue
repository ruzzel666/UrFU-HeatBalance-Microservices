<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';

const isOpen = ref(false);

const openModal = () => {
  isOpen.value = true;
  if (typeof document !== 'undefined') {
    document.body.classList.add('changelog-locked');
  }
};

const closeModal = () => {
  isOpen.value = false;
  if (typeof document !== 'undefined') {
    document.body.classList.remove('changelog-locked');
  }
};

const onKeydown = (e) => {
  if (e.key === 'Escape' && isOpen.value) {
    closeModal();
  }
};

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeydown);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeydown);
    document.body.classList.remove('changelog-locked');
  }
});
</script>

<template>
  <div class="release-badge-container">
    <button
      type="button"
      class="release-pill"
      @click="openModal"
      aria-haspopup="dialog"
      :aria-expanded="isOpen"
      title="Посмотреть список изменений релиза v1.6.6"
    >
      <span class="release-tag">v1.6.6</span>
      <span class="release-title">Что нового в обновлении</span>
      <span class="release-arrow" aria-hidden="true">→</span>
    </button>

    <!-- Модальное окно чейнджлога -->
    <Teleport to="body">
      <Transition name="cl-fade">
        <div
          v-if="isOpen"
          class="cl-backdrop"
          @click.self="closeModal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cl-modal-title"
        >
          <div class="cl-modal-card">
            <!-- Шапка модального окна -->
            <div class="cl-header">
              <div class="cl-header-info">
                <div class="cl-version-row">
                  <span class="cl-version-badge">Релиз v1.6.6</span>
                  <span class="cl-date">Ноябрь 2026</span>
                  <span class="cl-status">Актуальная версия</span>
                </div>
                <h2 id="cl-modal-title" class="cl-title">
                  UrFU HeatBalance · Платформа теплотехнических расчётов
                </h2>
                <p class="cl-subtitle">
                  Сводка ключевых новшеств, математических модулей, безопасности и архитектурных обновлений
                </p>
              </div>
              <button
                type="button"
                class="cl-close-btn"
                @click="closeModal"
                aria-label="Закрыть окно"
                title="Закрыть (Escape)"
              >
                ✕
              </button>
            </div>

            <!-- Тело модального окна со списком обновлений -->
            <div class="cl-body">
              <!-- Раздел: Комплексная интеграция клиентской части и «Последняя миля» (Релиз v1.6.6) -->
              <div class="cl-section" style="border: 1px solid rgba(16, 185, 129, 0.45); background: rgba(16, 185, 129, 0.04); border-radius: 8px; padding: 14px 16px; margin-bottom: 24px;">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🚀</span>
                  <h3 class="cl-section-title" style="color: #10b981;">Комплексная интеграция клиентской части и «Последняя миля» (Релиз v1.6.6)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Бесшовная интеграция живого теплового баланса (SplitPane & Web Worker)</strong>: компонент <code>SplitPaneCalculator</code> и хук <code>useLiveCalculation</code> подключены во все 4 промышленных калькулятора (<code>GenericCalculatorPage</code>). Поддерживается расчет термодинамики в Web Worker на лету с переключателем режима отображения («⚡ Разделённый экран» / «📄 Классическая форма») и надежным сохранением на сервере.
                  </li>
                  <li>
                    <strong>Активация физических размерностей (UnitAwareInput)</strong>: во все JSON-схемы агрегатов (камерная, конвейерная, барабанная, электропечь) внедрены метаданные <code>dimension</code>, а рендерер <code>CalculatorFormRenderer</code> автоматически подключает интерактивный ввод единиц измерения с конвертацией в канонические значения СИ.
                  </li>
                  <li>
                    <strong>Интерактивная научная доказательность (ProvenanceTooltip)</strong>: карточки энергоэффективности и статьи баланса во всех результатах расчетов (<code>ResultsTable</code>, <code>ResultsView</code>, <code>ConveyorResultsView</code>, <code>DrumDryerResultsView</code>, <code>ElectricResultsView</code>) оснащены интерактивными подсказками с формулами KaTeX и ссылками на первоисточники документации.
                  </li>
                  <li>
                    <strong>Полноценное оживление TanStack Query v5</strong>: реализованы хуки <code>useDatasetsQuery</code> с поддержкой <code>AbortController</code> (<code>signal</code>), автоматической инвалидацией кэша и оптимистичными мутациями в <code>HomePage</code> и <code>ScenarioCompareView</code>.
                  </li>
                  <li>
                    <strong>Маршрутизация и навигация A/B сравнения сценариев</strong>: зарегистрированы маршруты <code>/scenario-compare</code> и <code>/compare</code> в <code>App.jsx</code>, добавлен пункт навигации «Сравнение A/B» в главное боковое меню <code>MainLayout</code>.
                  </li>
                  <li>
                    <strong>Глубокая модульная декомпозиция SCADA/IoT-панели (IoTPanel)</strong>: монолитный компонент (2406 строк) разделен на 13 переиспользуемых модулей в <code>frontend/src/pages/IoTPanel/components/</code> с устранением всех предупреждений хуков React.
                  </li>
                  <li>
                    <strong>Укрепление CI/CD и очистка бэкенда</strong>: удален супрессор <code>|| true</code> в <code>Jenkinsfile</code>, добавлены обязательные шаги <code>npm test</code> (140/140 тестов Vitest) и <code>dotnet test</code> (41/41 тест .NET); методы бэкенда переименованы в <code>PopulateCompatibility*</code>.
                  </li>
                </ul>
              </div>
              <!-- Раздел: Комплексный аудит клиентской части (Frontend) и масштабируемая архитектура (Релиз v1.6.5) -->
              <div class="cl-section" style="border: 1px solid rgba(59, 130, 246, 0.45); background: rgba(59, 130, 246, 0.04); border-radius: 8px; padding: 14px 16px; margin-bottom: 24px;">
                <div class="cl-section-header">
                  <span class="cl-section-icon">⚡</span>
                  <h3 class="cl-section-title" style="color: #3b82f6;">Комплексный аудит клиентской части (Frontend) и масштабируемая архитектура (Релиз v1.6.5)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Декларативный движок форм на JSON-схемах (GenericCalculatorPage)</strong>: полностью устранен дублирующийся код ввода параметров между 4 типами сушильных печей (камерная, конвейерная, барабанная, электрическая). Вся структура вкладок, валидации и дефолтные параметры вынесены в декларативные схемы с неизменяемыми константами типов расчета (<code>calculationType</code>).
                  </li>
                  <li>
                    <strong>Split-Pane интерфейс и расчет баланса на лету в Web Worker</strong>: реализован параллельный расчет теплового баланса на стороне клиента в фоновом потоке Web Worker (чистый JS-порт формул <code>CalculateCommon</code> без блокировки пользовательского интерфейса) с debounce 300 мс. Инженер видит живой результат и диаграмму баланса прямо во время ввода данных, сохраняя серверную кнопку «Рассчитать и сохранить».
                  </li>
                  <li>
                    <strong>Интеллектуальные поля ввода с переключением единиц (UnitAwareInput)</strong>: разработан специализированный компонент на базе <code>unitRegistry</code>, поддерживающий автоматическую конвертацию размерностей в реальном времени (температура: °C, K, °F; масса: кг, т, г; давление: Па, кПа, бар; время: с, мин, ч; теплота: ккал/кг, МДж/кг) с прозрачной синхронизацией в каноническую систему СИ.
                  </li>
                  <li>
                    <strong>Методические Provenance-тултипы и прозрачность расчетов</strong>: при наведении курсора на любую статью баланса (приход тепла топлива, полезное тепло, тепло отходящих газов, потери в окружающую среду) отображается подробный тултип с физическим смыслом, математической формулой (LaTeX/KaTeX), методикой расчета и кликабельной ссылкой на первоисточник в документации (<code>docs/models/</code>).
                  </li>
                  <li>
                    <strong>Глобальный стейт-менеджмент и сетевой кэш (TanStack Query v5)</strong>: проект переведен с прямого вызова Axios на TanStack Query v5. Реализована иерархия ключей кэширования, отмена зависших сетевых запросов через <code>AbortSignal</code>, интеллектуальный retry при сбоях и автоматическая инвалидация кэша списков расчетов.
                  </li>
                  <li>
                    <strong>Сравнение сценариев A/B (Scenario Compare Tool)</strong>: разработан отдельный инструмент и модальное окно для сопоставления двух технологических вариантов расчета («side-by-side diff»). Система наглядно подсвечивает различия в исходных параметрах, разницу в тепловых потоках и дельту итогового термического КПД (η).
                  </li>
                  <li>
                    <strong>Отказоустойчивость UI и ролевая безопасность</strong>: внедрены компоненты <code>ErrorBoundary</code> на уровне корня приложения и рабочих макетов, механизм <code>lazyWithRetry</code> для устойчивой догрузки динамических чанков при сетевых сбоях, маршрутный страж <code>AdminRoute</code> (RBAC) и очередь ротации refresh-токенов в перехватчике Axios 401 с возвратом пользователя на исходную страницу.
                  </li>
                  <li>
                    <strong>Энергоэффективный поллинг (Visibility-Aware Network Interval)</strong>: фоновый опрос телеметрии и обновление данных в <code>MainLayout</code> и <code>IoTPanel</code> автоматически приостанавливаются при переключении вкладки или сворачивании окна браузера (<code>document.hidden</code>).
                  </li>
                  <li>
                    <strong>Декомпозиция монолитных компонентов</strong>: выполнена глубокая модульная декомпозиция страницы настроек <code>SettingsPage</code> на 6 изолированных вкладок (профиль, безопасность, интерфейс, уведомления, интеграция, система), повысившая сопровождаемость клиентского кода.
                  </li>
                  <li>
                    <strong>Комплексный контур тестирования (140 unit-тестов Vitest)</strong>: развернут тестовый стенд на базе Vitest и JSDOM (6 тестовых сьютов), проверяющий валидацию схем, конверсию единиц, математический движок, права администратора и форматирование; линтинг и тесты интегрированы в GitHub Actions CI.
                  </li>
                </ul>
              </div>
                            <!-- Раздел: Инфраструктурная надежность, автоматический бэкап и наблюдаемость (Релиз v1.6.2) -->
              <div class="cl-section" style="border: 1px solid rgba(16, 185, 129, 0.45); background: rgba(16, 185, 129, 0.04); border-radius: 8px; padding: 14px 16px; margin-bottom: 24px;">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🚀</span>
                  <h3 class="cl-section-title" style="color: #10b981;">Инфраструктурная надежность, автоматический бэкап и наблюдаемость (Релиз v1.6.2)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Автоматизированное резервное копирование PostgreSQL</strong>: развернут специализированный контейнер-sidecar <code>postgres-backup</code> на базе <code>postgres:15-alpine</code> с регулярным расписанием (ежедневно), компрессией в <code>gzip</code>, сохранением в постоянный каталог <code>./backups/postgres</code> и циклической ротацией (сохраняются последние 14 дампов).
                  </li>
                  <li>
                    <strong>Аварийный бэкап в CI/CD пайплайне Jenkins</strong>: в сборочный сценарий <code>Jenkinsfile</code> встроен обязательный шаг создания снапшота всех баз данных непосредственно перед перезапуском стека контейнеров (<code>docker compose down</code>), что гарантирует полную сохранность технологических данных при релизах.
                  </li>
                  <li>
                    <strong>Docker Healthchecks и защита от циклических сбоев</strong>: для ключевых узлов инфраструктуры (PostgreSQL, Redis, RabbitMQ) внедрены нативные проверки работоспособности (<code>pg_isready</code>, <code>redis-cli ping</code>, <code>rabbitmq-diagnostics ping</code>). Все зависимые микросервисы переведены на запуск по условию <code>condition: service_healthy</code>, исключая аварийные падения при холодном старте.
                  </li>
                  <li>
                    <strong>Глубокая наблюдаемость (Observability) и аудит доступности СУБД</strong>: эндпоинты <code>/health</code> микросервисов <code>Auth</code>, <code>DatasetService</code> и <code>IoTService</code> переведены на реальную валидацию соединения с базой через <code>CanConnectAsync()</code>. В случае потери связи с СУБД сервис честно возвращает код ошибки <code>503 Service Unavailable</code> вместо фиктивного <code>200 OK</code>.
                  </li>
                  <li>
                    <strong>Двойная маршрутизация YARP Gateway (Dual Route Aliases)</strong>: конфигурация обратного прокси YARP расширена поддержкой параллельных маршрутов <code>/api/{service}/...</code> и <code>/api/v1/{service}/...</code> для всех 9 сервисов, предотвращая ошибки 404 при интеграции внешних MES-систем и сторонних клиентов.
                  </li>
                  <li>
                    <strong>Синхронизация документации API и curl-примеров</strong>: актуализирована топология сетевых портов микросервисов (Auth :5001, Dataset :5100, Run :5200, Report :5300, Conveyor :5101, Chamber :5102, Electric :5103, Drum :5104, IoT :5400, Analytics :5007), а все примеры запросов в спецификациях API переведены на реальный продуктовый домен <code>heatbalance.ru</code>.
                  </li>
                </ul>
              </div>
              <!-- Раздел: Комплексное укрепление безопасности и чистка репозитория (Релиз v1.6.1) -->
              <div class="cl-section" style="border: 1px solid rgba(232, 89, 12, 0.45); background: rgba(232, 89, 12, 0.04); border-radius: 8px; padding: 14px 16px; margin-bottom: 24px;">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🛡️</span>
                  <h3 class="cl-section-title" style="color: #e8590c;">Комплексное укрепление безопасности и оптимизация репозитория (Релиз v1.6.1)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Изоляция конфиденциальных секретов</strong>: все реальные учетные данные (пароли к СУБД PostgreSQL, приложению SMTP Mail.ru, seed-пароль администратора и межсервисный RunService-секрет) вынесены из репозитория и конфигурационных файлов <code>appsettings.json</code> в защищенные файлы окружения <code>.env</code>. Подготовлены шаблоны <code>.env.example</code> в корне проекта и <code>frontend/.env.example</code>.
                  </li>
                  <li>
                    <strong>Глубокая Git-гигиена кодовой базы</strong>: из индекса контроля версий исключено более 14 000 служебных файлов (включая неиндексируемые зависимости документации <code>docs/node_modules</code>, служебные конфигурации IDE <code>.idea</code> и локальные SQLite-базы данных <code>App_Data/*.db</code>). Число отслеживаемых файлов сокращено с 14 366 до 300, а корневой <code>.gitignore</code> приведен к стандартам промышленной разработки.
                  </li>
                  <li>
                    <strong>Ликвидация анонимного сохранения расчетов и защита от спуфинга</strong>: критический эндпоинт <code>/api/v1/runs/internal-save</code> переведен под обязательную авторизацию по scope-политике <code>runs:execute</code>. Реализована строгая валидация владения: обычные пользователи больше не могут подделать параметр <code>OwnerId</code> (он принудительно извлекается из валидированного JWT-токена <code>sub</code>). Передавать кастомный <code>OwnerId</code> разрешено только доверенным machine-клиентам и системным администраторам.
                  </li>
                  <li>
                    <strong>Scope-авторизация 4 расчётных микросервисов</strong>: калькуляторы камерных, конвейерных, электрических печей и сушильного барабана переведены с <code>[AllowAnonymous]</code> на соответствующие политики авторизации (<code>conveyor:calculate</code>, <code>chamber:calculate</code>, <code>electric:calculate</code>, <code>drum:calculate</code>), заложенные в сервисные контракты.
                  </li>
                  <li>
                    <strong>Ужесточение CORS-политики шлюза YARP</strong>: закрыта уязвимость произвольного Origin с учетными данными (<code>SetIsOriginAllowed(_ => true) + AllowCredentials</code>). Внедрен строгий белый список доверенных доменов (<code>heatbalance.ru</code>, <code>heatbalance.online</code>) и локальных сред разработки.
                  </li>
                  <li>
                    <strong>Строгая валидация эмитента JWT-токенов (Issuer Validation)</strong>: в <code>JwtAuthExtensions</code> включена проверка доверенных эмитентов токенов (<code>ValidateIssuer = true</code>) для предотвращения межсайтовой подделки токенов авторизации.
                  </li>
                  <li>
                    <strong>Защита от перебора паролей и брутфорса 2FA</strong>: включена блокировка учетных записей при повторных ошибках авторизации (<code>lockoutOnFailure: true</code>). Для двухфакторной аутентификации внедрен лимит в 5 попыток ввода кода: при его превышении сессия немедленно аннулируется, кэш очищается, а в Identity вызывается <code>AccessFailedAsync</code>.
                  </li>
                  <li>
                    <strong>Маскирование токенов датчиков IoT</strong>: в контроллере устройств исключена утечка <code>AccessToken</code> при административном аудите чужих установок (токен маскируется звёздочками <code>******</code> и доступен только создателю устройства).
                  </li>
                  <li>
                    <strong>Модернизация CI/CD и хранилища очередей</strong>: сборочный пайплайн GitHub Actions обновлен на .NET 10 SDK, а в Docker Compose добавлен постоянный именованный том <code>rabbitmq_data</code> для персистентности очередей телеметрии.
                  </li>
                </ul>
              </div>
              <!-- Раздел 1: Тепловые карты печей в 2D и 3D -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🌡️</span>
                  <h3 class="cl-section-title">Интерактивные 2D и детальные 3D тепловые карты печей</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>3D-модели печей, спроектированные с нуля</strong>: разработаны полноценные параметрические 3D-модели рабочих камер агрегатов (камерные, конвейерные, барабанные и электрические печи) на базе WebGL и Three.js с физически корректным позиционированием горелок, нагревателей, свода, пода и газоходов.
                  </li>
                  <li>
                    <strong>Изотермические 2D-карты температур</strong>: алгоритмический расчёт и визуализация распределения температурных полей методом интерполяции с адаптивной градиентной шкалой и точным определением изотерм по объёму садки.
                  </li>
                  <li>
                    <strong>Интерактивное управление и срезы</strong>: динамическое вращение камеры (OrbitControls), масштабирование, послойное скрытие конструктивных элементов футеровки и регулятор сечения (продольный и поперечный срез рабочей зоны 0–100%).
                  </li>
                  <li>
                    <strong>Привязка к промышленным датчикам (IIoT)</strong>: пространственная визуализация термопар в объёме печи с индикацией замеров в реальном времени и автоматической фиксацией зон локального перегрева.
                  </li>
                </ul>
              </div>

              <!-- Раздел 2: Сервис отправки почты и SMTP -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">✉️</span>
                  <h3 class="cl-section-title">Новый сервис почтовой генерации писем (EmailService) и SMTP</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Выделенный микросервис (HeatBalance.EmailService)</strong>: развёрнут автономный высокопроизводительный сервис на платформе .NET, изолирующий задачи генерации адаптивных шаблонов и транзакционной доставки email-сообщений.
                  </li>
                  <li>
                    <strong>Интеграция с SMTP-сервером</strong>: поддержка защищённых протоколов TLS/SSL (STARTTLS), пула SMTP-соединений, настраиваемых таймаутов и отказоустойчивой политики повторов (retry policy) при сетевых сбоях.
                  </li>
                  <li>
                    <strong>Верификация email-адресов</strong>: автоматическая отправка криптографических одноразовых токенов подтверждения при регистрации инженера в системе с валидацией срока действия.
                  </li>
                  <li>
                    <strong>Адаптивные HTML-шаблоны</strong>: вёрстка современных брендированных писем УрФУ HeatBalance (подтверждение почты, уведомления безопасности и восстановление доступа).
                  </li>
                </ul>
              </div>

              <!-- Раздел 3: Двухфакторная аутентификация (2FA) -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🔐</span>
                  <h3 class="cl-section-title">Двухфакторная аутентификация учётных записей (2FA / TOTP)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Стандарт RFC 6238 (TOTP)</strong>: полноценная поддержка алгоритма Time-based One-Time Password, совместимого со всеми популярными приложениями (Google Authenticator, Microsoft Authenticator, YubiKey).
                  </li>
                  <li>
                    <strong>Интерактивная настройка по QR-коду</strong>: удобный интерфейс подключения 2FA в профиле инженера со сканированием векторного QR-кода или ручным вводом секретного ключа (<code>Base32</code>).
                  </li>
                  <li>
                    <strong>Одноразовые резервные коды (Backup Codes)</strong>: автоматическая генерация пула криптографически стойких резервных кодов восстановления на случай утраты мобильного устройства с возможностью их ротации.
                  </li>
                  <li>
                    <strong>Многоуровневая индикация безопасности</strong>: динамический бейдж в шапке системы, отражающий уровень защищённости аккаунта (жёлтый — требует подтверждения email, зелёный — базовая защита, синий замок — максимальная 2FA-защита).
                  </li>
                </ul>
              </div>

              <!-- Раздел 4: Управление сессиями и устройствами -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">📱</span>
                  <h3 class="cl-section-title">Управление активными сессиями и клиентскими устройствами</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Идентификация клиентских терминалов</strong>: сквозной сбор метаданных устройства через заголовки <code>X-Device-Id</code> и <code>X-Device-Name</code> с классификацией типа платформы (Desktop, Мобильное устройство, ОС и браузер).
                  </li>
                  <li>
                    <strong>Реестр активных подключений</strong>: отображение списка текущих сессий пользователя с фиксацией IP-адреса, времени входа, последней активности и маркера текущего сеанса («Это устройство»).
                  </li>
                  <li>
                    <strong>Дистанционный отзыв сеансов (Revoke Session)</strong>: возможность принудительного завершения подозрительных или устаревших сессий в один клик без изменения пароля.
                  </li>
                  <li>
                    <strong>Защита токенов обновления (Refresh Tokens)</strong>: независимая криптографическая привязка refresh-токенов к уникальному идентификатору сессии в базе данных PostgreSQL.
                  </li>
                </ul>
              </div>

              <!-- Раздел 5: Фильтрация расчётов -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🔍</span>
                  <h3 class="cl-section-title">Многофакторная фильтрация и расширенный поиск расчётов</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Контекстный поиск</strong>: мгновенная фильтрация базы расчётов по наименованию варианта, типу сушильного агрегата (камерная, конвейерная, барабанная, электропечь) и инженерным комментариям пользователя.
                  </li>
                  <li>
                    <strong>Счётчик и быстрый сброс</strong>: информативная индикация количества отфильтрованных вариантов («Найдено: X из Y») и кнопка моментальной очистки всех поисковых критериев.
                  </li>
                  <li>
                    <strong>Оптимизация эргономики таблицы</strong>: замена текстовых кнопок («Открыть», «Изменить», «Удалить») на компактные иконки с всплывающими подсказками (Tooltip), освободившие рабочее пространство для технологических параметров.
                  </li>
                  <li>
                    <strong>Адаптивная пагинация</strong>: комфортный постраничный просмотр по 25 расчётов с сохранением поискового контекста при переходе между страницами.
                  </li>
                </ul>
              </div>

              <!-- Раздел 6: Сводный реестр расчётов -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">📊</span>
                  <h3 class="cl-section-title">Сводный реестр и централизованный экспорт расчётов</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Поддержка 5 инженерных форматов</strong>: выгрузка сводного реестра расчётов аккаунта в Excel (<code>.xlsx</code>), печатную ведомость PDF (<code>.pdf</code>), CSV с UTF-8 BOM, структурированный XML (<code>.xml</code>) и машиночитаемый JSON (<code>.json</code>).
                  </li>
                  <li>
                    <strong>Сводная ведомость Excel со статистикой</strong>: автоматическое формирование книги с двумя вкладками: реестром всех сохранённых расчётов и сводной статистикой по 4 типам агрегатов.
                  </li>
                  <li>
                    <strong>Печатный бланк PDF (А4 Альбомная)</strong>: оформленный официальный бланк с фирменной символикой УрФУ HeatBalance, сводными KPI-карточками и автогенерацией окна печати для сохранения в PDF.
                  </li>
                  <li>
                    <strong>Учёт применённых фильтров</strong>: динамическое переключение кнопки между выгрузкой всей базы и экспортом только найденных вариантов («Выгрузить найденные (X)»).
                  </li>
                  <li>
                    <strong>Инженерная нормализация параметров</strong>: автоматическое извлечение и отображение технологических характеристик агрегатов (масса садки, влажность, температуры) и примечаний инженера.
                  </li>
                </ul>
              </div>
            </div>

            <!-- Подвал модального окна -->
            <div class="cl-footer">
              <span class="cl-footer-meta">Разработано в УрФУ · 2026</span>
              <div class="cl-footer-actions">
                <a href="/changelog" class="cl-link-btn" @click="closeModal" style="margin-right: 12px;">История изменений (Changelog) →</a>
                <a href="/intro/" class="cl-link-btn" @click="closeModal">Введение в систему →</a>
                <button type="button" class="cl-action-btn" @click="closeModal">Понятно, закрыть</button>
              </div>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
