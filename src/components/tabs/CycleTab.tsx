import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  CalendarHeart,
  ChevronRight,
  Droplets,
  Sparkles,
} from 'lucide-react';
import type { CycleData, CycleFlow, CyclePhase } from '../../types/nutrition';
import {
  formatShortCycleDate,
  type CyclePredictionSummary,
} from '../../utils/cycleUtils';
import { formatDateHeaderMeta } from '../../utils/dateUtils';
import { hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import { CycleTrackerCard } from '../progress/CycleTrackerCard';

interface CycleTabProps {
  cycleData: CycleData;
  prediction: CyclePredictionSummary;
  todayDate: string;
  onOpenLogDate: (dateKey: string) => void;
  onUpdateSettings: (next: {
    averageCycleLength: number;
    averagePeriodLength: number;
  }) => void;
}

const FLOW_LABELS: Record<CycleFlow, string> = {
  spotting: 'Spotting',
  light: 'Light',
  medium: 'Medium',
  heavy: 'Heavy',
};

const PHASE_GUIDANCE: Record<
  CyclePhase,
  { headline: string; body: string }
> = {
  Menstrual: {
    headline: 'Menstrual Phase · Restore & Hydrate',
    body: 'Temporary 0.5–1.5 kg scale water shifts are normal right now. Prioritize warm hydration and iron-rich foods like spinach, lean beef, eggs, or tofu paired with vitamin C.',
  },
  Follicular: {
    headline: 'Follicular Phase · Rising Energy',
    body: 'Energy and insulin sensitivity often feel steadier as estrogen climbs. Great window for consistent protein targets, crisp veggies, and challenging workouts.',
  },
  Ovulation: {
    headline: 'Ovulation Window · Peak Momentum',
    body: 'Stay ahead on water intake and balanced fiber + lean protein meals to keep energy smooth across your highest-momentum days.',
  },
  Luteal: {
    headline: 'Luteal Phase · Craving-Smart Fuel',
    body: 'Appetite and mild bloating naturally increase before your next period. Pair complex carbs with protein and magnesium-rich snacks (yogurt, nuts, or dark chocolate) and keep hydrating.',
  },
};

export function CycleTab({
  cycleData,
  prediction,
  todayDate,
  onOpenLogDate,
  onUpdateSettings,
}: CycleTabProps) {
  const recentLogs = useMemo(() => {
    return Object.entries(cycleData.logsByDate)
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 7);
  }, [cycleData.logsByDate]);

  const activeGuidance = prediction.currentPhase
    ? PHASE_GUIDANCE[prediction.currentPhase]
    : null;

  return (
    <div className="space-y-4">
      {/* Main Interactive Cycle Calendar & Predictions Card */}
      <CycleTrackerCard
        cycleData={cycleData}
        prediction={prediction}
        todayDate={todayDate}
        onOpenLogDate={onOpenLogDate}
        onUpdateSettings={onUpdateSettings}
      />

      {/* Cycle Overview Stats & Phase Nutrition Guidance */}
      <section
        aria-label="Cycle insights and averages"
        className="glass-card rounded-2xl p-4 sm:p-5 overflow-hidden transition-colors duration-200"
      >
        <div aria-hidden="true" className="glass-sheen" />

        <div className="relative z-10 space-y-3.5">
          {/* 3-Column Cycle Averages Strip */}
          <div className="grid grid-cols-3 divide-x divide-[#143A2C]/[0.08] dark:divide-white/[0.08] rounded-[14px] bg-[#143A2C]/[0.045] dark:bg-white/[0.05] border border-[#143A2C]/[0.06] dark:border-white/[0.06] py-2.5 text-center">
            <div className="px-2">
              <p className="text-[11px] font-medium text-[#4A6358] dark:text-[#94A3B8]">
                Cycle Avg
              </p>
              <p className="text-[15px] font-bold text-[#143A2C] dark:text-white tabular-nums mt-0.5 leading-tight">
                {prediction.effectiveCycleLength} d
              </p>
            </div>

            <div className="px-2">
              <p className="text-[11px] font-medium text-[#4A6358] dark:text-[#94A3B8]">
                Period Avg
              </p>
              <p className="text-[15px] font-bold text-[#143A2C] dark:text-white tabular-nums mt-0.5 leading-tight">
                {prediction.effectivePeriodLength} d
              </p>
            </div>

            <div className="px-2">
              <p className="text-[11px] font-medium text-[#4A6358] dark:text-[#94A3B8]">
                Cycles
              </p>
              <p className="text-[15px] font-bold text-[#143A2C] dark:text-white tabular-nums mt-0.5 leading-tight">
                {prediction.cycles.length}
              </p>
            </div>
          </div>

          {/* Phase-Aware Nutrition & Wellness Guidance */}
          {activeGuidance ? (
            <div className="rounded-[14px] bg-[#1B4332]/[0.05] dark:bg-[#3B82F6]/[0.09] border border-[#143A2C]/[0.1] dark:border-[#3B82F6]/20 p-3.5 flex items-start gap-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-[#1B4332]/12 dark:bg-[#3B82F6]/20 text-[#143A2C] dark:text-[#60A5FA] mt-0.5">
                <Sparkles className="h-4 w-4" strokeWidth={2.1} />
              </div>
              <div className="min-w-0">
                <h3 className="text-[13.5px] font-semibold text-[#143A2C] dark:text-white leading-snug">
                  {activeGuidance.headline}
                </h3>
                <p className="mt-1 text-[12.5px] text-[#4A6358] dark:text-[#94A3B8] leading-relaxed">
                  {activeGuidance.body}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-[14px] bg-[#143A2C]/[0.04] dark:bg-white/[0.045] border border-[#143A2C]/[0.07] dark:border-white/[0.07] px-4 py-3.5 flex items-start gap-2.5">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-[#EC4899]/14 dark:bg-[#F97316]/20 text-[#DB2777] dark:text-[#FB923C] mt-0.5">
                <Droplets className="h-4 w-4" strokeWidth={2.1} />
              </div>
              <p className="text-[12.5px] text-[#4A6358] dark:text-[#94A3B8] leading-relaxed">
                Log your current or most recent period days to unlock cycle phase
                predictions, fertile window estimates, and tailored AI nutrition
                tips.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Recent Cycle & Symptom Logs */}
      <section aria-label="Recent cycle logs" className="space-y-2">
        <div className="flex items-baseline justify-between px-1">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#4A6358] dark:text-[#94A3B8]">
            Recent Logs
          </h3>
          {recentLogs.length > 0 && (
            <span className="text-[12px] font-medium text-[#4A6358] dark:text-[#94A3B8] tabular-nums">
              {recentLogs.length} {recentLogs.length === 1 ? 'entry' : 'entries'}
            </span>
          )}
        </div>

        <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
          {recentLogs.length === 0 ? (
            <div className="px-4 py-6 text-center space-y-2">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[#1B4332]/10 dark:bg-[#3B82F6]/16 text-[#143A2C] dark:text-[#60A5FA]">
                <CalendarHeart className="h-5 w-5" strokeWidth={2} />
              </div>
              <p className="text-[14px] font-semibold text-[#143A2C] dark:text-white">
                No cycle days logged yet
              </p>
              <p className="text-[12.5px] text-[#4A6358] dark:text-[#94A3B8] max-w-[260px] mx-auto leading-snug">
                Tap <span className="font-semibold">Log Period</span> or select
                any date on the calendar above to record flow, symptoms, or
                mood.
              </p>
            </div>
          ) : (
            <ul>
              {recentLogs.map(([dateKey, log], idx) => {
                const meta = formatDateHeaderMeta(dateKey);
                const dateLabel =
                  meta.isToday || meta.isYesterday
                    ? `${meta.switcherLabel} · ${meta.shortDate}`
                    : formatShortCycleDate(dateKey);

                return (
                  <li
                    key={dateKey}
                    className={
                      idx > 0
                        ? 'border-t border-[#143A2C]/[0.07] dark:border-white/[0.07]'
                        : ''
                    }
                  >
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.99 }}
                      onClick={() => {
                        hapticTap();
                        playTap();
                        onOpenLogDate(dateKey);
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[#143A2C]/[0.03] dark:hover:bg-white/[0.04] transition"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14.5px] font-semibold text-[#143A2C] dark:text-white tabular-nums">
                            {dateLabel}
                          </span>
                          {log.isPeriod && (
                            <span className="inline-flex items-center rounded-full bg-[#EC4899]/14 dark:bg-[#F97316]/20 px-2 py-0.5 text-[10.5px] font-semibold text-[#DB2777] dark:text-[#FB923C]">
                              Period
                              {log.flow ? ` · ${FLOW_LABELS[log.flow]}` : ''}
                            </span>
                          )}
                        </div>

                        {log.symptoms && log.symptoms.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {log.symptoms.slice(0, 4).map((symptom) => (
                              <span
                                key={symptom}
                                className="inline-flex items-center rounded-full bg-[#1B4332]/10 dark:bg-[#3B82F6]/16 px-2 py-0.5 text-[10.5px] font-medium text-[#143A2C] dark:text-[#60A5FA]"
                              >
                                {symptom}
                              </span>
                            ))}
                            {log.symptoms.length > 4 && (
                              <span className="text-[10.5px] font-medium text-[#4A6358] dark:text-[#94A3B8] self-center">
                                +{log.symptoms.length - 4}
                              </span>
                            )}
                          </div>
                        )}

                        {log.note && (
                          <p className="text-[12px] text-[#4A6358] dark:text-[#94A3B8] truncate">
                            {log.note}
                          </p>
                        )}
                      </div>

                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[#4A6358]/70 dark:text-[#94A3B8]"
                        strokeWidth={2.1}
                      />
                    </motion.button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
