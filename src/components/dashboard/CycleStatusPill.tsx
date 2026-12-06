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
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.14 }}
      onClick={() => {
        hapticTap();
        playTap();
        onOpenCycleTracker();
      }}
      aria-label={`Cycle status: ${prediction.summaryPillText}. Tap to open Cycle Tracker`}
      className="w-full glass-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left overflow-hidden transition-colors duration-200"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <CalendarHeart
          className={`h-4 w-4 shrink-0 ${
            isFocal
              ? 'text-[#E11D74] dark:text-[#F97316]'
              : 'text-[#143A2C] dark:text-[#2563EB]'
          }`}
          strokeWidth={2}
        />

        <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#143A2C] dark:text-[#F5F5F7] truncate">
          {prediction.summaryPillText}
        </span>
      </div>

      <ChevronRight
        className="h-4 w-4 shrink-0 text-[#5C7267] dark:text-[#8E8E93]"
        strokeWidth={2}
      />
    </motion.button>
  );
}
