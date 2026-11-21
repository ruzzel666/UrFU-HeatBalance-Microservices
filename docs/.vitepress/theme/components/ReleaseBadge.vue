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
      title="Посмотреть список изменений релиза v. 1.6.8"
    >
      <span class="release-tag">v. 1.6.8</span>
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
                  <span class="cl-version-badge">Релиз v. 1.6.8</span>
                  <span class="cl-date">Ноябрь 2026</span>
                  <span class="cl-status">Актуальная версия</span>
                </div>
                <h2 id="cl-modal-title" class="cl-title">
                  UrFU HeatBalance · Платформа теплотехнических расчётов
                </h2>
                <p class="cl-subtitle">
                  Сводка ключевых изменений, отказоустойчивости и страницы системных сбоев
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

            <!-- Тело модального окна: ТОЛЬКО текущий релиз v. 1.6.8 -->
            <div class="cl-body">
              <div class="cl-section" style="border: 1px solid rgba(232, 89, 12, 0.45); background: rgba(232, 89, 12, 0.04); border-radius: 8px; padding: 16px; margin-bottom: 16px;">
                <div class="cl-section-header">
                  <span class="cl-section-icon">🛡️</span>
                  <h3 class="cl-section-title" style="color: #e8590c;">Отказоустойчивость, изоляция данных и страница системных сбоев</h3>
                </div>
                <ul class="cl-list">
                  <li>
                    <strong>Инженерная страница системных сбоев и 404 (<code>NotFoundPage</code>)</strong>: создана специализированная страница в индустриальном стиле платформы, обрабатывающая 4 типа внештатных ситуаций (<code>404 Маршрут не найден</code>, <code>Офлайн / Потеря сети</code>, <code>503 Недоступность шлюза</code>, <code>Сбой рендеринга ErrorBoundary</code>). Страница оснащена интерактивной SVG-мнемосхемой печи, панелью телеметрии, кнопкой экспресс-тестирования связи с API и быстрым переходом к агрегатам.
                  </li>
                  <li>
                    <strong>Изоляция данных в IIoT-модуле (<code>IoTService</code>)</strong>: исключена возможность несанкционированной привязки физических датчиков к чужим наборам данных (<code>datasetId</code>). Внедрена строгая валидация владения датасетом через <code>DatasetApiClient</code> и сквозная передача JWT-токена в фоновых шинных событиях.
                  </li>
                  <li>
                    <strong>Мгновенная инвалидация отозванных сессий (<code>HeatBalance.Auth</code>)</strong>: при отзыве устройств или сессий теперь выполняется немедленная ротация <code>SecurityStamp</code> пользователя и отзыв всех активных refresh-токенов OpenIddict, полностью блокируя дальнейшую работу со старых сессий.
                  </li>
                  <li>
                    <strong>Защита от перебора одноразовых кодов (OTP Rate-Limiting)</strong>: внедрён строгий лимит попыток ввода кодов подтверждения (максимум 5 попыток) для верификации email, включения 2FA и управления доверенными устройствами.
                  </li>
                  <li>
                    <strong>Разграничение привилегий (<code>RunService</code>)</strong>: удаление расчётных сценариев переведено с избыточной политики <code>runs:read</code> на строгую гранулированную политику наименьших привилегий <code>runs:delete</code>.
                  </li>
                  <li>
                    <strong>Надёжная персистентность криптографических сертификатов OpenIddict</strong>: выполнена миграция на API .NET 9 (<code>X509CertificateLoader</code>), добавлена самогенерация постоянных сертификатов при первом запуске и выделенный Docker-том <code>auth_certs</code> для сохранения сессий между деплоями.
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
