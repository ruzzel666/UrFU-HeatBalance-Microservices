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
      title="Посмотреть список изменений релиза v1.6"
    >
      <span class="release-tag">v1.6</span>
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
                  <span class="cl-version-badge">Релиз v1.6</span>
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

              <!-- Раздел 6: Пакетная выгрузка всех расчётов (ZIP) -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">📦</span>
                  <h3 class="cl-section-title">Пакетная выгрузка расчётов: ZIP-архивация и сводный реестр</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Экспорт полного архива расчётов (ZIP)</strong>: выгрузка всех сохранённых технологических расчётов учётной записи инженера в единый структурированный ZIP-архив с поддержкой форматов PDF, Excel (XLSX), CSV, XML и JSON.
                  </li>
                  <li>
                    <strong>Тематическое распределение по папкам</strong>: автоматическая раскладка файлов внутри архива по типу агрегата (<code>Камерные печи/</code>, <code>Конвейерные печи/</code>, <code>Сушильные барабаны/</code>, <code>Электрические печи/</code>).
                  </li>
                  <li>
                    <strong>Стандартизированные имена файлов</strong>: понятный шаблон наименования <code>НазваниеВарианта_ГГГГ-ММ-ДД.формат</code> с безопасной нормализацией символов.
                  </li>
                  <li>
                    <strong>Встроенный сводный реестр (<code>00_Сводный_реестр_расчётов.xlsx</code>)</strong>: автоматическое включение в корень архива мастер-таблицы с метаданными всех расчётов, сводными показателями КПД, теплопотерь, полезного тепла и примечаниями.
                  </li>
                  <li>
                    <strong>Двухуровневая генерация (Server &amp; Client Fallback)</strong>: новый высокопроизводительный эндпоинт <code>POST /api/v1/reports/batch-archive</code> в микросервисе <code>ReportService</code> с автоматическим резервным клиентским формированием на <code>JSZip</code>.
                  </li>
                </ul>
              </div>
            </div>

            <!-- Подвал модального окна -->
            <div class="cl-footer">
              <span class="cl-footer-meta">Разработано в УрФУ · 2026</span>
              <div class="cl-footer-actions">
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
