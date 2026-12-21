<template>
  <!-- Монтирование логики Pan & Zoom для крупных схем документации -->
  <span class="mpz-anchor" hidden aria-hidden="true"></span>
</template>

<script setup>
import { onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useRoute } from 'vitepress';

const route = useRoute();

let observer = null;
const cleanupFns = new Map();

function applyTransform(svg, panX, panY, scale, isDragging = false) {
  svg.style.transformOrigin = 'center center';
  svg.style.transition = isDragging ? 'none' : 'transform 0.16s ease-out';
  svg.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
}

function updateScaleLabel(container, scale) {
  const label = container.querySelector('.mpz-scale');
  if (label) {
    label.textContent = `${Math.round(scale * 100)}%`;
  }
}

function setupDiagram(container) {
  if (container.dataset.zoomReady === 'true' || container.dataset.zoomReady === 'skipped') return;

  const svg = container.querySelector('svg');
  if (!svg) return;

  // Определение габаритов схемы
  let width = 0;
  let height = 0;
  const viewBox = svg.getAttribute('viewBox');
  if (viewBox) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4) {
      width = parts[2];
      height = parts[3];
    }
  }

  if (!width || !height) {
    const rect = svg.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
  }

  // Количество визуальных узлов в схеме (для комплексных топологий)
  const nodeCount = svg.querySelectorAll('.node, .cluster, .actor, .messageLine0').length;

  // Фильтрация: применяем интерактивное масштабирование ТОЛЬКО для крупных/плотных схем.
  // Небольшие схемы остаются чистыми без кнопок и элементов управления.
  const isLarge = width >= 540 || height >= 320 || nodeCount >= 6;
  if (!isLarge) {
    container.dataset.zoomReady = 'skipped';
    return;
  }

  container.dataset.zoomReady = 'true';
  container.classList.add('mpz-wrapper');

  let scale = 1.0;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let startX = 0;
  let startY = 0;

  // Создание панели управления
  const toolbar = document.createElement('div');
  toolbar.className = 'mpz-toolbar';
  toolbar.setAttribute('aria-label', 'Панель масштабирования схемы');
  toolbar.innerHTML = `
    <button type="button" class="mpz-btn mpz-btn-zoom-in" title="Приблизить (+20%)" aria-label="Приблизить">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
    </button>
    <span class="mpz-scale" title="Текущий масштаб">100%</span>
    <button type="button" class="mpz-btn mpz-btn-zoom-out" title="Отдалить (-20%)" aria-label="Отдалить">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
    </button>
    <button type="button" class="mpz-btn mpz-btn-reset" title="Сбросить масштаб (100%)" aria-label="Сбросить">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg>
    </button>
    <button type="button" class="mpz-btn mpz-btn-fullscreen" title="Полноэкранный режим" aria-label="Полноэкранный режим">
      <svg class="mpz-icon-expand" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
      <svg class="mpz-icon-collapse" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="display:none;"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
    </button>
  `;

  container.appendChild(toolbar);

  function resetZoom() {
    scale = 1.0;
    panX = 0;
    panY = 0;
    applyTransform(svg, panX, panY, scale);
    updateScaleLabel(container, scale);
  }

  function changeScale(factor) {
    let nextScale = scale * factor;
    nextScale = Math.min(4.0, Math.max(0.4, nextScale));
    scale = Math.round(nextScale * 100) / 100;
    applyTransform(svg, panX, panY, scale);
    updateScaleLabel(container, scale);
  }

  function toggleFullscreen() {
    const isFs = container.classList.toggle('mpz-fullscreen');
    const expandIcon = toolbar.querySelector('.mpz-icon-expand');
    const collapseIcon = toolbar.querySelector('.mpz-icon-collapse');

    if (expandIcon && collapseIcon) {
      expandIcon.style.display = isFs ? 'none' : 'block';
      collapseIcon.style.display = isFs ? 'block' : 'none';
    }

    if (isFs) {
      document.body.classList.add('mpz-locked');
    } else {
      document.body.classList.remove('mpz-locked');
    }
  }

  // Обработчики кнопок панели
  const btnIn = toolbar.querySelector('.mpz-btn-zoom-in');
  const btnOut = toolbar.querySelector('.mpz-btn-zoom-out');
  const btnReset = toolbar.querySelector('.mpz-btn-reset');
  const btnFs = toolbar.querySelector('.mpz-btn-fullscreen');

  const onBtnIn = (e) => { e.stopPropagation(); changeScale(1.2); };
  const onBtnOut = (e) => { e.stopPropagation(); changeScale(1 / 1.2); };
  const onBtnReset = (e) => { e.stopPropagation(); resetZoom(); };
  const onBtnFs = (e) => { e.stopPropagation(); toggleFullscreen(); };

  btnIn?.addEventListener('click', onBtnIn);
  btnOut?.addEventListener('click', onBtnOut);
  btnReset?.addEventListener('click', onBtnReset);
  btnFs?.addEventListener('click', onBtnFs);

  // Панорамирование (Drag-to-Pan)
  const onPointerDown = (e) => {
    if (e.target.closest('.mpz-toolbar')) return;
    if (e.button !== 0) return; // Только левая кнопка мыши

    isDragging = true;
    startX = e.clientX - panX;
    startY = e.clientY - panY;
    container.classList.add('is-dragging');
    try {
      container.setPointerCapture(e.pointerId);
    } catch {}
  };

  const onPointerMove = (e) => {
    if (!isDragging) return;
    panX = e.clientX - startX;
    panY = e.clientY - startY;
    applyTransform(svg, panX, panY, scale, true);
  };

  const onPointerUp = (e) => {
    if (!isDragging) return;
    isDragging = false;
    container.classList.remove('is-dragging');
    try {
      container.releasePointerCapture(e.pointerId);
    } catch {}
  };

  // Колесико мыши: локальный зум без скролла родительской страницы
  const onWheel = (e) => {
    // Зум срабатывает при зажатой клавише Ctrl или если схема уже смасштабирована/развернута
    if (e.ctrlKey || scale !== 1.0 || container.classList.contains('mpz-fullscreen')) {
      e.preventDefault();
      const zoomFactor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
      changeScale(zoomFactor);
    }
  };

  // Двойной клик сбрасывает масштабирование
  const onDblClick = (e) => {
    if (e.target.closest('.mpz-toolbar')) return;
    resetZoom();
  };

  // Закрытие полноэкранного режима по Escape
  const onKeyDown = (e) => {
    if (e.key === 'Escape' && container.classList.contains('mpz-fullscreen')) {
      toggleFullscreen();
    }
  };

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerUp);
  container.addEventListener('wheel', onWheel, { passive: false });
  container.addEventListener('dblclick', onDblClick);
  window.addEventListener('keydown', onKeyDown);

  // Сохраняем функцию очистки
  cleanupFns.set(container, () => {
    btnIn?.removeEventListener('click', onBtnIn);
    btnOut?.removeEventListener('click', onBtnOut);
    btnReset?.removeEventListener('click', onBtnReset);
    btnFs?.removeEventListener('click', onBtnFs);
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('pointercancel', onPointerUp);
    container.removeEventListener('wheel', onWheel);
    container.removeEventListener('dblclick', onDblClick);
    window.removeEventListener('keydown', onKeyDown);
    toolbar.remove();
    container.classList.remove('mpz-wrapper', 'mpz-fullscreen', 'is-dragging');
    delete container.dataset.zoomReady;
  });
}

function scanAndInit() {
  if (typeof window === 'undefined') return;
  const containers = document.querySelectorAll('.mermaid');
  containers.forEach(container => {
    setupDiagram(container);
  });
}

onMounted(() => {
  if (typeof window === 'undefined') return;

  setTimeout(scanAndInit, 150);

  observer = new MutationObserver(() => {
    scanAndInit();
  });

  const contentRoot = document.querySelector('.vp-doc') || document.body;
  if (contentRoot) {
    observer.observe(contentRoot, { childList: true, subtree: true });
  }
});

watch(() => route.path, () => {
  nextTick(() => {
    setTimeout(scanAndInit, 250);
  });
});

onUnmounted(() => {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  cleanupFns.forEach(cleanup => cleanup());
  cleanupFns.clear();
  if (typeof document !== 'undefined') {
    document.body.classList.remove('mpz-locked');
  }
});
</script>
