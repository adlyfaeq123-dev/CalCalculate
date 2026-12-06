import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_SYNC_CONFIG,
  hasCloudData,
  isValidAppsScriptUrl,
  loadSyncConfig,
  pullFromCloud,
  pushToCloud,
  saveSyncConfig,
  SyncNetworkError,
  type CloudSyncConfig,
  type CloudSyncPayload,
  type CloudSyncStatus,
  type PulledCloudState,
} from '../services/googleSheetsSync';
import { playError } from '../utils/soundEffects';

const AUTO_SYNC_DEBOUNCE_MS = 2000;

export interface PendingCloudPullInfo {
  cloudLastSyncedAt: string | null;
  pulled: PulledCloudState;
}

interface UseGoogleSheetsSyncParams {
  payload: CloudSyncPayload;
  onApplyPulledState: (state: PulledCloudState) => void;
}

export function useGoogleSheetsSync({
  payload,
  onApplyPulledState,
}: UseGoogleSheetsSyncParams) {
  const [syncConfig, setSyncConfig] = useState<CloudSyncConfig>(() =>
    loadSyncConfig()
  );
  const isConnected = isValidAppsScriptUrl(syncConfig.scriptUrl);

  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() =>
    !isConnected
      ? 'not-connected'
      : syncConfig.lastSyncedAt
        ? 'synced'
        : 'pending'
  );
  const [lastError, setLastError] = useState<string | null>(null);
  const [isPulling, setIsPulling] = useState<boolean>(false);
  const [pendingCloudPull, setPendingCloudPull] =
    useState<PendingCloudPullInfo | null>(null);
  const [, setClockTick] = useState<number>(0);

  const payloadRef = useRef<CloudSyncPayload>(payload);
  payloadRef.current = payload;

  const configRef = useRef<CloudSyncConfig>(syncConfig);
  configRef.current = syncConfig;

  const pendingCloudPullRef = useRef<PendingCloudPullInfo | null>(
    pendingCloudPull
  );
  pendingCloudPullRef.current = pendingCloudPull;

  const hasPendingRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);
  const isInitialRenderRef = useRef<boolean>(true);
  const skipNextAutoSyncRef = useRef<boolean>(false);
  const prevPayloadSnapshotRef = useRef<{
    mealsByDate: CloudSyncPayload['mealsByDate'];
    waterByDate: CloudSyncPayload['waterByDate'];
    weightByDate: CloudSyncPayload['weightByDate'];
    customFoods: CloudSyncPayload['customFoods'];
    dailyGoal: CloudSyncPayload['dailyGoal'];
    waterGoal: CloudSyncPayload['waterGoal'];
    energyUnit: CloudSyncPayload['energyUnit'];
    accentColor: CloudSyncPayload['accentColor'];
    soundEnabled: CloudSyncPayload['soundEnabled'];
    cycleData: CloudSyncPayload['cycleData'];
    userProfile: CloudSyncPayload['userProfile'];
    calculatorProfile: CloudSyncPayload['calculatorProfile'];
    favoriteFoodIds: CloudSyncPayload['favoriteFoodIds'];
    recentFoods: CloudSyncPayload['recentFoods'];
  }>(payload);

  // Persist config changes
  useEffect(() => {
    saveSyncConfig(syncConfig);
  }, [syncConfig]);

  // Refresh relative "Synced · Xm ago" text every 30s
  useEffect(() => {
    if (!isConnected) return;
    const interval = window.setInterval(() => {
      setClockTick((tick) => tick + 1);
    }, 30000);
    return () => window.clearInterval(interval);
  }, [isConnected]);

  const executePush = useCallback(
    async (overrideConfig?: CloudSyncConfig): Promise<boolean> => {
      const activeConfig = overrideConfig ?? configRef.current;
      if (!isValidAppsScriptUrl(activeConfig.scriptUrl)) {
        setSyncStatus('not-connected');
        return false;
      }

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        hasPendingRef.current = true;
        setSyncStatus('pending');
        setLastError('Offline — changes queued and will sync automatically.');
        return false;
      }

      setSyncStatus('syncing');
      setLastError(null);

      try {
        const { syncedAt } = await pushToCloud(
          activeConfig,
          payloadRef.current
        );
        hasPendingRef.current = false;
        setPendingCloudPull(null);
        setSyncStatus('synced');
        setLastError(null);
        setSyncConfig((prev) => ({ ...prev, lastSyncedAt: syncedAt }));
        return true;
      } catch (err) {
        if (err instanceof SyncNetworkError) {
          hasPendingRef.current = true;
          setSyncStatus('pending');
          setLastError(err.message);
          return false;
        }

        const message =
          err instanceof Error ? err.message : 'Cloud sync failed.';
        setSyncStatus('error');
        setLastError(message);
        playError();
        return false;
      }
    },
    []
  );

  // Debounced auto-sync ONLY when tracked local data changes AND this device has already established a sync baseline
  useEffect(() => {
    const prev = prevPayloadSnapshotRef.current;
    const didPayloadChange =
      prev.mealsByDate !== payload.mealsByDate ||
      prev.waterByDate !== payload.waterByDate ||
      prev.weightByDate !== payload.weightByDate ||
      prev.customFoods !== payload.customFoods ||
      prev.dailyGoal !== payload.dailyGoal ||
      prev.waterGoal !== payload.waterGoal ||
      prev.energyUnit !== payload.energyUnit ||
      prev.accentColor !== payload.accentColor ||
      prev.soundEnabled !== payload.soundEnabled ||
      prev.cycleData !== payload.cycleData ||
      prev.userProfile !== payload.userProfile ||
      prev.calculatorProfile !== payload.calculatorProfile ||
      prev.favoriteFoodIds !== payload.favoriteFoodIds ||
      prev.recentFoods !== payload.recentFoods;

    prevPayloadSnapshotRef.current = payload;

    if (isInitialRenderRef.current) {
      isInitialRenderRef.current = false;
      return;
    }

    if (!didPayloadChange) {
      return;
    }

    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }

    // Never auto-overwrite cloud data on a fresh device before the user completes an initial pull/sync
    if (
      !isConnected ||
      !syncConfig.autoSync ||
      !syncConfig.lastSyncedAt ||
      pendingCloudPullRef.current !== null
    ) {
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      hasPendingRef.current = true;
      setSyncStatus('pending');
      setLastError('Offline — changes queued and will sync automatically.');
      return;
    }

    hasPendingRef.current = true;
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void executePush();
    }, AUTO_SYNC_DEBOUNCE_MS);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [
    payload,
    isConnected,
    syncConfig.autoSync,
    syncConfig.lastSyncedAt,
    executePush,
  ]);

  // Automatic retry when browser returns online (only if this device has a sync baseline)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      if (
        isValidAppsScriptUrl(configRef.current.scriptUrl) &&
        Boolean(configRef.current.lastSyncedAt) &&
        pendingCloudPullRef.current === null &&
        hasPendingRef.current
      ) {
        void executePush();
      }
    };

    const handleOffline = () => {
      if (
        isValidAppsScriptUrl(configRef.current.scriptUrl) &&
        hasPendingRef.current
      ) {
        setSyncStatus('pending');
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [executePush]);

  const applyPulledSnapshot = useCallback(
    (pulled: PulledCloudState) => {
      skipNextAutoSyncRef.current = true;
      hasPendingRef.current = false;
      setPendingCloudPull(null);
      onApplyPulledState(pulled);
      setSyncConfig((prev) => ({
        ...prev,
        lastSyncedAt: pulled.lastSyncedAt ?? new Date().toISOString(),
      }));
      setSyncStatus('synced');
      setLastError(null);
    },
    [onApplyPulledState]
  );

  const updateSyncSettings = useCallback(
    async (
      nextSettings: Pick<CloudSyncConfig, 'scriptUrl' | 'secretKey' | 'autoSync'>,
      triggerImmediateSync = false
    ): Promise<{ ok: boolean; needsPull?: boolean }> => {
      const trimmedUrl = nextSettings.scriptUrl.trim();
      const urlChanged = trimmedUrl !== configRef.current.scriptUrl;
      const isFreshConnection =
        urlChanged || configRef.current.lastSyncedAt === null;

      const updatedConfig: CloudSyncConfig = {
        ...configRef.current,
        scriptUrl: trimmedUrl,
        secretKey: nextSettings.secretKey,
        autoSync: nextSettings.autoSync,
        lastSyncedAt: urlChanged ? null : configRef.current.lastSyncedAt,
      };

      setSyncConfig(updatedConfig);
      configRef.current = updatedConfig;

      if (!isValidAppsScriptUrl(trimmedUrl)) {
        hasPendingRef.current = false;
        setPendingCloudPull(null);
        setSyncStatus('not-connected');
        setLastError(null);
        return { ok: false };
      }

      if (triggerImmediateSync) {
        // Fresh device or newly entered URL: inspect remote sheet FIRST so existing cloud data is never overwritten!
        if (isFreshConnection) {
          setIsPulling(true);
          setSyncStatus('syncing');
          setLastError(null);
          try {
            const pulled = await pullFromCloud(updatedConfig);
            if (hasCloudData(pulled)) {
              setPendingCloudPull({
                cloudLastSyncedAt: pulled.lastSyncedAt,
                pulled,
              });
              setSyncStatus('pending');
              setLastError(null);
              return { ok: true, needsPull: true };
            }
          } catch (err) {
            const message =
              err instanceof Error
                ? err.message
                : 'Unable to check Google Sheet before syncing.';
            const nextStatus = err instanceof SyncNetworkError ? 'pending' : 'error';
            setSyncStatus(nextStatus);
            setLastError(message);
            if (nextStatus === 'error') {
              playError();
            }
            return { ok: false };
          } finally {
            setIsPulling(false);
          }
        }

        const pushed = await executePush(updatedConfig);
        return { ok: pushed };
      }

      setSyncStatus((prev) =>
        prev === 'not-connected'
          ? updatedConfig.lastSyncedAt
            ? 'synced'
            : 'pending'
          : prev
      );
      setLastError(null);
      return { ok: true };
    },
    [executePush]
  );

  const acceptPendingCloudPull = useCallback(() => {
    const pending = pendingCloudPullRef.current;
    if (!pending) return;
    applyPulledSnapshot(pending.pulled);
  }, [applyPulledSnapshot]);

  const overwriteCloudWithLocal = useCallback(async (): Promise<boolean> => {
    setPendingCloudPull(null);
    return executePush();
  }, [executePush]);

  const toggleAutoSync = useCallback((enabled: boolean) => {
    setSyncConfig((prev) => ({ ...prev, autoSync: enabled }));
  }, []);

  const disconnectSync = useCallback(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    hasPendingRef.current = false;
    setPendingCloudPull(null);
    setSyncConfig(DEFAULT_SYNC_CONFIG);
    setSyncStatus('not-connected');
    setLastError(null);
  }, []);

  const pullNow = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    const activeConfig = configRef.current;
    if (!isValidAppsScriptUrl(activeConfig.scriptUrl)) {
      return { ok: false, error: 'Connect a Google Apps Script URL first.' };
    }

    setIsPulling(true);
    setSyncStatus('syncing');
    setLastError(null);

    try {
      const pulled = await pullFromCloud(activeConfig);
      applyPulledSnapshot(pulled);
      return { ok: true };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to pull from Google Sheet.';
      if (err instanceof SyncNetworkError) {
        setSyncStatus('pending');
      } else {
        setSyncStatus('error');
      }
      setLastError(message);
      return { ok: false, error: message };
    } finally {
      setIsPulling(false);
    }
  }, [applyPulledSnapshot]);

  return {
    syncConfig,
    isConnected,
    syncStatus,
    lastError,
    isPulling,
    pendingCloudPull,
    updateSyncSettings,
    acceptPendingCloudPull,
    overwriteCloudWithLocal,
    toggleAutoSync,
    disconnectSync,
    syncNow: () => executePush(),
    pullNow,
  };
}
