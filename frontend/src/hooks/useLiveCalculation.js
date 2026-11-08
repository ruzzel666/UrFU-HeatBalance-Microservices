import { useState, useEffect, useRef, useCallback } from 'react';
import { adaptFormToCommonInput } from '../workers/formToCommonAdapter';
import { calculateCommon } from '../workers/calculateCommon';

/**
 * React hook for real-time background heat balance computation via Web Worker.
 *
 * Features:
 * - 300 ms debounce to avoid CPU saturation during fast input keystrokes
 * - Worker lifecycle management (instantiation & cleanup on unmount)
 * - Request ID tagging to discard stale calculations
 * - Seamless fallback to synchronous/direct computation if Web Worker is unavailable (e.g. in test envs)
 *
 * @param {number} unitType - DryerUnitType
 * @param {Record<string, any>} formValues - Current values from Form
 * @param {Object} [options]
 * @param {number} [options.debounceMs=300] - Debounce interval in ms
 * @param {boolean} [options.enabled=true] - Whether live calculation is active
 * @returns {{ liveResult: any, isCalculating: boolean, error: string | null, durationMs: number | null }}
 */
export function useLiveCalculation(
  unitType,
  formValues,
  options = { debounceMs: 300, enabled: true }
) {
  const { debounceMs = 300, enabled = true } = options;

  const [liveResult, setLiveResult] = useState(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [error, setError] = useState(null);
  const [durationMs, setDurationMs] = useState(null);

  const workerRef = useRef(null);
  const timerRef = useRef(null);
  const reqIdRef = useRef(0);

  // Initialize Web Worker with fallback
  useEffect(() => {
    let worker = null;
    try {
      if (typeof Worker !== 'undefined') {
        worker = new Worker(
          new URL('../workers/calculateCommon.worker.js', import.meta.url),
          { type: 'module' }
        );

        worker.onmessage = (event) => {
          const { type, calculationId, result, durationMs: duration, error: errMsg } =
            event.data || {};

          // Discard stale calculation results
          if (calculationId !== reqIdRef.current) return;

          setIsCalculating(false);
          if (type === 'CALCULATE_SUCCESS') {
            setLiveResult(result);
            setDurationMs(duration ?? null);
            setError(null);
          } else if (type === 'CALCULATE_ERROR') {
            setError(errMsg || 'Ошибка расчёта');
          }
        };

        worker.onerror = (err) => {
          console.warn('[useLiveCalculation] Worker error, falling back to direct calculation:', err);
          setError(err?.message || 'Ошибка в Web Worker');
          setIsCalculating(false);
        };

        workerRef.current = worker;
      }
    } catch (e) {
      console.warn('[useLiveCalculation] Web Worker initialization skipped (using direct mode):', e);
    }

    return () => {
      if (worker) {
        worker.terminate();
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Debounced calculation trigger
  useEffect(() => {
    if (!enabled || !formValues) return;

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      const nextId = ++reqIdRef.current;
      setIsCalculating(true);

      try {
        const commonInput = adaptFormToCommonInput(unitType, formValues);

        if (workerRef.current) {
          workerRef.current.postMessage({
            type: 'CALCULATE',
            calculationId: nextId,
            input: commonInput,
          });
        } else {
          // Direct fallback for environments without Web Worker (vitest/jsdom/SSR)
          const start = performance.now();
          const result = calculateCommon(commonInput);
          const duration = performance.now() - start;

          if (nextId === reqIdRef.current) {
            setLiveResult(result);
            setDurationMs(duration);
            setError(null);
            setIsCalculating(false);
          }
        }
      } catch (err) {
        if (nextId === reqIdRef.current) {
          setError(err?.message || 'Ошибка подготовки исходных данных');
          setIsCalculating(false);
        }
      }
    }, debounceMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [formValues, unitType, enabled, debounceMs]);

  return {
    liveResult,
    isCalculating,
    error,
    durationMs,
  };
}

export default useLiveCalculation;
