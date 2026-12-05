import { useCallback, useEffect, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { hapticLight, hapticSuccess, hapticTap } from '../utils/haptics';

export type UpdateCheckResult =
  | 'idle'
  | 'up-to-date'
  | 'update-available'
  | 'offline';

const AUTO_CHECK_THROTTLE_MS = 15000;

export interface PwaUpdateController {
  appVersion: string;
  needRefresh: boolean;
  showBanner: boolean;
  isChecking: boolean;
  isUpdating: boolean;
  isForceRefreshing: boolean;
  checkResult: UpdateCheckResult;
  checkForUpdates: () => Promise<void>;
  applyUpdate: () => Promise<void>;
  dismissBanner: () => void;
  forceRefreshApp: () => Promise<void>;
}

/**
 * Manages VitePWA (`registerType: 'prompt'`) service worker updates:
 * - Automatically checks on startup and whenever the user returns to the app (`visibilitychange`).
 * - Exposes manual "Check for Updates", 1-tap "Update Now" (`updateServiceWorker(true)`),
 *   and a safe "Force Refresh App" that clears Cache Storage only (never touches localStorage).
 */
export function usePwaUpdate(): PwaUpdateController {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const lastAutoCheckRef = useRef<number>(0);

  const [isBannerDismissed, setIsBannerDismissed] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [isForceRefreshing, setIsForceRefreshing] = useState<boolean>(false);
  const [checkResult, setCheckResult] = useState<UpdateCheckResult>('idle');

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      registrationRef.current = registration;

      // Immediately check for a newer Vercel deployment on startup when online
      if (typeof navigator === 'undefined' || navigator.onLine) {
        lastAutoCheckRef.current = Date.now();
        void registration.update().catch(() => {
          // Ignore silent startup update failures (e.g. flaky captive portal)
        });
      }
    },
    onNeedRefresh() {
      setIsBannerDismissed(false);
      setCheckResult('update-available');
    },
    onRegisterError(error) {
      console.error('[PWA Update] Service worker registration error:', error);
    },
  });

  // Check for updates automatically whenever the user returns to the installed PWA
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const triggerBackgroundCheck = async () => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      const now = Date.now();
      if (now - lastAutoCheckRef.current < AUTO_CHECK_THROTTLE_MS) return;
      lastAutoCheckRef.current = now;

      try {
        const reg =
          registrationRef.current ??
          (typeof navigator !== 'undefined' && 'serviceWorker' in navigator
            ? (await navigator.serviceWorker.getRegistration()) ?? null
            : null);

        if (reg) {
          registrationRef.current = reg;
          await reg.update();
        }
      } catch {
        // Silent background check failure
      }
    };

    const handleVisibilityChange = () => {
      void triggerBackgroundCheck();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Keep checkResult in sync whenever needRefresh flips true
  useEffect(() => {
    if (needRefresh) {
      setCheckResult('update-available');
    }
  }, [needRefresh]);

  const checkForUpdates = useCallback(async () => {
    if (isChecking || isUpdating) return;

    hapticTap();
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCheckResult('offline');
      return;
    }

    if (needRefresh) {
      setCheckResult('update-available');
      setIsBannerDismissed(false);
      return;
    }

    setIsChecking(true);
    setCheckResult('idle');

    try {
      const reg =
        registrationRef.current ??
        (typeof navigator !== 'undefined' && 'serviceWorker' in navigator
          ? (await navigator.serviceWorker.getRegistration()) ?? null
          : null);

      if (!reg) {
        // Fallback when running in environments without an active SW registration
        await new Promise((resolve) => window.setTimeout(resolve, 420));
        setCheckResult('up-to-date');
        return;
      }

      registrationRef.current = reg;
      lastAutoCheckRef.current = Date.now();
      await reg.update();

      // If a new SW just began installing, wait briefly for it to reach `installed`
      if (reg.installing) {
        const installingWorker = reg.installing;
        await new Promise<void>((resolve) => {
          const timeoutId = window.setTimeout(() => {
            installingWorker.removeEventListener('statechange', onStateChange);
            resolve();
          }, 3500);

          const onStateChange = () => {
            if (
              installingWorker.state === 'installed' ||
              installingWorker.state === 'redundant'
            ) {
              window.clearTimeout(timeoutId);
              installingWorker.removeEventListener('statechange', onStateChange);
              resolve();
            }
          };

          installingWorker.addEventListener('statechange', onStateChange);
        });
      }

      if (reg.waiting || needRefresh) {
        setCheckResult('update-available');
        setIsBannerDismissed(false);
      } else {
        setCheckResult('up-to-date');
      }
    } catch {
      setCheckResult('up-to-date');
    } finally {
      setIsChecking(false);
    }
  }, [isChecking, isUpdating, needRefresh]);

  const applyUpdate = useCallback(async () => {
    if (isUpdating) return;
    hapticSuccess();
    setIsUpdating(true);
    try {
      await updateServiceWorker(true);
    } catch {
      window.location.reload();
    }
  }, [isUpdating, updateServiceWorker]);

  const dismissBanner = useCallback(() => {
    hapticLight();
    setIsBannerDismissed(true);
  }, []);

  /**
   * Safely clears ONLY browser Cache Storage (Workbox/HTTP asset caches) and reloads.
   * Strictly NEVER touches localStorage so meals, water, weight, profile, and API keys stay 100% intact.
   */
  const forceRefreshApp = useCallback(async () => {
    if (isForceRefreshing) return;
    hapticTap();
    setIsForceRefreshing(true);

    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const cacheKeys = await window.caches.keys();
        await Promise.all(cacheKeys.map((key) => window.caches.delete(key)));
      }

      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const reg =
          registrationRef.current ??
          (await navigator.serviceWorker.getRegistration());
        if (reg) {
          await reg.update().catch(() => {});
          if (reg.waiting) {
            await updateServiceWorker(true);
            return;
          }
        }
      }
    } catch {
      // Proceed to reload cleanly
    }

    window.location.reload();
  }, [isForceRefreshing, updateServiceWorker]);

  const appVersion =
    typeof __APP_VERSION__ === 'string' && __APP_VERSION__
      ? __APP_VERSION__
      : 'Dev';

  return {
    appVersion,
    needRefresh,
    showBanner: needRefresh && !isBannerDismissed,
    isChecking,
    isUpdating,
    isForceRefreshing,
    checkResult,
    checkForUpdates,
    applyUpdate,
    dismissBanner,
    forceRefreshApp,
  };
}
