import { AnimatePresence, motion } from 'framer-motion';
import {
  Clock,
  Droplets,
  Flame,
  RefreshCw,
  Scale,
  Sparkles,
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
    'bg-gradient-to-br from-[#FF9500]/22 to-[#FF3B30]/18 dark:from-[#FF9F0A]/26 dark:to-[#FF453A]/20 text-[#E04F26] dark:text-[#FF7A59]',
  protein:
    'bg-gradient-to-br from-[#007AFF]/22 to-[#32ADE6]/18 dark:from-[#0A84FF]/26 dark:to-[#64D2FF]/20 text-[#007AFF] dark:text-[#64D2FF]',
  balance:
    'bg-gradient-to-br from-[#AF52DE]/22 to-[#FF2D55]/18 dark:from-[#BF5AF2]/26 dark:to-[#FF375F]/20 text-[#9B3CD6] dark:text-[#DA8FFF]',
  timing:
    'bg-gradient-to-br from-[#FFD60A]/24 to-[#FF9500]/18 dark:from-[#FFD60A]/24 dark:to-[#FF9F0A]/20 text-[#C26D00] dark:text-[#FFB340]',
  hydration:
    'bg-gradient-to-br from-[#32ADE6]/22 to-[#007AFF]/18 dark:from-[#64D2FF]/26 dark:to-[#0A84FF]/20 text-[#0077A3] dark:text-[#64D2FF]',
  weight:
    'bg-gradient-to-br from-[#AF52DE]/24 to-[#32ADE6]/22 dark:from-[#BF5AF2]/28 dark:to-[#64D2FF]/22 text-[#8944AB] dark:text-[#DA8FFF]',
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
      'bg-[#34C759]/[0.07] dark:bg-[#30D158]/[0.10] border-[#34C759]/22 dark:border-[#30D158]/25',
    tag: 'bg-[#34C759]/14 dark:bg-[#30D158]/22 text-[#1E8E3E] dark:text-[#30D158]',
  },
  opportunity: {
    container:
      'bg-white/65 dark:bg-white/[0.045] border-black/[0.06] dark:border-white/10',
    tag: 'bg-[#FF9500]/14 dark:bg-[#FF9F0A]/22 text-[#B25000] dark:text-[#FFB340]',
  },
  pattern: {
    container:
      'bg-[#007AFF]/[0.06] dark:bg-[#0A84FF]/[0.10] border-[#007AFF]/18 dark:border-[#0A84FF]/24',
    tag: 'bg-[#007AFF]/14 dark:bg-[#0A84FF]/22 text-[#007AFF] dark:text-[#64D2FF]',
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
      aria-label="AI nutrition insights"
      className="rounded-[22px] p-[1.5px] ai-iridescent-border shadow-[0_10px_32px_rgba(0,122,255,0.08)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.5)]"
    >
      <div className="glass-card rounded-[20.5px] p-4 overflow-hidden transition-colors duration-200">
        <div aria-hidden="true" className="glass-sheen" />
        {/* Apple Intelligence Subtle Iridescent Gradient Wash */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#007AFF]/[0.09] via-[#AF52DE]/[0.09] to-[#FF2D55]/[0.08] dark:from-[#0A84FF]/[0.14] dark:via-[#BF5AF2]/[0.14] dark:to-[#FF375F]/[0.12]"
        />

        <div className="relative z-10 space-y-3.5">
          {/* Header Row: Sparkles + Title | Tappable Goal Pill */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-gradient-to-br from-[#007AFF]/18 via-[#AF52DE]/18 to-[#34C759]/18 dark:from-[#0A84FF]/25 dark:via-[#BF5AF2]/25 dark:to-[#30D158]/25 text-[#AF52DE] dark:text-[#BF5AF2]">
                <Sparkles className="h-4 w-4" strokeWidth={2.1} />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white leading-tight whitespace-nowrap">
                  AI Insights
                </h2>
                <span
                  className={`mt-0.5 inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap ${
                    isGeminiSource
                      ? 'bg-[#AF52DE]/14 dark:bg-[#BF5AF2]/22 text-[#8944AB] dark:text-[#DA8FFF]'
                      : 'bg-black/[0.05] dark:bg-white/10 text-[#8E8E93] dark:text-[#98989D]'
                  }`}
                >
                  {isGeminiSource ? 'Gemini' : 'On-Device'}
                </span>
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              onClick={() => {
                hapticTap();
                playTap();
                onCycleWeightGoal();
              }}
              aria-label={`Switch objective, currently ${goalLabel}`}
              title="Tap to cycle between Lose Weight, Maintain, and Gain Weight"
              className="shrink-0 min-h-8 px-2.5 rounded-full bg-white/80 dark:bg-[#2C2C2E]/90 border border-black/[0.06] dark:border-white/12 text-[11px] font-semibold text-[#1C1C1E] dark:text-white whitespace-nowrap shadow-[0_1px_4px_rgba(0,0,0,0.04)] hover:border-[#007AFF]/40 dark:hover:border-[#0A84FF]/50 transition-colors"
            >
              <span className="text-[#8E8E93] dark:text-[#98989D] font-medium">
                Goal:{' '}
              </span>
              <span className="text-[#007AFF] dark:text-[#0A84FF]">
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

          {/* Footer: Source Summary + Smooth Refresh Button */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-black/[0.05] dark:border-white/[0.08]">
            <p className="text-[11px] text-[#8E8E93] dark:text-[#98989D] truncate">
              {hasGeminiKey
                ? isGeminiSource
                  ? 'Live Gemini analysis · 7-day window'
                  : 'Tap Refresh for live Gemini advice'
                : '7-day on-device pattern analysis'}
            </p>

            <motion.button
              type="button"
              disabled={isRefreshing || !report.hasEnoughData}
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              onClick={() => {
                hapticTap();
                playTap();
                onRefresh();
              }}
              className="shrink-0 inline-flex items-center gap-1.5 min-h-8 px-3 rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/18 dark:hover:bg-[#0A84FF]/28 disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
                strokeWidth={2.2}
              />
              <span>{hasGeminiKey ? 'Refresh AI Analysis' : 'Refresh'}</span>
            </motion.button>
          </div>
        </div>
      </div>
    </section>
  );
}
