import { motion } from 'framer-motion';
import { CalendarHeart, ChevronRight } from 'lucide-react';
import type { CyclePredictionSummary } from '../../utils/cycleUtils';
import { hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';

interface CycleStatusPillProps {
  prediction: CyclePredictionSummary;
  onOpenCycleTracker: () => void;
}

export function CycleStatusPill({
  prediction,
  onOpenCycleTracker,
}: CycleStatusPillProps) {
  const isFocal =
    prediction.isPeriodToday ||
    (prediction.daysUntilNextPeriod !== null &&
      prediction.daysUntilNextPeriod >= 0 &&
      prediction.daysUntilNextPeriod <= 3);

  return (
    <motion.button
      type="button"
      layout
      whileTap={{ scale: 0.98 }}
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      onClick={() => {
        hapticTap();
        playTap();
        onOpenCycleTracker();
      }}
      aria-label={`Cycle status: ${prediction.summaryPillText}. Tap to open Cycle Tracker`}
      className="w-full glass-card rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 text-left overflow-hidden transition-colors duration-200 hover:brightness-[1.02]"
    >
      <div aria-hidden="true" className="glass-sheen" />

      <div className="relative z-10 flex items-center gap-2 min-w-0 flex-1">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
            isFocal
              ? 'bg-[#EC4899]/14 dark:bg-[#F97316]/20 text-[#DB2777] dark:text-[#FB923C]'
              : 'bg-[#1B4332]/12 dark:bg-[#3B82F6]/20 text-[#143A2C] dark:text-[#60A5FA]'
          }`}
        >
          <CalendarHeart className="h-3.5 w-3.5" strokeWidth={2.2} />
        </span>

        <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#143A2C] dark:text-white truncate">
          {prediction.summaryPillText}
        </span>
      </div>

      <ChevronRight
        className="relative z-10 h-4 w-4 shrink-0 text-[#4A6358] dark:text-[#94A3B8]"
        strokeWidth={2.1}
      />
    </motion.button>
  );
}
