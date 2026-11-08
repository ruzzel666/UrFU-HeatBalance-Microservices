import { lazy } from 'react';

/**
 * Resilient dynamic import wrapper with exponential backoff retry
 * and session-scoped reload fallback for updated bundle hashes.
 *
 * @param {() => Promise<{ default: React.ComponentType<any> }>} importer - Dynamic import function
 * @param {number} [maxRetries=3] - Number of retry attempts before giving up or triggering reload
 * @returns {React.LazyExoticComponent<React.ComponentType<any>>}
 */
export function lazyWithRetry(importer, maxRetries = 3) {
  return lazy(async () => {
    // Generate a deterministic storage key based on the function body / module path
    const fnString = importer.toString();
    const hash = fnString.split('').reduce((acc, char) => (acc << 5) - acc + char.charCodeAt(0), 0);
    const reloadKey = `hb_lazy_retry_reloaded_${Math.abs(hash)}`;

    let lastError = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const module = await importer();
        // Clear reload marker on successful resolution
        try {
          sessionStorage.removeItem(reloadKey);
        } catch {
          // Ignore sessionStorage access errors in sandboxed environments
        }
        return module;
      } catch (err) {
        lastError = err;
        console.warn(`[lazyWithRetry] Failed to load chunk (attempt ${attempt + 1}/${maxRetries + 1}):`, err);

        // If attempts remain, wait with exponential backoff (400ms, 800ms, 1600ms)
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 400;
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    }

    // All retries failed. Check if we should trigger a single hard reload to fetch fresh HTML/manifest
    try {
      const alreadyReloaded = sessionStorage.getItem(reloadKey);
      if (!alreadyReloaded) {
        console.warn('[lazyWithRetry] Chunk load failed after retries. Triggering hard reload to sync bundles...');
        sessionStorage.setItem(reloadKey, 'true');
        window.location.reload();
        // Return a hanging promise to prevent unhandled rejection during page unload
        return new Promise(() => {});
      }
    } catch {
      // Storage access blocked or unavailable
    }

    // If reload already happened or failed, rethrow the error to be caught by ErrorBoundary
    throw lastError || new Error('Failed to dynamically load chunk after multiple retries.');
  });
}

export default lazyWithRetry;
