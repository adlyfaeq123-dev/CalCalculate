import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  LayoutGrid,
  Maximize2,
  Monitor,
  Moon,
  Sun,
  WifiOff,
} from 'lucide-react';
import type { ThemePreference } from '../../hooks/useTheme';
import type { CloudSyncStatus } from '../../services/googleSheetsSync';
import type { TabId, UserProfile } from '../../types/nutrition';
import type { SummaryViewMode } from '../../utils/storage';
import { formatDateHeaderMeta } from '../../utils/dateUtils';
import { hapticLight, hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import { getTimeOfDayGreeting } from '../../utils/profileUtils';
import { UserAvatar } from '../ui/UserAvatar';

interface TopHeaderProps {
  activeTab: TabId;
  selectedDate: string;
  todayDate: string;
  dateDirection: number;
  progressRangeLabel: string;
  cycleOverlineLabel?: string;
  theme: ThemePreference;
  summaryViewMode: SummaryViewMode;
  userProfile: UserProfile;
  isOnline: boolean;
  isCloudConnected: boolean;
  syncStatus: CloudSyncStatus;
  onCycleTheme: () => void;
  onToggleSummaryViewMode: () => void;
  onOpenCloudSync: () => void;
  onPreviousDay: () => void;
  onNextDay: () => void;
  onSelectDate: (dateKey: string) => void;
  onJumpToToday: () => void;
  onOpenProfile: () => void;
}

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

const TAB_TITLES: Record<TabId, string> = {
  summary: 'Summary',
  diary: 'Diary',
  cycle: 'Cycle',
  progress: 'Progress',
  profile: 'Profile',
};

const SPRING_TAP = { type: 'spring' as const, stiffness: 450, damping: 28 };

export function TopHeader({
  activeTab,
  selectedDate,
  todayDate,
  dateDirection,
  progressRangeLabel,
  cycleOverlineLabel,
  theme,
  summaryViewMode,
  userProfile,
  isOnline,
  isCloudConnected,
  syncStatus,
  onCycleTheme,
  onToggleSummaryViewMode,
  onOpenCloudSync,
  onPreviousDay,
  onNextDay,
  onSelectDate,
  onJumpToToday,
  onOpenProfile,
}: TopHeaderProps) {
  const dateInputRef = useRef<HTMLInputElement | null>(null);
  const meta = formatDateHeaderMeta(selectedDate);
  const showDateSwitcher = activeTab === 'summary' || activeTab === 'diary';
  const canGoNext = !meta.isToday;
  const overlineText =
    activeTab === 'progress'
      ? progressRangeLabel
      : activeTab === 'cycle' && cycleOverlineLabel
        ? cycleOverlineLabel
        : meta.overlineDate;
  const summaryGreeting =
    activeTab === 'summary'
      ? getTimeOfDayGreeting(userProfile.displayName)
      : null;
  const themeTooltip = `Theme: ${THEME_LABELS[theme]} (tap to switch)`;

  const handleOpenDatePicker = () => {
    hapticLight();
    playTap();
    const input = dateInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    input.focus();
    input.click();
  };

  return (
    <header className="sticky top-0 z-20 pt-[env(safe-area-inset-top)] bg-[#F5EFE6]/78 dark:bg-[#090A0F]/75 backdrop-blur-2xl border-b border-[#143A2C]/[0.08] dark:border-white/[0.06] shadow-[0_1px_12px_rgba(20,58,44,0.03)] dark:shadow-none transition-colors duration-200">
      <AnimatePresence>
        {!isOnline && (
          <motion.div
            key="offline-pill"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.2 }}
            className="px-4 pt-2 flex justify-center overflow-hidden"
          >
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF9500]/14 dark:bg-[#FF9F0A]/18 border border-[#FF9500]/25 dark:border-[#FF9F0A]/30 px-3 py-1 text-[11px] font-semibold tracking-[-0.01em] text-[#B25000] dark:text-[#FF9F0A]">
              <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
              <span>Offline · Saving locally</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="px-4 pt-4 pb-3">
        {/* iOS Large-Title Row */}
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={overlineText}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#4A6358] dark:text-[#98989D] leading-tight truncate"
              >
                {overlineText}
              </motion.p>
            </AnimatePresence>
            <h1 className="font-display text-[34px] font-bold tracking-[-0.025em] text-[#143A2C] dark:text-white leading-[1.1] mt-0.5">
              {TAB_TITLES[activeTab]}
            </h1>
            {summaryGreeting && (
              <p className="text-[13px] font-medium text-[#4A6358] dark:text-[#98989D] leading-snug mt-0.5 truncate">
                {summaryGreeting}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <AnimatePresence>
              {showDateSwitcher && !meta.isToday && (
                <motion.button
                  key="jump-today-pill"
                  type="button"
                  initial={{ opacity: 0, scale: 0.88 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  whileTap={{ scale: 0.92 }}
                  transition={SPRING_TAP}
                  onClick={() => {
                    hapticLight();
                    playTap();
                    onJumpToToday();
                  }}
                  aria-label="Jump to Today"
                  className="min-h-9 px-3 mr-0.5 rounded-full accent-bg-soft border accent-border-soft accent-text text-[13px] font-semibold tracking-[-0.01em] hover:brightness-105 transition"
                >
                  Today
                </motion.button>
              )}
            </AnimatePresence>

            {isCloudConnected && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={SPRING_TAP}
                onClick={() => {
                  hapticTap();
                  playTap();
                  onOpenCloudSync();
                }}
                aria-label={`Cloud sync: ${syncStatus} (tap to open settings)`}
                title={`Cloud Sync: ${syncStatus}`}
                className="flex h-11 w-10 shrink-0 items-center justify-center rounded-full"
              >
                <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/75 dark:bg-[#2C2C2E]/85 border border-white/80 dark:border-white/10 shadow-[0_2px_8px_rgba(0,0,0,0.05)] backdrop-blur-md transition-colors">
                  {syncStatus === 'pending' ? (
                    <CloudOff
                      className="h-[17px] w-[17px] text-[#FF9500] dark:text-[#FF9F0A]"
                      strokeWidth={2}
                    />
                  ) : (
                    <Cloud
                      className={`h-[17px] w-[17px] ${
                        syncStatus === 'syncing'
                          ? 'text-[#007AFF] dark:text-[#0A84FF] animate-pulse'
                          : syncStatus === 'error'
                            ? 'text-[#FF3B30] dark:text-[#FF453A]'
                            : 'text-[#34C759] dark:text-[#30D158]'
                      }`}
                      strokeWidth={2}
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-[#F2F2F7] dark:ring-[#000000] ${
                      syncStatus === 'syncing'
                        ? 'bg-[#007AFF] dark:bg-[#0A84FF] animate-pulse'
                        : syncStatus === 'pending'
                          ? 'bg-[#FF9500] dark:bg-[#FF9F0A]'
                          : syncStatus === 'error'
                            ? 'bg-[#FF3B30] dark:bg-[#FF453A]'
                            : 'bg-[#34C759] dark:bg-[#30D158]'
                    }`}
                  />
                </span>
              </motion.button>
            )}

            {activeTab === 'summary' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={SPRING_TAP}
                onClick={() => {
                  hapticTap();
                  playTap();
                  onToggleSummaryViewMode();
                }}
                aria-label={
                  summaryViewMode === 'widget'
                    ? 'Switch to Classic full-width Summary view'
                    : 'Switch to compact iOS Widget Dashboard view'
                }
                title={
                  summaryViewMode === 'widget'
                    ? 'Classic View'
                    : 'Widget View'
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFDF9]/85 dark:bg-[#13151C]/85 border border-[#143A2C]/10 dark:border-white/[0.08] shadow-[0_2px_8px_rgba(20,58,44,0.05)] backdrop-blur-md text-[#143A2C] dark:text-white transition-all">
                  {summaryViewMode === 'widget' ? (
                    <Maximize2
                      className="h-[16px] w-[16px] accent-text"
                      strokeWidth={2.1}
                    />
                  ) : (
                    <LayoutGrid
                      className="h-[17px] w-[17px] accent-text"
                      strokeWidth={2.1}
                    />
                  )}
                </span>
              </motion.button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_TAP}
              onClick={() => {
                hapticTap();
                playTap();
                onCycleTheme();
              }}
              aria-label={themeTooltip}
              title={themeTooltip}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFDF9]/85 dark:bg-[#13151C]/85 border border-[#143A2C]/10 dark:border-white/[0.08] shadow-[0_2px_8px_rgba(20,58,44,0.05)] backdrop-blur-md text-[#143A2C] dark:text-white transition-all">
                {theme === 'light' ? (
                  <Sun
                    className="h-[18px] w-[18px] text-[#EC4899]"
                    strokeWidth={2}
                  />
                ) : theme === 'dark' ? (
                  <Moon
                    className="h-[18px] w-[18px] text-[#3B82F6]"
                    strokeWidth={2}
                  />
                ) : (
                  <Monitor className="h-[17px] w-[17px]" strokeWidth={2} />
                )}
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_TAP}
              onClick={() => {
                hapticLight();
                playTap();
                onOpenProfile();
              }}
              aria-label={`Open profile for ${userProfile.displayName}`}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            >
              <UserAvatar profile={userProfile} size="sm" />
            </motion.button>
          </div>
        </div>

        {/* Sleek Matte Glass iOS Date Switcher */}
        {showDateSwitcher && (
          <div className="mt-3 flex items-center justify-between rounded-[14px] glass-card px-1 transition-colors duration-200">
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={SPRING_TAP}
              onClick={() => {
                hapticLight();
                playTap();
                onPreviousDay();
              }}
              aria-label="Previous day"
              className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] accent-text hover:bg-black/[0.03] dark:hover:bg-white/[0.06] transition-colors"
            >
              <ChevronLeft className="h-5 w-5" strokeWidth={2} />
            </motion.button>

            {/* Center Date Trigger with Directional Slide + Native Date Picker */}
            <div className="relative z-10 flex-1 min-w-0 flex items-center justify-center overflow-hidden">
              <button
                type="button"
                onClick={handleOpenDatePicker}
                aria-label={`Choose date, currently ${meta.switcherLabel}`}
                className="flex items-center justify-center gap-1.5 min-h-11 px-3 rounded-[11px] hover:bg-black/[0.03] dark:hover:bg-white/[0.06] active:scale-[0.98] transition"
              >
                <Calendar
                  className="h-3.5 w-3.5 text-[#4A6358] dark:text-[#98989D] shrink-0"
                  strokeWidth={2}
                />
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={selectedDate}
                    initial={{
                      opacity: 0,
                      x: dateDirection === 0 ? 0 : dateDirection * 18,
                    }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{
                      opacity: 0,
                      x: dateDirection === 0 ? 0 : dateDirection * -18,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 34,
                    }}
                    className="inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span className="text-[15px] font-semibold tracking-[-0.01em] text-[#143A2C] dark:text-white">
                      {meta.switcherLabel}
                    </span>
                    {(meta.isToday || meta.isYesterday) && (
                      <span className="text-[13px] font-normal text-[#4A6358] dark:text-[#98989D]">
                        · {meta.shortDate}
                      </span>
                    )}
                  </motion.span>
                </AnimatePresence>
              </button>

              <input
                ref={dateInputRef}
                type="date"
                value={selectedDate}
                max={todayDate}
                onChange={(event) => {
                  if (event.target.value) {
                    onSelectDate(event.target.value);
                  }
                }}
                aria-label="Pick a date"
                tabIndex={-1}
                className="sr-only"
              />
            </div>

            <motion.button
              type="button"
              whileTap={canGoNext ? { scale: 0.92 } : undefined}
              transition={SPRING_TAP}
              onClick={() => {
                if (!canGoNext) return;
                hapticLight();
                playTap();
                onNextDay();
              }}
              disabled={!canGoNext}
              aria-label="Next day"
              className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-[11px] accent-text hover:bg-black/[0.03] dark:hover:bg-white/[0.06] disabled:text-[#C7C7CC] dark:disabled:text-[#48484A] disabled:opacity-45 disabled:pointer-events-none transition-colors"
            >
              <ChevronRight className="h-5 w-5" strokeWidth={2} />
            </motion.button>
          </div>
        )}
      </div>
    </header>
  );
}
