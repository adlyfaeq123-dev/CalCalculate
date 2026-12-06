import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  Calculator,
  CalendarHeart,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  Flame,
  Heart,
  Moon,
  Pencil,
  RefreshCw,
  RotateCcw,
  Scale,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { PwaUpdateController } from '../../hooks/usePwaUpdate';
import type { ThemePreference } from '../../hooks/useTheme';
import {
  formatRelativeSyncTime,
  type CloudSyncConfig,
  type CloudSyncStatus,
} from '../../services/googleSheetsSync';
import type { CalculatorProfile, UserProfile } from '../../types/nutrition';
import {
  APP_ACCENT_PRESETS,
  getAccentPreset,
  type AppAccentColor,
} from '../../utils/accentTheme';
import { WEIGHT_GOAL_LABELS } from '../../utils/aiInsightsEngine';
import { formatEnergy, type EnergyUnit } from '../../utils/energyUtils';
import { hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import { calculateBmi } from '../../utils/profileUtils';
import { UserAvatar } from '../ui/UserAvatar';

export interface FoodDatabaseStats {
  total: number;
  myfcd: number;
  sgHpb: number;
  usda: number;
  custom: number;
  imported: number;
}

interface ProfileTabProps {
  userProfile: UserProfile;
  calculatorProfile: CalculatorProfile;
  dailyGoal: number;
  energyUnit: EnergyUnit;
  databaseStats: FoodDatabaseStats;
  theme: ThemePreference;
  accentColor: AppAccentColor;
  soundEnabled: boolean;
  cycleEnabled: boolean;
  syncConfig: CloudSyncConfig;
  syncStatus: CloudSyncStatus;
  isCloudConnected: boolean;
  isPulling: boolean;
  onOpenEditProfile: () => void;
  onChangeTheme: (theme: ThemePreference) => void;
  onChangeAccentColor: (accent: AppAccentColor) => void;
  onChangeEnergyUnit: (unit: EnergyUnit) => void;
  onToggleSoundEnabled: (enabled: boolean) => void;
  onToggleCycleEnabled: (enabled: boolean) => void;
  onEditGoalManual: () => void;
  onOpenCalculator: () => void;
  onOpenImportFoods: () => void;
  onClearImportedFoods: () => void;
  onOpenCloudSync: () => void;
  onOpenSyncSetupGuide: () => void;
  onToggleAutoSync: (enabled: boolean) => void;
  onSyncNow: () => void;
  onPullNow: () => void;
  onOpenAppleHealth: () => void;
  onOpenHealthConnect: () => void;
  isStandalone: boolean;
  canPromptNativeInstall: boolean;
  isIos: boolean;
  onInstallApp: () => void;
  hasGeminiKey: boolean;
  onOpenAiCoach: () => void;
  pwaUpdate: PwaUpdateController;
}

const THEME_OPTIONS: { id: ThemePreference; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

const ENERGY_UNIT_OPTIONS: { id: EnergyUnit; label: string }[] = [
  { id: 'kcal', label: 'kcal' },
  { id: 'kJ', label: 'kJ' },
];

export function ProfileTab({
  userProfile,
  calculatorProfile,
  dailyGoal,
  energyUnit,
  databaseStats,
  theme,
  accentColor,
  soundEnabled,
  cycleEnabled,
  syncConfig,
  syncStatus,
  isCloudConnected,
  isPulling,
  onOpenEditProfile,
  onChangeTheme,
  onChangeAccentColor,
  onChangeEnergyUnit,
  onToggleSoundEnabled,
  onToggleCycleEnabled,
  onEditGoalManual,
  onOpenCalculator,
  onOpenImportFoods,
  onClearImportedFoods,
  onOpenCloudSync,
  onOpenSyncSetupGuide,
  onToggleAutoSync,
  onSyncNow,
  onPullNow,
  onOpenAppleHealth,
  onOpenHealthConnect,
  isStandalone,
  canPromptNativeInstall,
  isIos,
  onInstallApp,
  hasGeminiKey,
  onOpenAiCoach,
  pwaUpdate,
}: ProfileTabProps) {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [confirmingPull, setConfirmingPull] = useState(false);

  const isBusy = syncStatus === 'syncing' || isPulling;

  let syncDotClass = 'bg-[#8E8E93] dark:bg-[#98989D]';
  let syncLabel = 'Not Connected';
  let syncLabelClass = 'text-[#8E8E93] dark:text-[#98989D]';

  if (syncStatus === 'syncing') {
    syncDotClass = 'bg-[#007AFF] dark:bg-[#0A84FF] animate-pulse';
    syncLabel = isPulling ? 'Pulling...' : 'Syncing...';
    syncLabelClass = 'text-[#007AFF] dark:text-[#0A84FF]';
  } else if (syncStatus === 'synced') {
    syncDotClass = 'bg-[#34C759] dark:bg-[#30D158]';
    syncLabel = `Synced · ${formatRelativeSyncTime(syncConfig.lastSyncedAt)}`;
    syncLabelClass = 'text-[#248A3D] dark:text-[#30D158]';
  } else if (syncStatus === 'pending') {
    syncDotClass = 'bg-[#FF9500] dark:bg-[#FF9F0A]';
    syncLabel = !syncConfig.lastSyncedAt
      ? 'Connected · Pull or Sync'
      : 'Pending Sync (Offline)';
    syncLabelClass = 'text-[#B25000] dark:text-[#FF9F0A]';
  } else if (syncStatus === 'error') {
    syncDotClass = 'bg-[#FF3B30] dark:bg-[#FF453A]';
    syncLabel = 'Sync Error';
    syncLabelClass = 'text-[#FF3B30] dark:text-[#FF453A]';
  }

  const handleConfirmClear = () => {
    onClearImportedFoods();
    setConfirmingClear(false);
  };

  const weightStr =
    typeof calculatorProfile.weight === 'string'
      ? calculatorProfile.weight.trim()
      : '';
  const heightStr =
    typeof calculatorProfile.height === 'string'
      ? calculatorProfile.height.trim()
      : '';
  const bmi = calculateBmi(weightStr, heightStr);
  const weightDisplay = weightStr ? `${weightStr} kg` : '—';
  const heightDisplay = heightStr ? `${heightStr} cm` : '—';
  const goalLabel = WEIGHT_GOAL_LABELS[calculatorProfile.weightGoal ?? 'maintain'];

  return (
    <div className="space-y-5">
      {/* Apple-Style Frosted Matte-Glass Profile Hero Card */}
      <section
        aria-label="User profile"
        className="glass-card rounded-[22px] p-4 overflow-hidden transition-colors duration-200"
      >
        <div aria-hidden="true" className="glass-sheen" />

        <div className="relative z-10 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                playTap();
                onOpenEditProfile();
              }}
              className="flex items-center gap-3.5 min-w-0 flex-1 text-left active:opacity-80 transition"
            >
              <UserAvatar profile={userProfile} size="lg" />
              <div className="min-w-0">
                <h2 className="font-display text-[20px] font-bold tracking-[-0.025em] text-[#1C1C1E] dark:text-white leading-tight truncate">
                  {userProfile.displayName}
                </h2>
                {userProfile.tagline ? (
                  <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                    {userProfile.tagline}
                  </p>
                ) : (
                  <p className="text-[12.5px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                    {isCloudConnected
                      ? 'Local-first · Google Sheets Sync'
                      : 'Stored locally on this device'}
                  </p>
                )}
              </div>
            </button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              onClick={() => {
                hapticTap();
                playTap();
                onOpenEditProfile();
              }}
              aria-label="Edit Profile"
              className="shrink-0 inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/18 dark:hover:bg-[#0A84FF]/28 transition-colors whitespace-nowrap"
            >
              <Pencil className="h-3 w-3 shrink-0" strokeWidth={2.2} />
              <span>Edit Profile</span>
            </motion.button>
          </div>

          {/* Goal & Energy Pill — Full-width row so kJ goals never clip at 360px */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 border border-[#007AFF]/15 dark:border-[#0A84FF]/25 px-2.5 py-1 text-[11.5px] font-semibold text-[#007AFF] dark:text-[#0A84FF] tabular-nums">
              {goalLabel} · {formatEnergy(dailyGoal, energyUnit)}
            </span>
          </div>

          {/* 3-Column Quick Stats Strip: Weight, Height, BMI */}
          <div className="grid grid-cols-3 divide-x divide-black/[0.06] dark:divide-white/[0.08] rounded-[14px] bg-black/[0.035] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.06] py-2.5 text-center">
            <div className="px-2">
              <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                Weight
              </p>
              <p className="text-[15px] font-bold text-[#1C1C1E] dark:text-white tabular-nums mt-0.5 leading-tight">
                {weightDisplay}
              </p>
            </div>

            <div className="px-2">
              <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                Height
              </p>
              <p className="text-[15px] font-bold text-[#1C1C1E] dark:text-white tabular-nums mt-0.5 leading-tight">
                {heightDisplay}
              </p>
            </div>

            <div className="px-2">
              <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                BMI
              </p>
              {bmi ? (
                <div className="mt-0.5 leading-tight">
                  <span className="text-[15px] font-bold text-[#1C1C1E] dark:text-white tabular-nums">
                    {bmi.formatted}
                  </span>
                  <span
                    className={`block text-[10px] font-semibold mt-0.5 ${bmi.toneClass}`}
                  >
                    {bmi.label}
                  </span>
                </div>
              ) : (
                <p className="text-[15px] font-bold text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-tight">
                  —
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* iOS Inset Grouped: Install App (hidden automatically in standalone mode) */}
      {!isStandalone && (
        <section aria-label="Install App" className="space-y-2">
          <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
            App
          </h3>
          <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
            <button
              type="button"
              onClick={onInstallApp}
              className="w-full min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] active:bg-black/[0.04] dark:active:bg-white/[0.08] transition"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                  <Download className="h-[18px] w-[18px]" strokeWidth={2} />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                    Install App
                  </p>
                  <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5">
                    {canPromptNativeInstall
                      ? 'Add to home screen for offline use'
                      : isIos
                        ? 'Add to Home Screen via Safari'
                        : 'Full-screen offline home screen app'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[13px] font-medium text-[#007AFF] dark:text-[#0A84FF]">
                  Install
                </span>
                <ChevronRight
                  className="h-4 w-4 text-[#C7C7CC] dark:text-[#48484A]"
                  strokeWidth={2.1}
                />
              </div>
            </button>
          </div>
        </section>
      )}

      {/* iOS Inset Grouped: Appearance */}
      <section aria-label="Appearance" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Appearance
        </h3>
        <div className="glass-card rounded-2xl p-4 space-y-3 transition-colors duration-200">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/20 text-[#5856D6] dark:text-[#5E5CE6]">
                {theme === 'light' ? (
                  <Sun className="h-[18px] w-[18px]" strokeWidth={1.9} />
                ) : (
                  <Moon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                )}
              </div>
              <span className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white">
                Theme
              </span>
            </div>
            <span className="text-[13px] font-medium text-[#8E8E93] dark:text-[#98989D] capitalize">
              {theme}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Theme preference"
            className="grid grid-cols-3 gap-0.5 rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5"
          >
            {THEME_OPTIONS.map((option) => {
              const isSelected = theme === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => {
                    hapticTap();
                    playTap();
                    onChangeTheme(option.id);
                  }}
                  className={`min-h-9 rounded-[8px] px-2 text-[13px] font-semibold tracking-[-0.01em] transition active:scale-[0.98] ${
                    isSelected
                      ? 'bg-white dark:bg-[#636366] text-[#1C1C1E] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                      : 'text-[#1C1C1E]/70 dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {/* Selectable App Accent Color Swatches */}
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-[#1C1C1E] dark:text-white leading-tight truncate">
                Accent Color
              </p>
              <p className="text-[11.5px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                {getAccentPreset(accentColor).label}
              </p>
            </div>

            <div
              role="radiogroup"
              aria-label="App accent color"
              className="flex items-center gap-1.5 sm:gap-2 shrink-0"
            >
              {APP_ACCENT_PRESETS.map((preset) => {
                const isSelected = accentColor === preset.id;
                return (
                  <motion.button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    aria-label={preset.label}
                    whileTap={{ scale: 0.88 }}
                    onClick={() => {
                      hapticTap();
                      playTap();
                      onChangeAccentColor(preset.id);
                    }}
                    className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full ${preset.swatchClass} shadow-sm transition ${
                      isSelected
                        ? 'ring-2 ring-offset-2 ring-[#1C1C1E]/50 dark:ring-white/80 dark:ring-offset-[#1C1C1E] scale-105'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    {isSelected && (
                      <Check
                        className="h-4 w-4 text-white"
                        strokeWidth={2.8}
                      />
                    )}
                  </motion.button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* iOS Inset Grouped: Goals */}
      <section aria-label="Goals" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Goals
        </h3>
        <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
          <button
            type="button"
            onClick={onEditGoalManual}
            className="w-full min-h-[56px] flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] active:bg-black/[0.04] dark:active:bg-white/[0.08] transition"
          >
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#34C759]/12 dark:bg-[#30D158]/18 text-[#34C759] dark:text-[#30D158]">
                <Flame className="h-[18px] w-[18px]" strokeWidth={1.9} />
              </div>
              <span className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate">
                Daily Calorie Goal
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[14px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums whitespace-nowrap">
                {formatEnergy(dailyGoal, energyUnit)}
              </span>
              <ChevronRight
                className="h-4 w-4 text-[#C7C7CC] dark:text-[#48484A]"
                strokeWidth={2.1}
              />
            </div>
          </button>

          <div className="px-4">
            <button
              type="button"
              onClick={onOpenCalculator}
              className="w-full min-h-[56px] flex items-center justify-between gap-3 py-3 text-left border-t border-gray-100 dark:border-[#38383A] hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] active:bg-black/[0.04] dark:active:bg-white/[0.08] transition"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/18 text-[#FF9500] dark:text-[#FF9F0A]">
                  <Calculator className="h-[18px] w-[18px]" strokeWidth={1.85} />
                </div>
                <span className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate">
                  BMR &amp; TDEE Calculator
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[14px] text-[#007AFF] dark:text-[#0A84FF] font-medium whitespace-nowrap">
                  Calculate
                </span>
                <ChevronRight
                  className="h-4 w-4 text-[#C7C7CC] dark:text-[#48484A]"
                  strokeWidth={2.1}
                />
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* iOS Inset Grouped: Cloud Sync (Google Sheets) */}
      <section aria-label="Cloud Sync" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Cloud Sync
        </h3>
        <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
          {/* Status + Settings Row */}
          <button
            type="button"
            onClick={onOpenCloudSync}
            className="w-full min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] active:bg-black/[0.04] dark:active:bg-white/[0.08] transition"
          >
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                <Cloud className="h-[18px] w-[18px]" strokeWidth={1.9} />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                  Google Sheets Sync
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${syncDotClass}`}
                  />
                  <span
                    className={`text-[12px] font-medium truncate ${syncLabelClass}`}
                  >
                    {syncLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[13px] font-medium text-[#007AFF] dark:text-[#0A84FF]">
                {isCloudConnected ? 'Settings' : 'Connect'}
              </span>
              <ChevronRight
                className="h-4 w-4 text-[#C7C7CC] dark:text-[#48484A]"
                strokeWidth={2.1}
              />
            </div>
          </button>

          {/* Auto-Sync Switch + Quick Actions when Connected */}
          {isCloudConnected && (
            <>
              <div className="px-4">
                <div className="flex items-center justify-between gap-3 py-3 border-t border-gray-100 dark:border-[#38383A]">
                  <span className="text-[15px] text-[#1C1C1E] dark:text-white">
                    Auto-Sync
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={syncConfig.autoSync}
                    aria-label="Toggle Auto-Sync"
                    onClick={() => onToggleAutoSync(!syncConfig.autoSync)}
                    className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus:outline-none ${
                      syncConfig.autoSync
                        ? 'bg-[#34C759] dark:bg-[#30D158]'
                        : 'bg-[#E9E9EA] dark:bg-[#39393D]'
                    }`}
                  >
                    <span
                      className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)] transition-transform duration-200 ${
                        syncConfig.autoSync ? 'translate-x-[20px]' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              <div className="px-4">
                <div className="py-3 border-t border-gray-100 dark:border-[#38383A] space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={onSyncNow}
                      className="min-h-10 rounded-[11px] bg-[#007AFF]/10 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] disabled:opacity-40 transition"
                    >
                      <CloudUpload className="h-4 w-4" strokeWidth={2} />
                      <span>Sync Now</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmingPull((prev) => !prev)}
                      className="min-h-10 rounded-[11px] bg-[#F2F2F7] dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-white text-[13px] font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] disabled:opacity-40 transition"
                    >
                      <CloudDownload className="h-4 w-4" strokeWidth={2} />
                      <span>Pull from Sheet</span>
                    </button>
                  </div>

                  {confirmingPull && (
                    <div className="rounded-[12px] bg-[#F2F2F7] dark:bg-[#2C2C2E] p-3 flex items-center justify-between gap-2">
                      <span className="text-[12px] font-medium text-[#1C1C1E] dark:text-white leading-snug">
                        Replace local data with Sheet?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmingPull(false)}
                          className="min-h-8 px-2.5 rounded-[8px] bg-black/[0.06] dark:bg-white/10 text-[12px] font-semibold text-[#1C1C1E] dark:text-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmingPull(false);
                            onPullNow();
                          }}
                          className="min-h-8 px-2.5 rounded-[8px] bg-[#007AFF] dark:bg-[#0A84FF] text-[12px] font-semibold text-white"
                        >
                          Pull
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Setup Guide Row */}
          <div className="px-4">
            <button
              type="button"
              onClick={onOpenSyncSetupGuide}
              className="w-full min-h-[54px] flex items-center justify-between gap-3 py-3 text-left border-t border-gray-100 dark:border-[#38383A] hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#34C759]/12 dark:bg-[#30D158]/18 text-[#34C759] dark:text-[#30D158]">
                  <BookOpen className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </div>
                <span className="text-[15px] font-normal tracking-[-0.01em] text-[#007AFF] dark:text-[#0A84FF] truncate">
                  Setup Guide &amp; Apps Script
                </span>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[#C7C7CC] dark:text-[#48484A]"
                strokeWidth={2.1}
              />
            </button>
          </div>
        </div>
      </section>

      {/* iOS Inset Grouped: Health Apps */}
      <section aria-label="Health Apps" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Health Apps
        </h3>
        <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
          {/* Apple Health Row */}
          <button
            type="button"
            onClick={onOpenAppleHealth}
            className="w-full min-h-[60px] flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] active:bg-black/[0.04] dark:active:bg-white/[0.08] transition"
          >
            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#FF2D55]/12 dark:bg-[#FF375F]/20 text-[#FF2D55] dark:text-[#FF375F]">
                <Heart className="h-[17px] w-[17px] fill-current" strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                  Apple Health (via iOS Shortcut)
                </p>
                <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5">
                  Send daily kcal &amp; macros in one tap
                </p>
              </div>
            </div>
            <ChevronRight
              className="h-4 w-4 shrink-0 text-[#C7C7CC] dark:text-[#48484A]"
              strokeWidth={2.1}
            />
          </button>

          {/* Google Health Connect & Samsung Health Row */}
          <div className="px-4">
            <button
              type="button"
              onClick={onOpenHealthConnect}
              className="w-full min-h-[60px] flex items-center justify-between gap-3 py-3 text-left border-t border-gray-100 dark:border-[#38383A] hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] active:bg-black/[0.04] dark:active:bg-white/[0.08] transition"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#34C759]/12 dark:bg-[#30D158]/20 text-[#34C759] dark:text-[#30D158]">
                  <Activity className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                    Google Health Connect &amp; Samsung Health
                  </p>
                  <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5">
                    Export Health CSV &amp; NutritionRecord JSON
                  </p>
                </div>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[#C7C7CC] dark:text-[#48484A]"
                strokeWidth={2.1}
              />
            </button>
          </div>
        </div>
        <p className="px-2 text-[12px] text-[#8E8E93] dark:text-[#98989D] leading-snug">
          On Android, Samsung Health syncs automatically with Google Health
          Connect when Nutrition permissions are enabled.
        </p>
      </section>

      {/* iOS Inset Grouped: Food Database */}
      <section aria-label="Food Database" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Food Database
        </h3>
        <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
          {/* Summary Row */}
          <div className="px-4 py-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#AF52DE]/12 dark:bg-[#BF5AF2]/20 text-[#AF52DE] dark:text-[#BF5AF2]">
                  <Database className="h-[18px] w-[18px]" strokeWidth={1.85} />
                </div>
                <span className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate">
                  Searchable Foods
                </span>
              </div>
              <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums shrink-0">
                {databaseStats.total.toLocaleString('en-US')}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1 rounded-[12px] bg-[#F2F2F7]/85 dark:bg-[#2C2C2E] px-1.5 py-2 text-center transition-colors duration-200">
              <div>
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums leading-tight">
                  {databaseStats.myfcd}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                  MyFCD
                </p>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums leading-tight">
                  {databaseStats.sgHpb}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                  SG HPB
                </p>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums leading-tight">
                  {databaseStats.usda}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                  USDA
                </p>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums leading-tight">
                  {databaseStats.custom}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                  Custom
                </p>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums leading-tight">
                  {databaseStats.imported}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                  Import
                </p>
              </div>
            </div>
          </div>

          {/* Import Foods Row */}
          <div className="px-4">
            <button
              type="button"
              onClick={onOpenImportFoods}
              className="w-full min-h-[56px] flex items-center justify-between gap-3 py-3 text-left border-t border-gray-100 dark:border-[#38383A] hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] active:bg-black/[0.04] dark:active:bg-white/[0.08] transition"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                  <Upload className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </div>
                <span className="text-[15px] font-normal tracking-[-0.01em] text-[#007AFF] dark:text-[#0A84FF] truncate">
                  Import Foods (CSV / JSON)
                </span>
              </div>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-[#C7C7CC] dark:text-[#48484A]"
                strokeWidth={2.1}
              />
            </button>
          </div>

          {/* Clear Imported Foods Row — only shown when imported foods exist */}
          {databaseStats.imported > 0 && (
            <div className="px-4">
              {confirmingClear ? (
                <div className="py-3 border-t border-gray-100 dark:border-[#38383A] flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#1C1C1E] dark:text-white min-w-0">
                    Clear {databaseStats.imported} imported{' '}
                    {databaseStats.imported === 1 ? 'food' : 'foods'}?
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmingClear(false)}
                      className="min-h-9 px-3 rounded-[10px] bg-black/[0.06] dark:bg-white/10 text-[13px] font-semibold text-[#1C1C1E] dark:text-white active:scale-[0.97] transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmClear}
                      className="min-h-9 px-3 rounded-[10px] bg-[#FF3B30] dark:bg-[#FF453A] text-[13px] font-semibold text-white active:scale-[0.97] transition"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmingClear(true)}
                  className="w-full min-h-[54px] flex items-center justify-between gap-3 py-3 text-left border-t border-gray-100 dark:border-[#38383A] hover:bg-[#FF3B30]/[0.03] dark:hover:bg-[#FF453A]/10 active:scale-[0.99] transition"
                >
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#FF3B30]/12 dark:bg-[#FF453A]/18 text-[#FF3B30] dark:text-[#FF453A]">
                      <Trash2 className="h-[17px] w-[17px]" strokeWidth={1.9} />
                    </div>
                    <span className="text-[15px] font-normal tracking-[-0.01em] text-[#FF3B30] dark:text-[#FF453A] truncate">
                      Clear Imported Foods
                    </span>
                  </div>
                  <span className="text-[13px] font-medium text-[#FF3B30]/80 dark:text-[#FF453A]/85 tabular-nums shrink-0">
                    {databaseStats.imported}
                  </span>
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      {/* iOS Inset Grouped: Preferences */}
      <section aria-label="Preferences" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Preferences
        </h3>
        <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
          <div className="px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                  <Scale className="h-[18px] w-[18px]" strokeWidth={1.85} />
                </div>
                <span className="text-[15px] text-[#1C1C1E] dark:text-white truncate">
                  Energy Unit
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Energy unit preference"
                className="grid grid-cols-2 gap-0.5 rounded-[9px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5 w-[132px] shrink-0"
              >
                {ENERGY_UNIT_OPTIONS.map((option) => {
                  const isSelected = energyUnit === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => {
                        hapticTap();
                        playTap();
                        onChangeEnergyUnit(option.id);
                      }}
                      className={`min-h-8 rounded-[7px] px-2 text-[13px] font-semibold tracking-[-0.01em] transition active:scale-[0.98] ${
                        isSelected
                          ? 'bg-white dark:bg-[#636366] text-[#1C1C1E] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                          : 'text-[#1C1C1E]/70 dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sound Effects Toggle Row */}
          <div className="px-4">
            <div className="flex items-center justify-between gap-3 py-3 border-t border-gray-100 dark:border-[#38383A]">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] transition-colors ${
                    soundEnabled
                      ? 'bg-[#34C759]/12 dark:bg-[#30D158]/20 text-[#248A3D] dark:text-[#30D158]'
                      : 'bg-black/[0.06] dark:bg-white/10 text-[#8E8E93] dark:text-[#98989D]'
                  }`}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-[18px] w-[18px]" strokeWidth={1.9} />
                  ) : (
                    <VolumeX className="h-[18px] w-[18px]" strokeWidth={1.9} />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                    Sound Effects
                  </p>
                  <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5">
                    {soundEnabled ? 'Subtle tactile UI sounds' : 'Muted'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                aria-label="Toggle Sound Effects"
                onClick={() => {
                  hapticTap();
                  onToggleSoundEnabled(!soundEnabled);
                }}
                className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus:outline-none ${
                  soundEnabled
                    ? 'bg-[#34C759] dark:bg-[#30D158]'
                    : 'bg-[#E9E9EA] dark:bg-[#39393D]'
                }`}
              >
                <span
                  className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)] transition-transform duration-200 ${
                    soundEnabled ? 'translate-x-[20px]' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Cycle Tracking Privacy Toggle Row */}
          <div className="px-4">
            <div className="flex items-center justify-between gap-3 py-3 border-t border-gray-100 dark:border-[#38383A]">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] transition-colors ${
                    cycleEnabled
                      ? 'bg-[#EC4899]/14 dark:bg-[#F97316]/20 text-[#DB2777] dark:text-[#FB923C]'
                      : 'bg-black/[0.06] dark:bg-white/10 text-[#8E8E93] dark:text-[#98989D]'
                  }`}
                >
                  <CalendarHeart className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                    Cycle Tracking
                  </p>
                  <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5">
                    {cycleEnabled
                      ? 'Private · Shown in bottom bar & Summary'
                      : 'Hidden from bottom bar & AI insights'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={cycleEnabled}
                aria-label="Toggle Cycle Tracking"
                onClick={() => {
                  hapticTap();
                  playTap();
                  onToggleCycleEnabled(!cycleEnabled);
                }}
                className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus:outline-none ${
                  cycleEnabled
                    ? 'bg-[#EC4899] dark:bg-[#F97316]'
                    : 'bg-[#E9E9EA] dark:bg-[#39393D]'
                }`}
              >
                <span
                  className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)] transition-transform duration-200 ${
                    cycleEnabled ? 'translate-x-[20px]' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* AI Coach (Optional) Row */}
          <div className="px-4">
            <button
              type="button"
              onClick={onOpenAiCoach}
              className="w-full min-h-[58px] flex items-center justify-between gap-3 py-3 text-left border-t border-gray-100 dark:border-[#38383A] hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#AF52DE]/12 dark:bg-[#BF5AF2]/20 text-[#AF52DE] dark:text-[#BF5AF2]">
                  <Sparkles className="h-[17px] w-[17px]" strokeWidth={1.9} />
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                    AI Coach (Optional)
                  </p>
                  <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5">
                    {hasGeminiKey
                      ? 'Gemini API connected'
                      : 'On-device analysis · Add Gemini key'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[13px] font-medium text-[#8E8E93] dark:text-[#98989D] whitespace-nowrap">
                  {hasGeminiKey ? 'Gemini' : 'Local'}
                </span>
                <ChevronRight
                  className="h-4 w-4 text-[#C7C7CC] dark:text-[#48484A]"
                  strokeWidth={2.1}
                />
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* iOS Inset Grouped: App Updates */}
      <section aria-label="App Updates" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          App Updates
        </h3>
        <div className="glass-card rounded-2xl p-4 space-y-3 transition-colors duration-200">
          {/* Installed Build Timestamp Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#34C759]/12 dark:bg-[#30D158]/20 text-[#248A3D] dark:text-[#30D158]">
                <RefreshCw
                  className={`h-[17px] w-[17px] ${pwaUpdate.isChecking || pwaUpdate.isUpdating ? 'animate-spin' : ''}`}
                  strokeWidth={2}
                />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white leading-tight truncate">
                  Installed Version
                </p>
                <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] tabular-nums mt-0.5 truncate">
                  Version: {pwaUpdate.appVersion}
                </p>
              </div>
            </div>

            {pwaUpdate.needRefresh && (
              <span className="shrink-0 inline-flex items-center rounded-full bg-[#34C759]/14 dark:bg-[#30D158]/20 px-2 py-0.5 text-[10.5px] font-semibold text-[#1E8E3E] dark:text-[#30D158] whitespace-nowrap">
                New
              </span>
            )}
          </div>

          {/* Primary Update / Check Button */}
          {pwaUpdate.needRefresh ||
          pwaUpdate.checkResult === 'update-available' ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={pwaUpdate.isUpdating}
              onClick={() => {
                void pwaUpdate.applyUpdate();
              }}
              className="w-full min-h-11 rounded-[12px] cta-orange-btn text-white text-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-50 hover:brightness-105 transition"
            >
              <Sparkles className="h-4 w-4" strokeWidth={2.2} />
              <span>
                {pwaUpdate.isUpdating
                  ? 'Installing Update...'
                  : 'Update Available — Tap to Install'}
              </span>
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              disabled={pwaUpdate.isChecking}
              onClick={() => {
                void pwaUpdate.checkForUpdates();
              }}
              className="w-full min-h-11 rounded-[12px] accent-bg-soft border accent-border-soft accent-text text-[14px] font-semibold flex items-center justify-center gap-2 disabled:opacity-55 transition"
            >
              <RefreshCw
                className={`h-4 w-4 ${pwaUpdate.isChecking ? 'animate-spin' : ''}`}
                strokeWidth={2.1}
              />
              <span>
                {pwaUpdate.isChecking
                  ? 'Checking for Updates...'
                  : 'Check for Updates'}
              </span>
            </motion.button>
          )}

          {/* Status Feedback */}
          {pwaUpdate.checkResult === 'up-to-date' && !pwaUpdate.needRefresh && (
            <div
              role="status"
              className="flex items-center justify-center gap-1.5 text-[12.5px] font-medium text-[#248A3D] dark:text-[#30D158]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={2.3} />
              <span>You&apos;re on the latest version</span>
            </div>
          )}

          {pwaUpdate.checkResult === 'offline' && (
            <p
              role="status"
              className="text-center text-[12px] font-medium text-[#B25000] dark:text-[#FF9F0A]"
            >
              Offline — connect to the internet to check for updates.
            </p>
          )}

          {/* Subtle Safe Cache-Only Force Refresh Fallback */}
          <div className="pt-2.5 border-t border-black/[0.06] dark:border-white/[0.08] flex flex-col items-center gap-1">
            <button
              type="button"
              disabled={pwaUpdate.isForceRefreshing}
              onClick={() => {
                void pwaUpdate.forceRefreshApp();
              }}
              className="inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-lg text-[12.5px] font-medium text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white active:opacity-60 disabled:opacity-45 transition"
            >
              <RotateCcw
                className={`h-3.5 w-3.5 ${pwaUpdate.isForceRefreshing ? 'animate-spin' : ''}`}
                strokeWidth={2}
              />
              <span>
                {pwaUpdate.isForceRefreshing
                  ? 'Refreshing App Cache...'
                  : 'Force Refresh App'}
              </span>
            </button>
            <p className="text-[11px] text-[#AEAEB2] dark:text-[#636366] text-center leading-snug">
              Clears browser asset cache &amp; reloads — never deletes your
              meals, weight, or settings.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
