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
      title="Посмотреть список изменений релиза v. 1.7.0"
    >
      <span class="release-tag">v. 1.7.0</span>
      <span class="release-title">Что нового в обновлении</span>
      <span class="release-arrow" aria-hidden="true">→</span>
    </button>

    <!-- Модальное окно чейнджлога -->
    <ClientOnly>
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
                  <span class="cl-version-badge">Релиз v. 1.7.0</span>
                  <span class="cl-date">Декабрь 2026</span>
                  <span class="cl-status">Актуальная версия</span>
                </div>
                <h2 id="cl-modal-title" class="cl-title">
                  UrFU HeatBalance · Платформа теплотехнических расчётов
                </h2>
                <p class="cl-subtitle">
                  Микросервис Экспертной системы, пошаговый мастер /expert-system и редактор базы знаний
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

            <!-- Тело модального окна: ТОЛЬКО текущий релиз v. 1.7.0 -->
            <div class="cl-body">
              <div class="cl-section" style="border: 1px solid rgba(232, 89, 12, 0.45); background: rgba(232, 89, 12, 0.04); border-radius: 8px; padding: 16px; margin-bottom: 16px;">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🧠</span>
                  <h3 class="cl-section-title" style="color: #e8590c;">Микросервис Экспертной системы, пошаговый мастер /expert-system и редактор базы знаний</h3>
                </div>
                <p style="margin: 0 0 12px; font-size: 13.5px; color: var(--vp-c-text-2);">
                  В версии <strong>1.7.0</strong> платформа расширена новым микросервисом <strong>Экспертной системы</strong> (<code>HeatBalance.ExpertService</code> на .NET 10 и PostgreSQL) для интеллектуального выбора статей теплового баланса сушильных печей, добавлен интерактивный пошаговый веб-мастер с SVG-графом «Дерево целей», реализована прямая интеграция с калькуляторами и редактор базы знаний в Админ-панели.
                </p>
                <ul class="cl-list">
                  <li>
                    <strong>Новый микросервис Экспертной системы (<code>HeatBalance.ExpertService</code>)</strong>: реализован на .NET 10 с хранением базы знаний и истории консультаций в PostgreSQL (<code>heat_balance_expert</code>). Перенесена полная база знаний: <strong>24 профиля</strong> теплового баланса (<code>100–123</code>), <strong>28 вопросов</strong> 6 уровней опроса, <strong>42 дуги графа</strong> (<code>F01–F42</code>), <strong>33 продукционных правила</strong> (<code>P01–P30</code>, <code>D01–D06</code>), <strong>матрица 15 статей</strong> и <strong>каталог 16 промышленных агрегатов</strong> (<code>A01–A16</code>). Настроены маршрутизация через YARP Gateway, скоупы <code>expert:read</code>/<code>expert:write</code> и проверка здоровья в системе.
                  </li>
                  <li>
                    <strong>Веб-интерфейс пошагового мастера (<code>/expert-system</code>)</strong>: добавлен новый раздел в боковом меню с 7-шаговой диагностикой печи, быстрой загрузкой эталонного примера (<strong>Профиль 101</strong>), таблицей матрицы 15 статей, подбором совместимых печей из каталога, 10-шаговым журналом вывода с физическими объяснениями, вкладкой <strong>«История консультаций»</strong> и экспортом многолистового протокола в Excel (<code>.xlsx</code>).
                  </li>
                  <li>
                    <strong>Интерактивный SVG-граф «Дерево целей»</strong>: наглядная векторная схема всех 6 уровней логического вывода с подсветкой пройденных узлов и дуг до терминального узла <code>999</code>.
                  </li>
                  <li>
                    <strong>Прямая интеграция с расчётными калькуляторами</strong>: кнопка «Перейти к расчёту» автоматически открывает нужный калькулятор (<code>Камерная</code>, <code>Конвейерная</code>, <code>Электрическая</code>, <code>Сушильный барабан</code>), предзаполняет параметры (<code>W1</code>, <code>W2</code>, <code>t2</code>, <code>α</code>, <code>Δα</code>, <code>tм.нач</code>) и выводит информационный баннер с синтезированными уравнениями <code>Qприх</code>/<code>Qрасх</code> и списком активных статей.
                  </li>
                  <li>
                    <strong>Упрощение и обновление интерфейса калькуляторов (<code>SplitPane</code>)</strong>: убран лишний переключатель режимов экрана — оставлена единая двухоконная форма с панелью <strong>«Текущие показатели»</strong> и кнопкой <strong>«Рассчитать»</strong>.
                  </li>
                  <li>
                    <strong>Редактор базы знаний ЭС в Админ-панели (<code>ExpertKnowledgeTab</code>)</strong>: во вкладке «База знаний ЭС» администратор может редактировать профили и их активные статьи, включать/отключать правила и изменять числовые пороги верификации <code>D01–D05</code>, управлять каталогом агрегатов, вопросами и дугами с мгновенным применением к движку вывода и возможностью сброса к эталону.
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
    </ClientOnly>
  </div>
</template>
