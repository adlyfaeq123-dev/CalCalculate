import { motion } from 'framer-motion';
import { ChevronRight, Sparkles, X } from 'lucide-react';
import type { NutritionInsight } from '../../utils/aiInsightsEngine';
import { hapticLight, hapticTap } from '../../utils/haptics';

interface DailyInsightPillProps {
  insight: NutritionInsight;
  onOpenInsights: () => void;
  onDismiss: () => void;
}

const TONE_ACCENT = {
  positive: 'text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/14 dark:bg-[#3B82F6]/20',
  opportunity: 'text-[#EA580C] dark:text-[#FB923C] bg-[#F97316]/14 dark:bg-[#F97316]/20',
  pattern: 'text-[#2563EB] dark:text-[#60A5FA] bg-[#2563EB]/14 dark:bg-[#3B82F6]/20',
};

export function DailyInsightPill({
  insight,
  onOpenInsights,
  onDismiss,
}: DailyInsightPillProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, height: 0, scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      className="rounded-2xl p-[1px] ai-iridescent-border"
    >
      <div className="glass-card rounded-[15px] flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 overflow-hidden">
        <button
          type="button"
          onClick={() => {
            hapticTap();
            onOpenInsights();
          }}
          className="flex-1 min-w-0 min-h-9 flex items-center gap-2 text-left active:opacity-70 transition"
        >
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${TONE_ACCENT[insight.tone]}`}
          >
            <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} />
          </span>
          <span className="flex-1 min-w-0 text-[13px] text-[#1C1C1E] dark:text-white truncate">
            <span className="font-semibold">Daily Insight:</span>{' '}
            <span className="text-[#3A3A3C] dark:text-[#EBEBF5]/85">
              {insight.title}
            </span>
          </span>
          <ChevronRight
            className="h-4 w-4 shrink-0 text-[#8E8E93] dark:text-[#98989D]"
            strokeWidth={2.1}
          />
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            hapticLight();
            onDismiss();
          }}
          aria-label="Dismiss daily insight"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#8E8E93] dark:text-[#98989D] hover:bg-black/[0.05] dark:hover:bg-white/10 active:scale-90 transition"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.3} />
        </button>
      </div>
    </motion.div>
  );
}
