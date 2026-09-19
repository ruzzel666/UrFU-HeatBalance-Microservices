<script setup>
import { ref, onMounted, onUnmounted } from 'vue';

const isVisible = ref(false);
const scrollProgress = ref(0);
const circumference = 2 * Math.PI * 18; // r = 18 -> ~113.097

let rafScrollId = null;

function updateScrollState() {
  if (typeof window === 'undefined') return;

  const currentScroll = window.scrollY || document.documentElement.scrollTop;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;

  isVisible.value = currentScroll > 280;

  if (maxScroll > 0) {
    const rawProgress = currentScroll / maxScroll;
    scrollProgress.value = Math.min(Math.max(rawProgress, 0), 1);
  } else {
    scrollProgress.value = 0;
  }
}

function onScroll() {
  if (rafScrollId) return;
  rafScrollId = requestAnimationFrame(() => {
    updateScrollState();
    rafScrollId = null;
  });
}

function scrollToTop() {
  if (typeof window === 'undefined') return;

  // Если у пользователя включен режим пониженного движения
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.scrollTo(0, 0);
    return;
  }

  const startPosition = window.scrollY || document.documentElement.scrollTop;
  if (startPosition <= 0) return;

  // Адаптивная длительность анимации (от 350 мс до 750 мс)
  const duration = Math.min(750, Math.max(350, Math.sqrt(startPosition) * 14));
  const startTime = performance.now();

  let animationFrameId = null;

  function step(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);

    // Кинетическое замедление (ease-out cubic)
    const ease = 1 - Math.pow(1 - progress, 3);
    window.scrollTo(0, startPosition * (1 - ease));

    if (progress < 1) {
      animationFrameId = requestAnimationFrame(step);
    }
  }

  // Мягкая отмена анимации при ручном вмешательстве пользователя
  const cancelAnimation = () => {
    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId);
      animationFrameId = null;
    }
    window.removeEventListener('wheel', cancelAnimation);
    window.removeEventListener('touchstart', cancelAnimation);
  };

  window.addEventListener('wheel', cancelAnimation, { passive: true, once: true });
  window.addEventListener('touchstart', cancelAnimation, { passive: true, once: true });

  animationFrameId = requestAnimationFrame(step);
}

onMounted(() => {
  updateScrollState();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
});

onUnmounted(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    if (rafScrollId) cancelAnimationFrame(rafScrollId);
  }
});
</script>

<template>
  <button
    type="button"
    class="back-to-top-btn"
    :class="{ visible: isVisible }"
    :aria-label="'Вернуться в начало страницы'"
    :title="'Вернуться в начало страницы'"
    @click="scrollToTop"
  >
    <svg class="progress-ring" viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
      <!-- Группа окружностей с поворотом для старта индикатора на 12 часах -->
      <g transform="rotate(-90 22 22)">
        <!-- Фоновая дорожка прогресса -->
        <circle
          class="progress-ring-bg"
          cx="22"
          cy="22"
          r="18"
        />
        <!-- Индикатор прочитанного прогресса страницы -->
        <circle
          class="progress-ring-fill"
          cx="22"
          cy="22"
          r="18"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="circumference * (1 - scrollProgress)"
        />
      </g>
      <!-- Четкая иконка стрелки вверх -->
      <path
        class="arrow-icon"
        d="M15 25L22 18L29 25"
      />
    </svg>
  </button>
</template>

<style scoped>
.back-to-top-btn {
  position: fixed;
  right: 28px;
  bottom: 28px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--vp-c-divider);
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: var(--vp-c-text-2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  opacity: 0;
  transform: translateY(16px) scale(0.9);
  pointer-events: none;
  transition:
    opacity 0.25s ease,
    transform 0.25s cubic-bezier(0.16, 1, 0.3, 1),
    background-color 0.2s ease,
    border-color 0.2s ease,
    box-shadow 0.25s ease,
    color 0.2s ease;
  z-index: 50;
  outline: none;
}

.dark .back-to-top-btn {
  background: rgba(30, 41, 59, 0.88);
  border-color: rgba(255, 255, 255, 0.12);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  color: var(--vp-c-text-2);
}

.back-to-top-btn.visible {
  opacity: 1;
  transform: translateY(0) scale(1);
  pointer-events: auto;
}

.back-to-top-btn:hover {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
  transform: translateY(-3px) scale(1.04);
  box-shadow: 0 8px 24px rgba(232, 89, 12, 0.25);
}

.dark .back-to-top-btn:hover {
  box-shadow: 0 8px 24px rgba(255, 122, 69, 0.3);
}

.back-to-top-btn:active {
  transform: translateY(-1px) scale(0.98);
}

.progress-ring {
  display: block;
}

.progress-ring-bg {
  fill: none;
  stroke: var(--vp-c-divider);
  stroke-width: 2.2;
  opacity: 0.5;
}

.progress-ring-fill {
  fill: none;
  stroke: var(--vp-c-brand-1);
  stroke-width: 2.2;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.08s linear;
}

.arrow-icon {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.2s ease;
}

.back-to-top-btn:hover .arrow-icon {
  transform: translateY(-1px);
}

@media (max-width: 768px) {
  .back-to-top-btn {
    right: 18px;
    bottom: 20px;
    width: 40px;
    height: 40px;
  }
}
</style>
