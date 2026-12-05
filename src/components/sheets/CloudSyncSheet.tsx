import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudDownload,
  CloudUpload,
  Eye,
  EyeOff,
  Link2Off,
  RefreshCw,
} from 'lucide-react';
import type { PendingCloudPullInfo } from '../../hooks/useGoogleSheetsSync';
import {
  formatRelativeSyncTime,
  isValidAppsScriptUrl,
  type CloudSyncConfig,
  type CloudSyncStatus,
} from '../../services/googleSheetsSync';
import { MotionSheet } from '../ui/MotionSheet';

interface CloudSyncSheetProps {
  isOpen: boolean;
  syncConfig: CloudSyncConfig;
  syncStatus: CloudSyncStatus;
  lastError: string | null;
  isPulling: boolean;
  pendingCloudPull: PendingCloudPullInfo | null;
  onSaveSettings: (
    next: Pick<CloudSyncConfig, 'scriptUrl' | 'secretKey' | 'autoSync'>,
    triggerSync: boolean
  ) => Promise<{ ok: boolean; needsPull?: boolean }>;
  onAcceptPendingPull: () => void;
  onOverwriteCloud: () => Promise<boolean>;
  onSyncNow: () => Promise<boolean>;
  onPullNow: () => Promise<{ ok: boolean; error?: string }>;
  onDisconnect: () => void;
  onOpenSetupGuide: () => void;
  onClose: () => void;
}

export function CloudSyncSheet({
  isOpen,
  syncConfig,
  syncStatus,
  lastError,
  isPulling,
  pendingCloudPull,
  onSaveSettings,
  onAcceptPendingPull,
  onOverwriteCloud,
  onSyncNow,
  onPullNow,
  onDisconnect,
  onOpenSetupGuide,
  onClose,
}: CloudSyncSheetProps) {
  const [urlInput, setUrlInput] = useState(syncConfig.scriptUrl);
  const [passcodeInput, setPasscodeInput] = useState(syncConfig.secretKey);
  const [autoSyncInput, setAutoSyncInput] = useState(syncConfig.autoSync);
  const [showPasscode, setShowPasscode] = useState(false);
  const [confirmingPull, setConfirmingPull] = useState(false);
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setUrlInput(syncConfig.scriptUrl);
      setPasscodeInput(syncConfig.secretKey);
      setAutoSyncInput(syncConfig.autoSync);
      setShowPasscode(false);
      setConfirmingPull(false);
      setConfirmingDisconnect(false);
      setFeedback(null);
    }
  }, [isOpen, syncConfig.scriptUrl, syncConfig.secretKey, syncConfig.autoSync]);

  const trimmedUrl = urlInput.trim();
  const urlValid = isValidAppsScriptUrl(trimmedUrl);
  const isAlreadyConnected = isValidAppsScriptUrl(syncConfig.scriptUrl);
  const hasUnsavedChanges =
    trimmedUrl !== syncConfig.scriptUrl ||
    passcodeInput !== syncConfig.secretKey ||
    autoSyncInput !== syncConfig.autoSync;
  const isBusy = syncStatus === 'syncing' || isPulling;

  let statusDot = 'bg-[#8E8E93] dark:bg-[#98989D]';
  let statusText = 'Not Connected';
  let statusTextClass = 'text-[#8E8E93] dark:text-[#98989D]';

  if (syncStatus === 'syncing') {
    statusDot = 'bg-[#007AFF] dark:bg-[#0A84FF] animate-pulse';
    statusText = isPulling ? 'Pulling from Sheet...' : 'Syncing...';
    statusTextClass = 'text-[#007AFF] dark:text-[#0A84FF]';
  } else if (syncStatus === 'synced') {
    statusDot = 'bg-[#34C759] dark:bg-[#30D158]';
    statusText = `Synced · ${formatRelativeSyncTime(syncConfig.lastSyncedAt)}`;
    statusTextClass = 'text-[#248A3D] dark:text-[#30D158]';
  } else if (syncStatus === 'pending') {
    statusDot = 'bg-[#FF9500] dark:bg-[#FF9F0A]';
    statusText = pendingCloudPull
      ? 'Action Required · Pull or Overwrite'
      : !syncConfig.lastSyncedAt
        ? 'Connected · Ready to Pull or Sync'
        : 'Pending Sync (Offline)';
    statusTextClass = 'text-[#B25000] dark:text-[#FF9F0A]';
  } else if (syncStatus === 'error') {
    statusDot = 'bg-[#FF3B30] dark:bg-[#FF453A]';
    statusText = 'Sync Error';
    statusTextClass = 'text-[#FF3B30] dark:text-[#FF453A]';
  }

  const handleSaveAndConnect = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!urlValid || isBusy) return;
    setFeedback(null);
    const result = await onSaveSettings(
      {
        scriptUrl: trimmedUrl,
        secretKey: passcodeInput,
        autoSync: autoSyncInput,
      },
      true
    );
    if (result.needsPull) {
      setFeedback(null);
      return;
    }
    if (result.ok) {
      setFeedback('Connected & synced to Google Sheet.');
    }
  };

  const handleSyncNowClick = async () => {
    if (isBusy) return;
    setFeedback(null);
    if (hasUnsavedChanges && urlValid) {
      const result = await onSaveSettings(
        {
          scriptUrl: trimmedUrl,
          secretKey: passcodeInput,
          autoSync: autoSyncInput,
        },
        true
      );
      if (result.needsPull) return;
      if (result.ok) setFeedback('Saved settings & pushed latest data.');
      return;
    }
    const ok = await onSyncNow();
    if (ok) {
      setFeedback('Pushed latest data to Google Sheet.');
    }
  };

  const handleConfirmPull = async () => {
    if (isBusy) return;
    setConfirmingPull(false);
    setFeedback(null);

    if (hasUnsavedChanges && urlValid) {
      await onSaveSettings(
        {
          scriptUrl: trimmedUrl,
          secretKey: passcodeInput,
          autoSync: autoSyncInput,
        },
        false
      );
    }

    const res = await onPullNow();
    if (res.ok) {
      setFeedback('Pulled latest meals & settings from Google Sheet.');
    }
  };

  const handleDisconnect = () => {
    onDisconnect();
    setUrlInput('');
    setPasscodeInput('');
    setAutoSyncInput(true);
    setConfirmingDisconnect(false);
    setFeedback('Disconnected from Google Sheets.');
  };

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="cloud-sync-sheet-title"
      dismissLabel="Dismiss Cloud Sync settings"
      maxHeightClass="max-h-[90dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Header */}
          <div className="shrink-0 bg-[#F2F2F7]/90 dark:bg-[#1C1C1E]/90 border-b border-black/[0.05] dark:border-white/10">
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
            </div>

          <div className="flex items-center justify-between gap-2 px-4 py-1.5 pb-2.5">
            <div className="min-w-14" aria-hidden="true" />
            <h2
              id="cloud-sync-sheet-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white whitespace-nowrap"
            >
              Google Sheets Sync
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-14 flex items-center justify-end text-[16px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
            >
              Done
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <form
          onSubmit={handleSaveAndConnect}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe space-y-4"
        >
          {/* Connection Status Banner */}
          <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                <Cloud className="h-5 w-5" strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                  Sync Status
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${statusDot}`}
                  />
                  <span
                    className={`text-[13px] font-medium truncate ${statusTextClass}`}
                  >
                    {statusText}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenSetupGuide}
              className="shrink-0 inline-flex items-center gap-1 min-h-9 px-3 rounded-full bg-[#007AFF]/10 dark:bg-[#0A84FF]/20 text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:scale-[0.96] transition"
            >
              <BookOpen className="h-3.5 w-3.5" strokeWidth={2} />
              Setup Guide
            </button>
          </div>

          {/* Existing Cloud Data Protection Banner (Prevents Fresh-Device Overwrite) */}
          {pendingCloudPull && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FF9500]/12 dark:bg-[#FF9F0A]/16 border border-[#FF9500]/30 dark:border-[#FF9F0A]/35 p-4 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <CloudDownload
                  className="h-5 w-5 shrink-0 text-[#B25000] dark:text-[#FF9F0A] mt-0.5"
                  strokeWidth={2}
                />
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                    Existing Cloud Data Found
                  </p>
                  <p className="text-[12px] text-[#636366] dark:text-[#EBEBF5]/80 mt-1 leading-snug">
                    This Google Sheet already has saved data
                    {pendingCloudPull.cloudLastSyncedAt
                      ? ` (last synced ${formatRelativeSyncTime(pendingCloudPull.cloudLastSyncedAt)})`
                      : ''}
                    . Pull it to this device first so your cloud history
                    isn&apos;t overwritten. Auto-sync is paused until you
                    choose.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    onAcceptPendingPull();
                    setFeedback('Pulled latest meals & settings from Google Sheet.');
                  }}
                  className="min-h-10 rounded-[10px] bg-[#007AFF] dark:bg-[#0A84FF] text-[13px] font-semibold text-white active:scale-[0.97] disabled:opacity-40 transition"
                >
                  Pull Cloud Data
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={async () => {
                    const ok = await onOverwriteCloud();
                    if (ok) {
                      setFeedback('Overwrote Google Sheet with local data.');
                    }
                  }}
                  className="min-h-10 rounded-[10px] bg-black/[0.06] dark:bg-white/10 text-[13px] font-semibold text-[#FF3B30] dark:text-[#FF453A] active:scale-[0.97] disabled:opacity-40 transition"
                >
                  Overwrite Cloud
                </button>
              </div>
            </div>
          )}

          {/* Error or Success Notice */}
          {lastError && (
            <div
              role="alert"
              className="rounded-2xl bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 border border-[#FF3B30]/20 dark:border-[#FF453A]/30 px-3.5 py-3 flex items-start gap-2.5"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 text-[#FF3B30] dark:text-[#FF453A] mt-0.5"
                strokeWidth={2}
              />
              <p className="text-[12px] font-medium text-[#D70015] dark:text-[#FF453A] leading-snug">
                {lastError}
              </p>
            </div>
          )}

          {feedback && !lastError && (
            <div
              role="status"
              className="rounded-2xl bg-[#34C759]/12 dark:bg-[#30D158]/18 border border-[#34C759]/20 dark:border-[#30D158]/30 px-3.5 py-3 flex items-center gap-2"
            >
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#34C759] dark:text-[#30D158]"
                strokeWidth={2.2}
              />
              <p className="text-[12px] font-medium text-[#248A3D] dark:text-[#30D158]">
                {feedback}
              </p>
            </div>
          )}

          {/* Connection Configuration — iOS Inset Grouped Card */}
          <section aria-label="Connection settings" className="space-y-1.5">
            <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
              Apps Script Bridge
            </h3>

            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
              {/* Web App URL */}
              <label className="block px-4 py-3 cursor-text">
                <span className="block text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                  Apps Script Web App URL
                </span>
                <input
                  type="url"
                  value={urlInput}
                  onChange={(event) => {
                    setUrlInput(event.target.value);
                    setFeedback(null);
                  }}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  aria-label="Apps Script Web App URL"
                  className="mt-1.5 w-full min-h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3 text-[13px] text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40 transition"
                />
              </label>

              {/* Optional Sync Passcode */}
              <div className="px-4">
                <div className="py-3 border-t border-gray-100 dark:border-[#38383A]">
                  <span className="block text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                    Sync Passcode (Optional)
                  </span>
                  <div className="mt-1.5 relative flex items-center">
                    <input
                      type={showPasscode ? 'text' : 'password'}
                      value={passcodeInput}
                      onChange={(event) => setPasscodeInput(event.target.value)}
                      placeholder="Leave empty if not set in Code.gs"
                      aria-label="Sync Passcode (Optional)"
                      className="w-full min-h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] pl-3 pr-10 text-[13px] text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode((prev) => !prev)}
                      aria-label={
                        showPasscode ? 'Hide passcode' : 'Show passcode'
                      }
                      className="absolute right-0.5 flex h-9 w-9 items-center justify-center rounded-lg text-[#8E8E93] dark:text-[#98989D] active:opacity-60 transition"
                    >
                      {showPasscode ? (
                        <EyeOff className="h-4 w-4" strokeWidth={2} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Auto-Sync Toggle */}
              <div className="px-4">
                <div className="flex items-center justify-between gap-3 py-3 border-t border-gray-100 dark:border-[#38383A]">
                  <div className="min-w-0">
                    <p className="text-[15px] font-normal text-[#1C1C1E] dark:text-white leading-tight">
                      Auto-Sync
                    </p>
                    <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                      Sync changes automatically after ~2s
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={autoSyncInput}
                    aria-label="Toggle Auto-Sync"
                    onClick={() => setAutoSyncInput((prev) => !prev)}
                    className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus:outline-none ${
                      autoSyncInput
                        ? 'bg-[#34C759] dark:bg-[#30D158]'
                        : 'bg-[#E9E9EA] dark:bg-[#39393D]'
                    }`}
                  >
                    <span
                      className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)] transition-transform duration-200 ${
                        autoSyncInput ? 'translate-x-[20px]' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Primary Actions */}
          <div className="space-y-2.5 pb-4">
            {(!isAlreadyConnected || hasUnsavedChanges) && (
              <button
                type="submit"
                disabled={!urlValid || isBusy}
                className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[16px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-35 disabled:pointer-events-none transition"
              >
                {isBusy ? (
                  <RefreshCw className="h-4 w-4 animate-spin" strokeWidth={2.2} />
                ) : (
                  <CloudUpload className="h-[18px] w-[18px]" strokeWidth={2} />
                )}
                <span>
                  {isAlreadyConnected ? 'Save & Sync Now' : 'Connect & Sync Now'}
                </span>
              </button>
            )}

            {(isAlreadyConnected || urlValid) && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!urlValid || isBusy}
                  onClick={handleSyncNowClick}
                  className="min-h-11 rounded-[12px] bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/10 text-[#007AFF] dark:text-[#0A84FF] text-[14px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-40 transition"
                >
                  <CloudUpload className="h-4 w-4" strokeWidth={2} />
                  <span>Sync Now</span>
                </button>

                <button
                  type="button"
                  disabled={!urlValid || isBusy}
                  onClick={() => setConfirmingPull(true)}
                  className="min-h-11 rounded-[12px] bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/10 text-[#1C1C1E] dark:text-white text-[14px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-40 transition"
                >
                  <CloudDownload className="h-4 w-4" strokeWidth={2} />
                  <span>Pull from Sheet</span>
                </button>
              </div>
            )}

            {/* Pull Confirmation Card */}
            {confirmingPull && (
              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-[#007AFF]/25 dark:border-[#0A84FF]/35 p-3.5 space-y-2.5">
                <p className="text-[13px] font-medium text-[#1C1C1E] dark:text-white leading-snug">
                  Pull latest meals, custom foods, goals, and favorites from
                  your Google Sheet? This replaces your current local copy.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingPull(false)}
                    className="min-h-10 rounded-[10px] bg-black/[0.06] dark:bg-white/10 text-[13px] font-semibold text-[#1C1C1E] dark:text-white active:scale-[0.97] transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmPull}
                    className="min-h-10 rounded-[10px] bg-[#007AFF] dark:bg-[#0A84FF] text-[13px] font-semibold text-white active:scale-[0.97] transition"
                  >
                    Pull Data
                  </button>
                </div>
              </div>
            )}

            {/* Disconnect Action */}
            {isAlreadyConnected && (
              <div className="pt-1">
                {confirmingDisconnect ? (
                  <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-[#FF3B30]/25 dark:border-[#FF453A]/35 p-3 flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#1C1C1E] dark:text-white">
                      Disconnect Google Sheet?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmingDisconnect(false)}
                        className="min-h-9 px-3 rounded-[9px] bg-black/[0.06] dark:bg-white/10 text-[12px] font-semibold text-[#1C1C1E] dark:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleDisconnect}
                        className="min-h-9 px-3 rounded-[9px] bg-[#FF3B30] dark:bg-[#FF453A] text-[12px] font-semibold text-white"
                      >
                        Disconnect
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDisconnect(true)}
                    className="w-full min-h-11 rounded-[12px] text-[14px] font-semibold text-[#FF3B30] dark:text-[#FF453A] hover:bg-[#FF3B30]/[0.06] dark:hover:bg-[#FF453A]/10 flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                  >
                    <Link2Off className="h-4 w-4" strokeWidth={2} />
                    <span>Disconnect Google Sheet</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </form>
        </>
      )}
    </MotionSheet>
  );
}
