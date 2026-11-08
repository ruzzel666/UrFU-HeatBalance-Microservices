import { calculateCommon } from './calculateCommon';

/**
 * Dedicated Web Worker for real-time background heat balance computation.
 * Prevents main UI thread blocking during high-frequency parameter edits.
 */
self.onmessage = (event) => {
  const { type, calculationId, input } = event.data || {};

  if (type === 'CALCULATE') {
    const startTime = performance.now();
    try {
      const result = calculateCommon(input);
      const durationMs = performance.now() - startTime;

      self.postMessage({
        type: 'CALCULATE_SUCCESS',
        calculationId,
        result,
        durationMs,
      });
    } catch (err) {
      self.postMessage({
        type: 'CALCULATE_ERROR',
        calculationId,
        error: err?.message || 'Ошибка вычисления теплового баланса',
      });
    }
  }
};
