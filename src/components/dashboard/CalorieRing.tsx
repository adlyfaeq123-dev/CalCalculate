import { motion } from 'framer-motion';
import type { CalorieStatus } from '../../types/nutrition';
import {
  formatEnergyNumber,
  toDisplayEnergy,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface CalorieRingProps {
  progress: number; // 0 to 100
  remaining: number;
  overBy: number;
  status: CalorieStatus;
  energyUnit: EnergyUnit;
  onToggleEnergyUnit?: () => void;
}

const APPLE_RING_PALETTE: Record<
  CalorieStatus,
  {
    trackClass: string;
    strokeColor: string;
    valueColor: string;
    labelColor: string;
  }
> = {
  'on-track': {
    trackClass: 'stroke-[#143A2C]/12 dark:stroke-white/[0.08]',
    strokeColor: 'var(--ring-green-start)',
    valueColor: 'text-[#143A2C] dark:text-[#F5F5F7]',
    labelColor: 'text-[#5C7267] dark:text-[#8E8E93]',
  },
  approaching: {
    trackClass: 'stroke-[#E11D74]/16 dark:stroke-[#F97316]/16',
    strokeColor: 'var(--ring-orange-start)',
    valueColor: 'text-[#143A2C] dark:text-[#F5F5F7]',
    labelColor: 'text-[#E11D74] dark:text-[#F97316]',
  },
  exceeded: {
    trackClass: 'stroke-[#DC2626]/16 dark:stroke-[#EF4444]/16',
    strokeColor: 'var(--ring-red-start)',
    valueColor: 'text-[#DC2626] dark:text-[#EF4444]',
    labelColor: 'text-[#DC2626] dark:text-[#EF4444]',
  },
};

export function CalorieRing({
  progress,
  remaining,
  overBy,
  status,
  energyUnit,
  onToggleEnergyUnit,
}: CalorieRingProps) {
  const size = 192;
  const strokeWidth = 16;
  const radius = (size - strokeWidth) / 2 - 4;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.min(Math.max(progress, 0), 100);
  const dashOffset = circumference * (1 - clampedProgress / 100);
  const palette = APPLE_RING_PALETTE[status];
  const isExceeded = status === 'exceeded';
  const rawMetric = isExceeded ? overBy : remaining;
  const displayMetricNum = Math.abs(toDisplayEnergy(rawMetric, energyUnit));
  const formattedMetric = formatEnergyNumber(rawMetric, energyUnit);
  const valueSizeClass =
    displayMetricNum >= 10000 ? 'text-[30px]' : 'text-[36px]';

  return (
    <div className="relative flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90 overflow-visible"
        role="img"
        aria-label={
          isExceeded
            ? `${formattedMetric} ${energyUnit} over daily goal`
            : `${formattedMetric} ${energyUnit} remaining`
        }
      >
        {/* Crisp flat background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={`transition-colors duration-200 ${palette.trackClass}`}
        />

        {/* Crisp flat progress arc */}
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>

      {/* Center metric with rolling AnimatedNumber */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
        <AnimatedNumber
          value={displayMetricNum}
          className={`font-display ${valueSizeClass} font-bold tracking-[-0.03em] leading-none whitespace-nowrap ${palette.valueColor}`}
        />
        {onToggleEnergyUnit ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            onClick={() => {
              hapticTap();
              playTap();
              onToggleEnergyUnit();
            }}
            aria-label={`Switch energy unit from ${energyUnit} to ${energyUnit === 'kcal' ? 'kJ' : 'kcal'}`}
            title="Tap to switch between kcal and kJ"
            className={`mt-1 px-2 py-0.5 rounded-full text-[13px] font-medium tracking-[-0.01em] hover:bg-black/[0.04] dark:hover:bg-white/[0.08] transition-colors ${palette.labelColor}`}
          >
            {isExceeded ? `${energyUnit} over` : `${energyUnit} remaining`}
          </motion.button>
        ) : (
          <span
            className={`text-[13px] font-medium tracking-[-0.01em] mt-1 ${palette.labelColor}`}
          >
            {isExceeded ? `${energyUnit} over` : `${energyUnit} remaining`}
          </span>
        )}
      </div>
    </div>
  );
}
