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
      title="Посмотреть список изменений релиза v. 1.6.7"
    >
      <span class="release-tag">v. 1.6.7</span>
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
                  <span class="cl-version-badge">Релиз v. 1.6.7</span>
                  <span class="cl-date">Ноябрь 2026</span>
                  <span class="cl-status">Актуальная версия</span>
                </div>
                <h2 id="cl-modal-title" class="cl-title">
                  UrFU HeatBalance · Платформа теплотехнических расчётов
                </h2>
                <p class="cl-subtitle">
                  Сводка ключевых изменений и улучшений эргономики пользовательского интерфейса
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

            <!-- Тело модального окна: ТОЛЬКО текущий релиз v. 1.6.7 -->
            <div class="cl-body">
              <div class="cl-section" style="border: 1px solid rgba(232, 89, 12, 0.45); background: rgba(232, 89, 12, 0.04); border-radius: 8px; padding: 16px; margin-bottom: 16px;">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🎨</span>
                  <h3 class="cl-section-title" style="color: #e8590c;">Комплексный редизайн фронтенда по стандартам Hallmark (Hard Floor & App Screens)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Ликвидация визуального шума («AI slop»)</strong>: удалены шаблонные hero-секции, радиальные градиенты, декоративные радужные иконки и избыточные эффекты наведения. Главная страница преобразована в строгий рабочий тулбар инженера с мгновенным доступом к документации и приоритетным реестром сохранённых расчётов.
                  </li>
                  <li>
                    <strong>Сквозная система дизайн-токенов</strong>: все изолированные шестнадцатеричные цветовые литералы и чистый белый цвет <code>#fff</code> заменены на семантические токены платформы (<code>--bg-card</code>, <code>--border-color</code>, <code>--text-primary</code>, <code>--color-primary</code> и др.), обеспечив безупречную контрастность во всех 4 темах оформления (Light, Dark, Emerald, Ocean).
                  </li>
                  <li>
                    <strong>Инженерная эргономика и доступность (:focus-visible)</strong>: для всех интерактивных контролов (кнопки, вкладки, селекторы, поля ввода) настроены контрастные двухпиксельные фокус-кольца с отступом (2px outline), гарантирующие удобное управление с клавиатуры. Графические SVG-элементы снабжены атрибутами доступности (<code>aria-label</code>, <code>aria-hidden</code>).
                  </li>
                  <li>
                    <strong>Поддержка пользователей с чувствительностью к движению (prefers-reduced-motion)</strong>: запрещено использование свойства <code>transition: all</code> в пользу точечных списков анимируемых свойств; во все стили внедрен блок <code>@media (prefers-reduced-motion: reduce)</code>.
                  </li>
                  <li>
                    <strong>Строгая 4px-сетка отступов</strong>: все зазоры, внутренние и внешние отступы стандартизированы с шагом 4px (8px, 12px, 16px, 24px, 32px), исключая визуальный дребезг верстки.
                  </li>
                  <li>
                    <strong>Модернизация всех модулей фронтенда</strong>:
                    <ul style="margin-top: 8px;">
                      <li><em>Авторизация</em> (<code>LoginPage</code>, <code>RegisterPage</code>) — лаконичные карточки входа и 2FA с контрастным фокусом;</li>
                      <li><em>Калькуляторы</em> (<code>ChamberFurnace</code>, <code>ConveyorFurnace</code>, <code>DrumDryer</code>, <code>ElectricFurnace</code>) — нейтральные подложки в шапках, упорядоченные таблицы режимов и гармоничные кнопки запуска;</li>
                      <li><em>Мониторинг IIoT</em> (<code>IoTPanel</code>) — замена эмодзи на строгие векторные иконки Ant Design, удаление боковых статусных полос с карточек;</li>
                      <li><em>Аналитика и A/B сравнение</em> (<code>AnalyticsPage</code>, <code>ScenarioCompareView</code>) — интеграция токенов в графики трендов и таблицы сравнения балансов;</li>
                      <li><em>Администрирование и настройки</em> (<code>AdminPanel</code>, <code>SettingsPage</code>) — моноширинные табличные цифры (<code>tabular-nums</code>) для числовых метрик и селектор языка без эмодзи-флагов.</li>
                    </ul>
                  </li>
                  <li>
                    <strong>Автоматизированный контроль качества</strong>: достигнуто 100% соответствие правилам линтера Hallmark (48 файлов, 0 FAIL, 0 REFLEX, 0 WARN), подтверждено прохождение всех 140/140 тестов Vitest и чистая production-сборка Vite.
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
