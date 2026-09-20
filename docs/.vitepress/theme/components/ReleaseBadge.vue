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
      title="Посмотреть список изменений релиза v1.5"
    >
      <span class="release-tag">v1.5</span>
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
                  <span class="cl-version-badge">Релиз v1.5</span>
                  <span class="cl-date">Сентябрь 2026</span>
                  <span class="cl-status">Актуальная версия</span>
                </div>
                <h2 id="cl-modal-title" class="cl-title">
                  UrFU HeatBalance · Платформа теплотехнических расчётов
                </h2>
                <p class="cl-subtitle">
                  Сводка ключевых новшеств, математических модулей и архитектурных обновлений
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
              <!-- Раздел 1: Новый IoT Сервис -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">📡</span>
                  <h3 class="cl-section-title">Новый сервис промышленного интернета вещей (IoTService)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>15 типов технологических датчиков</strong>: сквозной приём замеров температуры зон печи, давления, расхода природного газа и дутья, влажности и состава отходящих дымовых газов.
                  </li>
                  <li>
                    <strong>Аппаратная аутентификация КИПиА</strong>: авторизация промышленных контроллеров и шлюзов по индивидуальным криптографическим токенам <code>X-Device-Token</code>.
                  </li>
                  <li>
                    <strong>Технологические группы и слияние данных</strong>: объединение разнородных датчиков агрегата в виртуальные группы с алгоритмом <em>JSON Deep Merge</em> в реальном времени.
                  </li>
                  <li>
                    <strong>Режим симуляции</strong>: встроенный генератор реалистичной телеметрии для пусконаладки, тестирования и демонстрации без подключения физических приборов.
                  </li>
                </ul>
              </div>

              <!-- Раздел 2: Новый Сервис Аналитики -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">📈</span>
                  <h3 class="cl-section-title">Новый сервис предиктивной аналитики (AnalyticsService)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Детекция аномалий (Z-Score)</strong>: статистический классификатор сбоев тепловых режимов и отклонений параметров горения с порогом более 3σ.
                  </li>
                  <li>
                    <strong>Прогнозирование деградации футеровки (МНК)</strong>: линейная экстраполяция методом наименьших квадратов с расчётом даты планово-предупредительного ремонта (ППР).
                  </li>
                  <li>
                    <strong>Фильтрация шумов (SMA)</strong>: сглаживание высокочастотных флуктуаций показаний датчиков методом скользящего среднего.
                  </li>
                  <li>
                    <strong>Эталонный бенчмаркинг</strong>: модуль сравнения текущих режимов работы с историческими оптимумами для снижения расхода энергоресурсов.
                  </li>
                </ul>
              </div>

              <!-- Раздел 3: Переработанный раздел Настройки -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">⚙️</span>
                  <h3 class="cl-section-title">Глубокая переработка раздела «Настройки»</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Инженерный реестр единиц измерения</strong>: поддержка пресетов (СИ, техническая), динамическая конвертация размерностей и интерактивная песочница (Live Sandbox).
                  </li>
                  <li>
                    <strong>Профиль и безопасность</strong>: централизованное управление учётной записью инженера, смена паролей и параметры сессий.
                  </li>
                  <li>
                    <strong>Персонализация интерфейса</strong>: адаптивная тема (светлая/тёмная), компактный режим таблиц, управление анимациями и точность округления чисел.
                  </li>
                  <li>
                    <strong>Диагностика микросервисов (Health Check)</strong>: мониторинг состояния доступности всех сервисов платформы и аудит локального хранилища.
                  </li>
                </ul>
              </div>

              <!-- Раздел 4: Сопутствующие улучшения -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">✨</span>
                  <h3 class="cl-section-title">Сопутствующие улучшения и оптимизации</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Интерактивный просмотр схем (Zoom &amp; Pan)</strong>: локальное масштабирование и полноэкранный режим просмотра технологических топологий без искажения вёрстки документации.
                  </li>
                  <li>
                    <strong>Векторная графика Mermaid</strong>: полная замена устаревшей псевдографики ASCII-art на современные схемы <code>flowchart</code> и графики <code>xychart-beta</code> во всех 21 разделах.
                  </li>
                  <li>
                    <strong>Фирменная символика</strong>: анимированная векторная эмблема теплового баланса и фавикон для портала документации.
                  </li>
                  <li>
                    <strong>Индикация версии v1.5</strong>: актуализация статуса микросервисной архитектуры на главной странице и оптимизация сборки бандлов.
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
