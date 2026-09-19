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
              <!-- Раздел 1: Расчётные движки -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🔥</span>
                  <h3 class="cl-section-title">Теплотехнические расчёты 4 типов агрегатов</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Камерная сушильная печь</strong>: стационарный расчёт горения топлива, материального баланса, теплопотерь через ограждения и полезного тепла садки.
                  </li>
                  <li>
                    <strong>Конвейерная сушильная печь</strong>: математическая модель непрерывного нагрева и охлаждения транспортирующей ленты и технологических тележек.
                  </li>
                  <li>
                    <strong>Электрическая печь</strong>: расчёт прямого электронагрева, энергопотребления ТЭНов, удельного расхода электроэнергии (кВт·ч/т) и термодинамического КПД.
                  </li>
                  <li>
                    <strong>Сушильный барабан</strong>: тепловой баланс сушки дисперсных материалов топочными газами в прямоточных и противоточных технологических схемах.
                  </li>
                </ul>
              </div>

              <!-- Раздел 2: Промышленный IoT -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">📡</span>
                  <h3 class="cl-section-title">Промышленный IoT и телеметрия (IIoT)</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>15 типов датчиков</strong>: приём замеров температуры, давления, расхода природного газа и дутьевого воздуха, влажности и состава отходящих дымовых газов.
                  </li>
                  <li>
                    <strong>Аппаратная аутентификация</strong>: защита потоков телеметрии уникальными криптографическими токенами <code>X-Device-Token</code>.
                  </li>
                  <li>
                    <strong>Виртуальные технологические группы</strong>: объединение разнородных датчиков агрегата с механизмом слияния параметров <em>JSON Deep Merge</em> в реальном времени.
                  </li>
                </ul>
              </div>

              <!-- Раздел 3: Предиктивная аналитика -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">📈</span>
                  <h3 class="cl-section-title">Предиктивная аналитика и оптимизация</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Детекция аномалий (Z-Score)</strong>: статистический классификатор технологических сбоев при отклонении параметров более чем на 3σ.
                  </li>
                  <li>
                    <strong>Прогнозирование деградации (МНК)</strong>: линейная экстраполяция методом наименьших квадратов для оценки остаточного ресурса футеровки печи до планово-предупредительного ремонта (ППР).
                  </li>
                  <li>
                    <strong>Фильтрация шумов (SMA)</strong>: сглаживание высокочастотных колебаний замеров температуры методом простого скользящего среднего.
                  </li>
                </ul>
              </div>

              <!-- Раздел 4: Документация и интерфейс -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🔍</span>
                  <h3 class="cl-section-title">Портал документации и визуализация</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Векторные схемы Mermaid</strong>: полная замена устаревшей моноширинной псевдографики на современные схемы <code>flowchart</code> и графики <code>xychart-beta</code> во всех 21 разделах.
                  </li>
                  <li>
                    <strong>Изолированный Zoom &amp; Pan</strong>: механизм локального приближения, отдаления, перетаскивания и полноэкранного просмотра масштабных схем без искажения вёрстки страниц.
                  </li>
                  <li>
                    <strong>Анимированная эмблема и фавикон</strong>: фирменная векторная анимация теплового факела и орбит баланса в Hero-секции.
                  </li>
                </ul>
              </div>

              <!-- Раздел 5: Микросервисная платформа -->
              <div class="cl-section">
                <div class="cl-section-header">
                  <span class="cl-section-icon">⚙️</span>
                  <h3 class="cl-section-title">Инфраструктура и микросервисный стек</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Платформа .NET 10</strong>: перевод расчётных микросервисов на современный высокопроизводительный рантайм.
                  </li>
                  <li>
                    <strong>YARP API Gateway</strong>: сквозная периметральная маршрутизация клиентских запросов.
                  </li>
                  <li>
                    <strong>Событийная шина</strong>: асинхронное взаимодействие микросервисов через <em>MassTransit</em> и брокер <em>RabbitMQ</em> с L2-кэшированием в <em>Redis 7.0</em>.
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
