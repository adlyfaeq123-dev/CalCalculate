import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  Droplets,
  Flame,
  RefreshCw,
  Scale,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { WeightGoal } from '../../types/nutrition';
import {
  WEIGHT_GOAL_LABELS,
  type InsightCategory,
  type InsightTone,
  type InsightsReport,
} from '../../utils/aiInsightsEngine';
import { hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';

interface AiInsightsCardProps {
  report: InsightsReport;
  weightGoal: WeightGoal;
  hasGeminiKey: boolean;
  isRefreshing: boolean;
  aiNotice: string | null;
  onCycleWeightGoal: () => void;
  onRefresh: () => void;
}

const CATEGORY_ICON: Record<
  InsightCategory,
  ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  calories: Flame,
  protein: Zap,
  balance: Scale,
  timing: Clock,
  hydration: Droplets,
  weight: TrendingUp,
};

const CATEGORY_ICON_STYLE: Record<InsightCategory, string> = {
  calories:
    'bg-[#E11D74]/12 dark:bg-[#F97316]/16 text-[#E11D74] dark:text-[#F97316]',
  protein:
    'bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[#143A2C] dark:text-[#60A5FA]',
  balance:
    'bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[#143A2C] dark:text-[#60A5FA]',
  timing:
    'bg-[#E11D74]/12 dark:bg-[#F97316]/16 text-[#E11D74] dark:text-[#F97316]',
  hydration:
    'bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[#143A2C] dark:text-[#60A5FA]',
  weight:
    'bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[#143A2C] dark:text-[#60A5FA]',
};

const TONE_STYLES: Record<
  InsightTone,
  {
    container: string;
    tag: string;
  }
> = {
  positive: {
    container:
      'bg-[#F5EFE6]/70 dark:bg-[#181A20] border-[#143A2C]/12 dark:border-white/[0.08]',
    tag: 'bg-[#143A2C]/10 dark:bg-[#2563EB]/18 text-[#143A2C] dark:text-[#60A5FA]',
  },
  opportunity: {
    container:
      'bg-[#F5EFE6]/70 dark:bg-[#181A20] border-[#143A2C]/12 dark:border-white/[0.08]',
    tag: 'bg-[#E11D74]/12 dark:bg-[#F97316]/18 text-[#E11D74] dark:text-[#F97316]',
  },
  pattern: {
    container:
      'bg-[#F5EFE6]/70 dark:bg-[#181A20] border-[#143A2C]/12 dark:border-white/[0.08]',
    tag: 'bg-[#143A2C]/10 dark:bg-[#2563EB]/18 text-[#143A2C] dark:text-[#60A5FA]',
  },
};

export function AiInsightsCard({
  report,
  weightGoal,
  hasGeminiKey,
  isRefreshing,
  aiNotice,
  onCycleWeightGoal,
  onRefresh,
}: AiInsightsCardProps) {
  const goalLabel = WEIGHT_GOAL_LABELS[weightGoal];
  const isGeminiSource = report.source === 'gemini';

  return (
    <section
      aria-label="Nutrition insights"
      className="glass-card rounded-2xl p-4 overflow-hidden transition-colors duration-200"
    >
      <div className="space-y-3.5">
        {/* Header Row: Dot + Title | Tappable Goal Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#E11D74] dark:bg-[#F97316]"
            />
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#143A2C] dark:text-[#F5F5F7] leading-tight truncate">
                Nutrition Insights
              </h2>
              <span
                className={`mt-1 inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.04em] leading-none whitespace-nowrap ${
                  isGeminiSource
                    ? 'bg-[#E11D74]/12 dark:bg-[#F97316]/16 text-[#E11D74] dark:text-[#F97316]'
                    : 'bg-[#143A2C]/[0.07] dark:bg-white/[0.08] text-[#5C7267] dark:text-[#8E8E93]'
                }`}
              >
                {isGeminiSource ? 'Gemini' : 'On-Device'}
              </span>
            </div>
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.14 }}
            onClick={() => {
              hapticTap();
              playTap();
              onCycleWeightGoal();
            }}
            aria-label={`Switch objective, currently ${goalLabel}`}
            title="Tap to cycle between Lose Weight, Maintain, and Gain Weight"
            className="shrink-0 min-h-8 px-2.5 rounded-lg bg-[#F5EFE6] dark:bg-[#181A20] border border-[#143A2C]/12 dark:border-white/[0.08] text-[11px] font-semibold whitespace-nowrap transition-colors"
          >
            <span className="text-[#5C7267] dark:text-[#8E8E93] font-medium">
              Goal:{' '}
            </span>
            <span className="text-[#143A2C] dark:text-[#F5F5F7]">
              {goalLabel}
            </span>
          </motion.button>
        </div>

          {/* Shimmer Loading State vs Empty State vs Insight Cards */}
          {isRefreshing ? (
            <div
              aria-live="polite"
              aria-label="Refreshing AI analysis"
              className="space-y-2.5 py-1"
            >
              {[0, 1, 2].map((idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0.45 }}
                  animate={{ opacity: [0.45, 0.85, 0.45] }}
                  transition={{
                    duration: 1.1,
                    repeat: Infinity,
                    delay: idx * 0.14,
                  }}
                  className="rounded-[14px] bg-black/[0.05] dark:bg-white/[0.07] p-3 space-y-2"
                >
                  <div className="h-3.5 w-2/5 rounded-full bg-black/[0.08] dark:bg-white/15" />
                  <div className="h-3 w-full rounded-full bg-black/[0.06] dark:bg-white/10" />
                  <div className="h-3 w-4/5 rounded-full bg-black/[0.06] dark:bg-white/10" />
                </motion.div>
              ))}
            </div>
          ) : !report.hasEnoughData ? (
            <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.07] px-4 py-5 text-center space-y-2">
              <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white">
                Insights unlock after 2 logged days
              </p>
              <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] leading-relaxed">
                Keep logging your meals and water—CalCounter will detect
                calorie, protein, drink, and hydration patterns tailored to your{' '}
                <strong>{goalLabel}</strong> goal.
              </p>
              <span className="inline-flex items-center rounded-full bg-[#007AFF]/10 dark:bg-[#0A84FF]/20 px-2.5 py-1 text-[11px] font-semibold text-[#007AFF] dark:text-[#0A84FF] tabular-nums">
                {report.daysLogged} / 2 days logged
              </span>
            </div>
          ) : (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${weightGoal}-${report.source}-${report.generatedAt}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.22 }}
                className="space-y-2.5"
              >
                {report.insights.map((item) => {
                  const Icon = CATEGORY_ICON[item.category];
                  const style = TONE_STYLES[item.tone];

                  return (
                    <div
                      key={item.id}
                      className={`rounded-[14px] border p-3 transition-colors ${style.container}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] mt-0.5 ${CATEGORY_ICON_STYLE[item.category]}`}
                        >
                          <Icon className="h-[15px] w-[15px]" strokeWidth={2.1} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1C1E] dark:text-white leading-snug">
                              {item.title}
                            </h3>
                            {item.metricTag && (
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums whitespace-nowrap ${style.tag}`}
                              >
                                {item.metricTag}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-[12.5px] text-[#3A3A3C] dark:text-[#EBEBF5]/80 leading-relaxed">
                            {item.body}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          )}

          {/* Optional Notice (e.g. Offline Fallback or Key Error) */}
          {aiNotice && (
            <p className="text-[11px] font-medium text-[#B25000] dark:text-[#FF9F0A] leading-snug px-0.5">
              {aiNotice}
            </p>
          )}

          {/* Footer: Refresh Button Stacked on Left (clear of floating + button) */}
          <div className="flex flex-col items-start gap-2 pt-2.5 pr-16 border-t border-[#143A2C]/[0.08] dark:border-white/[0.08]">
            <motion.button
              type="button"
              disabled={isRefreshing || !report.hasEnoughData}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.14 }}
              onClick={() => {
                hapticTap();
                playTap();
                onRefresh();
              }}
              className="inline-flex items-center gap-1.5 min-h-8 px-3 rounded-lg bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[12px] font-semibold text-[#143A2C] dark:text-[#60A5FA] hover:opacity-85 disabled:opacity-40 disabled:pointer-events-none transition-opacity"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                strokeWidth={2.2}
              />
              <span>{hasGeminiKey ? 'Refresh Analysis' : 'Refresh'}</span>
            </motion.button>

            <p className="text-[11px] text-[#5C7267] dark:text-[#8E8E93] leading-snug">
              {hasGeminiKey
                ? isGeminiSource
                  ? 'Live Gemini analysis · 7-day window'
                  : 'Tap Refresh for live Gemini advice'
                : '7-day on-device pattern analysis'}
            </p>
          </div>
      </div>
    </section>
  );
}
