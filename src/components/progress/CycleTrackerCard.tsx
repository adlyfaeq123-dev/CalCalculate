import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import type { CycleData } from '../../types/nutrition';
import {
  formatMonthYearLabel,
  formatShortCycleDate,
  getMonthCalendarCells,
  type CyclePredictionSummary,
} from '../../utils/cycleUtils';
import { parseLocalDateKey } from '../../utils/dateUtils';
import { hapticLight, hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import {
  MAX_CYCLE_LENGTH,
  MAX_PERIOD_LENGTH,
  MIN_CYCLE_LENGTH,
  MIN_PERIOD_LENGTH,
} from '../../utils/storage';

interface CycleTrackerCardProps {
  cycleData: CycleData;
  prediction: CyclePredictionSummary;
  todayDate: string;
  onOpenLogDate: (dateKey: string) => void;
  onUpdateSettings: (next: {
    averageCycleLength: number;
    averagePeriodLength: number;
  }) => void;
}

const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const PRESS_TRANSITION = { duration: 0.14 };

export function CycleTrackerCard({
  cycleData,
  prediction,
  todayDate,
  onOpenLogDate,
  onUpdateSettings,
}: CycleTrackerCardProps) {
  const todayObj = useMemo(() => parseLocalDateKey(todayDate), [todayDate]);
  const [viewYear, setViewYear] = useState<number>(() => todayObj.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => todayObj.getMonth());
  const [monthDir, setMonthDir] = useState<number>(0);

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [draftCycleLen, setDraftCycleLen] = useState<number>(
    cycleData.averageCycleLength
  );
  const [draftPeriodLen, setDraftPeriodLen] = useState<number>(
    cycleData.averagePeriodLength
  );

  const cells = useMemo(
    () => getMonthCalendarCells(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthLabel = useMemo(
    () => formatMonthYearLabel(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const isCurrentMonth =
    viewYear === todayObj.getFullYear() && viewMonth === todayObj.getMonth();

  const handlePrevMonth = () => {
    hapticLight();
    playTap();
    setMonthDir(-1);
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    hapticLight();
    playTap();
    setMonthDir(1);
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpCurrentMonth = () => {
    hapticLight();
    playTap();
    setMonthDir(0);
    setViewYear(todayObj.getFullYear());
    setViewMonth(todayObj.getMonth());
  };

  const handleToggleSettings = () => {
    hapticTap();
    playTap();
    setDraftCycleLen(cycleData.averageCycleLength);
    setDraftPeriodLen(cycleData.averagePeriodLength);
    setIsSettingsOpen((prev) => !prev);
  };

  const handleSaveSettings = () => {
    hapticTap();
    playTap();
    onUpdateSettings({
      averageCycleLength: draftCycleLen,
      averagePeriodLength: draftPeriodLen,
    });
    setIsSettingsOpen(false);
  };

  const isUrgentPhase =
    prediction.isPeriodToday ||
    (prediction.daysUntilNextPeriod !== null &&
      prediction.daysUntilNextPeriod <= 3);

  return (
    <section
      id="cycle-tracker-card"
      aria-label="Period and cycle tracker"
      className="glass-card rounded-2xl p-4 sm:p-5 overflow-hidden transition-colors duration-200 scroll-mt-24"
    >
      <div className="space-y-4">
        {/* Top Row: Icon + Title + Cycle Settings Link | Primary "Log Period" CTA */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[#143A2C] dark:text-[#60A5FA]">
              <CalendarHeart className="h-[17px] w-[17px]" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#143A2C] dark:text-[#F5F5F7] leading-tight truncate">
                Cycle Tracker
              </h2>
              <button
                type="button"
                onClick={handleToggleSettings}
                aria-expanded={isSettingsOpen}
                className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#5C7267] dark:text-[#8E8E93] hover:text-[#143A2C] dark:hover:text-[#F5F5F7] transition-colors"
              >
                <SlidersHorizontal className="h-3 w-3 shrink-0" strokeWidth={2.1} />
                <span>Cycle Settings</span>
              </button>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            transition={PRESS_TRANSITION}
            onClick={() => {
              hapticTap();
              playTap();
              onOpenLogDate(todayDate);
            }}
            className="shrink-0 min-h-9 px-3.5 rounded-xl cta-orange-btn text-white text-[12.5px] font-semibold whitespace-nowrap transition-opacity"
          >
            Log Period
          </motion.button>
        </div>

        {/* Cycle Status & Phase Summary Strip */}
        <div className="rounded-xl bg-[#F5EFE6]/75 dark:bg-[#181A20] border border-[#143A2C]/12 dark:border-white/[0.08] px-3.5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                isUrgentPhase
                  ? 'bg-[#E11D74]/12 dark:bg-[#F97316]/18 text-[#E11D74] dark:text-[#F97316]'
                  : 'bg-[#143A2C]/10 dark:bg-[#2563EB]/18 text-[#143A2C] dark:text-[#60A5FA]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  isUrgentPhase
                    ? 'bg-[#E11D74] dark:bg-[#F97316]'
                    : 'bg-[#143A2C] dark:bg-[#2563EB]'
                }`}
              />
              {prediction.statusBadge}
            </span>
            <p className="text-[13px] font-semibold text-[#143A2C] dark:text-[#F5F5F7] leading-snug">
              {prediction.countdownLabel}
            </p>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[11px] font-medium text-[#5C7267] dark:text-[#8E8E93] tabular-nums">
              {prediction.effectiveCycleLength}d cycle ·{' '}
              {prediction.effectivePeriodLength}d period
            </p>
            {prediction.fertileStartDate && prediction.fertileEndDate && (
              <p className="text-[11px] font-semibold text-[#143A2C] dark:text-[#60A5FA] tabular-nums mt-0.5">
                Fertile: {formatShortCycleDate(prediction.fertileStartDate)}–
                {formatShortCycleDate(prediction.fertileEndDate)}
              </p>
            )}
          </div>
        </div>

        {/* Inline Cycle Settings Drawer */}
        <AnimatePresence initial={false}>
          {isSettingsOpen && (
            <motion.div
              key="cycle-settings-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="overflow-hidden"
            >
              <div className="rounded-[15px] bg-[#143A2C]/[0.05] dark:bg-white/[0.06] border border-[#143A2C]/10 dark:border-white/[0.08] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#4A6358] dark:text-[#94A3B8]">
                    Cycle Settings
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        playTap();
                        setIsSettingsOpen(false);
                      }}
                      className="min-h-7 px-2.5 rounded-lg text-[12px] font-semibold text-[#4A6358] dark:text-[#94A3B8] hover:text-[#143A2C] dark:hover:text-white transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveSettings}
                      className="min-h-7 px-3 rounded-lg cta-orange-btn text-white text-[12px] font-semibold active:scale-95 transition"
                    >
                      Save
                    </button>
                  </div>
                </div>

                {/* Cycle Length Stepper (21-45 days) */}
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[13.5px] font-medium text-[#143A2C] dark:text-white leading-tight">
                      Cycle Length
                    </p>
                    <p className="text-[11px] text-[#4A6358] dark:text-[#94A3B8]">
                      {prediction.isAutoRefined
                        ? 'Auto-refined from logged cycles'
                        : 'Default 28 days (21–45)'}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={draftCycleLen <= MIN_CYCLE_LENGTH}
                      onClick={() => {
                        hapticLight();
                        playTap();
                        setDraftCycleLen((v) =>
                          Math.max(MIN_CYCLE_LENGTH, v - 1)
                        );
                      }}
                      aria-label="Decrease cycle length"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF9] dark:bg-[#1E222E] border border-[#143A2C]/12 dark:border-white/10 accent-text disabled:opacity-35 active:scale-90 transition"
                    >
                      <Minus className="h-3.5 w-3.5" strokeWidth={2.3} />
                    </button>
                    <span className="w-14 text-center text-[14px] font-bold text-[#143A2C] dark:text-white tabular-nums">
                      {draftCycleLen} d
                    </span>
                    <button
                      type="button"
                      disabled={draftCycleLen >= MAX_CYCLE_LENGTH}
                      onClick={() => {
                        hapticLight();
                        playTap();
                        setDraftCycleLen((v) =>
                          Math.min(MAX_CYCLE_LENGTH, v + 1)
                        );
                      }}
                      aria-label="Increase cycle length"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF9] dark:bg-[#1E222E] border border-[#143A2C]/12 dark:border-white/10 accent-text disabled:opacity-35 active:scale-90 transition"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.3} />
                    </button>
                  </div>
                </div>

                {/* Period Length Stepper (2-10 days) */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#143A2C]/[0.08] dark:border-white/[0.08]">
                  <div>
                    <p className="text-[13.5px] font-medium text-[#143A2C] dark:text-white leading-tight">
                      Period Length
                    </p>
                    <p className="text-[11px] text-[#4A6358] dark:text-[#94A3B8]">
                      Default 5 days (2–10)
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={draftPeriodLen <= MIN_PERIOD_LENGTH}
                      onClick={() => {
                        hapticLight();
                        playTap();
                        setDraftPeriodLen((v) =>
                          Math.max(MIN_PERIOD_LENGTH, v - 1)
                        );
                      }}
                      aria-label="Decrease period length"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF9] dark:bg-[#1E222E] border border-[#143A2C]/12 dark:border-white/10 accent-text disabled:opacity-35 active:scale-90 transition"
                    >
                      <Minus className="h-3.5 w-3.5" strokeWidth={2.3} />
                    </button>
                    <span className="w-14 text-center text-[14px] font-bold text-[#143A2C] dark:text-white tabular-nums">
                      {draftPeriodLen} d
                    </span>
                    <button
                      type="button"
                      disabled={draftPeriodLen >= MAX_PERIOD_LENGTH}
                      onClick={() => {
                        hapticLight();
                        playTap();
                        setDraftPeriodLen((v) =>
                          Math.min(MAX_PERIOD_LENGTH, v + 1)
                        );
                      }}
                      aria-label="Increase period length"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF9] dark:bg-[#1E222E] border border-[#143A2C]/12 dark:border-white/10 accent-text disabled:opacity-35 active:scale-90 transition"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2.3} />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Interactive Monthly Calendar */}
        <div className="space-y-2.5">
          {/* Month Switcher */}
          <div className="flex items-center justify-between gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={PRESS_TRANSITION}
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#143A2C]/[0.06] dark:bg-white/[0.06] accent-text hover:bg-[#143A2C]/[0.1] dark:hover:bg-white/[0.1] transition-colors"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={2.2} />
            </motion.button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[14px] font-semibold tracking-[-0.01em] text-[#143A2C] dark:text-[#F5F5F7] truncate">
                {monthLabel}
              </span>
              {!isCurrentMonth && (
                <button
                  type="button"
                  onClick={handleJumpCurrentMonth}
                  className="rounded-md accent-bg-soft px-2 py-0.5 text-[10.5px] font-semibold accent-text active:scale-[0.98] transition"
                >
                  Today
                </button>
              )}
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={PRESS_TRANSITION}
              onClick={handleNextMonth}
              aria-label="Next month"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#143A2C]/[0.06] dark:bg-white/[0.06] accent-text hover:bg-[#143A2C]/[0.1] dark:hover:bg-white/[0.1] transition-colors"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={2.2} />
            </motion.button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((letter, idx) => (
              <span
                key={`${letter}-${idx}`}
                className="text-[10.5px] font-semibold text-[#4A6358] dark:text-[#94A3B8] py-0.5"
              >
                {letter}
              </span>
            ))}
          </div>

          {/* Animated Month Grid */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${viewYear}-${viewMonth}`}
              initial={{ opacity: 0, x: monthDir * 14 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: monthDir * -14 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="grid grid-cols-7 gap-1"
            >
              {cells.map((cell, idx) => {
                if (!cell.dateKey || cell.dayNumber === null) {
                  return <div key={`empty-${idx}`} className="h-9" />;
                }

                const dateKey = cell.dateKey;
                const isToday = dateKey === todayDate;
                const log = cycleData.logsByDate[dateKey];
                const isLoggedPeriod = prediction.loggedPeriodDates.has(dateKey);
                const isPredictedPeriod =
                  !isLoggedPeriod && prediction.predictedPeriodDates.has(dateKey);
                const isFertile =
                  !isLoggedPeriod &&
                  !isPredictedPeriod &&
                  prediction.fertileWindowDates.has(dateKey);
                const isOvulation =
                  isFertile && prediction.ovulationDates.has(dateKey);
                const hasSymptomsOrNote = Boolean(
                  (log?.symptoms && log.symptoms.length > 0) || log?.note
                );

                let cellStyle =
                  'text-[#143A2C] dark:text-[#F5F5F7]/90 hover:bg-[#143A2C]/[0.06] dark:hover:bg-white/[0.07]';
                if (isLoggedPeriod) {
                  cellStyle =
                    'bg-[#E11D74] dark:bg-[#F97316] text-white font-semibold';
                } else if (isPredictedPeriod) {
                  cellStyle =
                    'border border-dashed border-[#E11D74]/75 dark:border-[#F97316]/75 bg-[#E11D74]/[0.07] dark:bg-[#F97316]/[0.09] text-[#E11D74] dark:text-[#F97316] font-semibold';
                } else if (isFertile) {
                  cellStyle =
                    'bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[#143A2C] dark:text-[#60A5FA] font-semibold';
                }

                const todayRing = isToday
                  ? isLoggedPeriod
                    ? 'ring-2 ring-[#143A2C] dark:ring-[#F5F5F7] ring-offset-1 ring-offset-[#FFFDF9] dark:ring-offset-[#111215]'
                    : 'ring-1.5 ring-[#143A2C] dark:ring-[#2563EB] font-bold'
                  : '';

                const statusAria = isLoggedPeriod
                  ? 'Period logged'
                  : isPredictedPeriod
                    ? 'Predicted period'
                    : isOvulation
                      ? 'Estimated ovulation'
                      : isFertile
                        ? 'Estimated fertile window'
                        : 'No log';

                return (
                  <motion.button
                    key={dateKey}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={PRESS_TRANSITION}
                    onClick={() => {
                      hapticTap();
                      playTap();
                      onOpenLogDate(dateKey);
                    }}
                    aria-label={`${formatShortCycleDate(dateKey)}: ${statusAria}`}
                    className={`relative flex flex-col items-center justify-center h-9 w-full rounded-lg text-[12.5px] tabular-nums transition-colors ${cellStyle} ${todayRing}`}
                  >
                    <span className="leading-none">{cell.dayNumber}</span>
                    {(hasSymptomsOrNote || isOvulation) && (
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 h-1 w-1 rounded-full ${
                          isLoggedPeriod
                            ? 'bg-white/90'
                            : isOvulation
                              ? 'bg-[#143A2C] dark:bg-[#60A5FA]'
                              : 'bg-[#E11D74] dark:bg-[#F97316]'
                        }`}
                      />
                    )}
                  </motion.button>
                );
              })}
            </motion.div>
          </AnimatePresence>

          {/* Compact Legend */}
          <div className="pt-2 border-t border-[#143A2C]/[0.08] dark:border-white/[0.08] flex items-center justify-between gap-2 text-[11px] font-medium text-[#5C7267] dark:text-[#8E8E93]">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E11D74] dark:bg-[#F97316]" />
                <span>Period</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[#E11D74] dark:border-[#F97316] bg-[#E11D74]/10 dark:bg-[#F97316]/12" />
                <span>Predicted</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#143A2C]/25 dark:bg-[#2563EB]/35" />
                <span>Fertile</span>
              </span>
            </div>
            <span className="text-[10.5px] opacity-80 whitespace-nowrap">
              Tap date to log
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
