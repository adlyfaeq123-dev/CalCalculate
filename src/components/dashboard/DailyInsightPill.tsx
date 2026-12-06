import { motion } from 'framer-motion';
import { ChevronRight, X } from 'lucide-react';
import type { NutritionInsight } from '../../utils/aiInsightsEngine';
import { hapticLight, hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';

interface DailyInsightPillProps {
  insight: NutritionInsight;
  onOpenInsights: () => void;
  onDismiss: () => void;
}

const TONE_DOT = {
  positive: 'bg-[#143A2C] dark:bg-[#2563EB]',
  opportunity: 'bg-[#E11D74] dark:bg-[#F97316]',
  pattern: 'bg-[#143A2C] dark:bg-[#2563EB]',
};

export function DailyInsightPill({
  insight,
  onOpenInsights,
  onDismiss,
}: DailyInsightPillProps) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
      className="glass-card rounded-2xl flex items-center gap-1.5 pl-3.5 pr-1.5 py-1.5 overflow-hidden"
    >
      <button
        type="button"
        onClick={() => {
          hapticTap();
          playTap();
          onOpenInsights();
        }}
        className="flex-1 min-w-0 min-h-9 flex items-center gap-2.5 text-left active:opacity-75 transition-opacity"
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 shrink-0 rounded-full ${TONE_DOT[insight.tone]}`}
        />
        <span className="flex-1 min-w-0 text-[13px] text-[#143A2C] dark:text-[#F5F5F7] truncate">
          <span className="font-semibold">Insight:</span>{' '}
          <span className="text-[#5C7267] dark:text-[#8E8E93]">
            {insight.title}
          </span>
        </span>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-[#5C7267] dark:text-[#8E8E93]"
          strokeWidth={2}
        />
      </button>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          hapticLight();
          playTap();
          onDismiss();
        }}
        aria-label="Dismiss daily insight"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5C7267] dark:text-[#8E8E93] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
      >
        <X className="h-3.5 w-3.5" strokeWidth={2.2} />
      </button>
    </motion.div>
  );
}
