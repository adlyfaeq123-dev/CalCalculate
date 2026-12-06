import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Droplets, Flame, Pencil, Plus } from 'lucide-react';
import type { CalorieStatus, CalorieSummary } from '../../types/nutrition';
import {
  formatEnergy,
  formatEnergyNumber,
  toDisplayEnergy,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticSuccess, hapticTap } from '../../utils/haptics';
import {
  playGoalReached,
  playTap,
  playWaterDrop,
} from '../../utils/soundEffects';
import { MIN_WATER_GOAL } from '../../utils/storage';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { WaterBottleVisual } from './WaterBottleVisual';

interface WidgetDashboardProps {
  summary: CalorieSummary;
  energyUnit: EnergyUnit;
  currentWaterMl: number;
  waterGoalMl: number;
  onOpenFoodLogger: () => void;
  onEditCalorieGoal: () => void;
  onAdjustWater: (deltaMl: number) => void;
}

interface FloatingBadge {
  id: number;
  amount: 250 | 500;
}

const WIDGET_RING_PALETTE: Record<
  CalorieStatus,
  {
    trackClass: string;
    gradStart: string;
    gradEnd: string;
    glowFilter: string;
    accentText: string;
    valueColor: string;
    labelColor: string;
    ambientTint: string;
  }
> = {
  'on-track': {
    trackClass: 'stroke-[#143A2C]/12 dark:stroke-white/[0.08]',
    gradStart: 'var(--ring-green-start)',
    gradEnd: 'var(--ring-green-end)',
    glowFilter: 'drop-shadow(0 0 8px rgba(var(--app-cta-rgb), 0.38))',
    accentText: 'text-[#EC4899] dark:text-[#F97316]',
    valueColor: 'text-[#143A2C] dark:text-white',
    labelColor: 'text-[#4A6358] dark:text-[#94A3B8]',
    ambientTint:
      'from-[#1B4332]/[0.06] via-transparent to-[#EC4899]/[0.05] dark:from-[#2563EB]/[0.12] dark:to-[#F97316]/[0.07]',
  },
  approaching: {
    trackClass: 'stroke-[#EC4899]/16 dark:stroke-[#F97316]/16',
    gradStart: 'var(--ring-orange-start)',
    gradEnd: 'var(--ring-orange-end)',
    glowFilter: 'drop-shadow(0 0 9px rgba(var(--app-cta-rgb), 0.48))',
    accentText: 'text-[#EC4899] dark:text-[#F97316]',
    valueColor: 'text-[#143A2C] dark:text-white',
    labelColor: 'text-[#EC4899] dark:text-[#FB923C]',
    ambientTint:
      'from-[#EC4899]/[0.08] via-transparent to-transparent dark:from-[#F97316]/[0.13]',
  },
  exceeded: {
    trackClass: 'stroke-[#DC2626]/16 dark:stroke-[#EF4444]/16',
    gradStart: 'var(--ring-red-start)',
    gradEnd: 'var(--ring-red-end)',
    glowFilter: 'drop-shadow(0 0 10px rgba(239, 68, 68, 0.48))',
    accentText: 'text-[#DC2626] dark:text-[#F87171]',
    valueColor: 'text-[#DC2626] dark:text-[#F87171]',
    labelColor: 'text-[#DC2626] dark:text-[#F87171]',
    ambientTint:
      'from-[#EF4444]/[0.08] via-transparent to-transparent dark:from-[#EF4444]/[0.12]',
  },
};

const SPRING_TAP = { type: 'spring' as const, stiffness: 460, damping: 26 };

export function WidgetDashboard({
  summary,
  energyUnit,
  currentWaterMl,
  waterGoalMl,
  onOpenFoodLogger,
  onEditCalorieGoal,
  onAdjustWater,
}: WidgetDashboardProps) {
  const ringGradId = useId();
  const [bubbleBurstKey, setBubbleBurstKey] = useState(0);
  const [celebratingWater, setCelebratingWater] = useState(false);
  const [floatingBadges, setFloatingBadges] = useState<FloatingBadge[]>([]);
  const badgeCounterRef = useRef(0);
  const celebrateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current) {
        window.clearTimeout(celebrateTimerRef.current);
      }
    };
  }, []);

  // Calorie Ring math
  const palette = WIDGET_RING_PALETTE[summary.status];
  const isExceeded = summary.status === 'exceeded';
  const rawMetric = isExceeded ? summary.overBy : summary.remaining;
  const displayMetricNum = Math.abs(toDisplayEnergy(rawMetric, energyUnit));
  const formattedMetric = formatEnergyNumber(rawMetric, energyUnit);
  const formattedTaken = formatEnergyNumber(summary.taken, energyUnit);
  const formattedGoal = formatEnergyNumber(summary.goal, energyUnit);

  const ringSize = 114;
  const ringStroke = 10;
  const ringRadius = (ringSize - ringStroke) / 2 - 3;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const clampedRingProgress = Math.min(Math.max(summary.ringProgress, 0), 100);
  const ringDashOffset = ringCircumference * (1 - clampedRingProgress / 100);

  const ringValueSizeClass =
    displayMetricNum >= 10000
      ? 'text-[18px]'
      : displayMetricNum >= 1000
        ? 'text-[22px]'
        : 'text-[24px]';

  // Water math
  const safeCurrentWater =
    Number.isFinite(currentWaterMl) && currentWaterMl >= 0
      ? Math.round(currentWaterMl)
      : 0;
  const safeWaterGoal = Number.isFinite(waterGoalMl)
    ? Math.max(Math.round(waterGoalMl), MIN_WATER_GOAL)
    : 2000;
  const waterPercent = Math.min(
    Math.max((safeCurrentWater / safeWaterGoal) * 100, 0),
    100
  );
  const isWaterGoalReached = safeCurrentWater >= safeWaterGoal;

  const handleQuickAddWater = () => {
    const nextMl = safeCurrentWater + 250;
    const crossedGoal = !isWaterGoalReached && nextMl >= safeWaterGoal;

    onAdjustWater(250);

    if (crossedGoal) {
      hapticSuccess();
      playGoalReached();
      setCelebratingWater(true);
      if (celebrateTimerRef.current) {
        window.clearTimeout(celebrateTimerRef.current);
      }
      celebrateTimerRef.current = window.setTimeout(() => {
        setCelebratingWater(false);
      }, 900);
    } else {
      hapticTap();
      playWaterDrop();
    }

    setBubbleBurstKey((k) => k + 1);
    badgeCounterRef.current += 1;
    const id = badgeCounterRef.current;
    setFloatingBadges((prev) => [...prev.slice(-3), { id, amount: 250 }]);
    window.setTimeout(() => {
      setFloatingBadges((prev) => prev.filter((b) => b.id !== id));
    }, 680);
  };

  // Macro Pills data — Light: Forest Green / Vibrant Pink / Soft Sage · Dark: Electric Blue / Vibrant Orange / Cool Slate
  const macroPills = [
    {
      id: 'protein',
      label: 'Protein',
      taken: summary.macros.taken.protein,
      target: summary.macros.targets.protein,
      dotClass: 'bg-[#1B4332] dark:bg-[#3B82F6]',
      labelClass: 'text-[#143A2C] dark:text-[#60A5FA]',
      barClass:
        'bg-gradient-to-r from-[#2D6A4F] to-[#1B4332] dark:from-[#2563EB] dark:to-[#60A5FA] shadow-[0_0_6px_rgba(27,67,50,0.3)] dark:shadow-[0_0_8px_rgba(59,130,246,0.45)]',
    },
    {
      id: 'carbs',
      label: 'Carbs',
      taken: summary.macros.taken.carbs,
      target: summary.macros.targets.carbs,
      dotClass: 'bg-[#EC4899] dark:bg-[#F97316]',
      labelClass: 'text-[#DB2777] dark:text-[#FB923C]',
      barClass:
        'bg-gradient-to-r from-[#EC4899] to-[#FF2D87] dark:from-[#F97316] dark:to-[#FB923C] shadow-[0_0_6px_rgba(236,72,153,0.35)] dark:shadow-[0_0_8px_rgba(249,115,22,0.45)]',
    },
    {
      id: 'fat',
      label: 'Fat',
      taken: summary.macros.taken.fat,
      target: summary.macros.targets.fat,
      dotClass: 'bg-[#52796F] dark:bg-[#94A3B8]',
      labelClass: 'text-[#4A6358] dark:text-[#94A3B8]',
      barClass:
        'bg-gradient-to-r from-[#52796F] to-[#3D5A52] dark:from-[#60A5FA]/80 dark:to-[#94A3B8] shadow-[0_0_5px_rgba(82,121,111,0.28)] dark:shadow-[0_0_6px_rgba(148,163,184,0.35)]',
    },
  ];

  return (
    <section aria-label="Daily widget dashboard" className="space-y-3">
      {/* 2-Column iOS Widget Grid */}
      <div className="grid grid-cols-2 gap-3 items-stretch">
        {/* Left Widget: Compact Calorie Ring */}
        <motion.article
          whileTap={{ scale: 0.975 }}
          transition={SPRING_TAP}
          className="relative glass-card rounded-[24px] p-3.5 overflow-hidden flex flex-col justify-between min-h-[214px] transition-colors duration-200"
        >
          <div aria-hidden="true" className="glass-sheen" />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${palette.ambientTint}`}
          />

          {/* Full-widget clickable overlay to open Food Logger without nesting buttons */}
          <button
            type="button"
            onClick={() => {
              hapticTap();
              playTap();
              onOpenFoodLogger();
            }}
            aria-label={`Open Food Logger. ${
              isExceeded
                ? `${formattedMetric} ${energyUnit} over goal`
                : `${formattedMetric} ${energyUnit} remaining`
            }, ${formattedTaken} of ${formattedGoal} ${energyUnit} taken`}
            className="absolute inset-0 z-10 rounded-[24px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]/50"
          />

          {/* Top Row: Title + Corner Goal Edit Button */}
          <div className="relative z-20 flex items-center justify-between gap-1 pointer-events-none">
            <div className="flex items-center gap-1 min-w-0">
              <Flame
                className={`h-3.5 w-3.5 shrink-0 ${palette.accentText}`}
                strokeWidth={2.2}
              />
              <span
                className={`text-[13px] font-semibold tracking-[-0.015em] truncate ${palette.accentText}`}
              >
                Calories
              </span>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              transition={SPRING_TAP}
              onClick={(event) => {
                event.stopPropagation();
                hapticTap();
                playTap();
                onEditCalorieGoal();
              }}
              aria-label={`Edit daily calorie goal, currently ${formatEnergy(summary.goal, energyUnit)}`}
              title="Edit calorie goal"
              className="pointer-events-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-black/[0.045] dark:bg-white/[0.08] text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2.1} />
            </motion.button>
          </div>

          {/* Center: Compact Animated Calorie Ring */}
          <div className="relative z-10 pointer-events-none flex items-center justify-center my-1.5">
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="-rotate-90 overflow-visible"
              role="img"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id={ringGradId}
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor={palette.gradStart} />
                  <stop offset="100%" stopColor={palette.gradEnd} />
                </linearGradient>
              </defs>

              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                strokeWidth={ringStroke}
                className={`transition-colors duration-200 ${palette.trackClass}`}
              />

              <motion.circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={`url(#${ringGradId})`}
                strokeWidth={ringStroke}
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                initial={{ strokeDashoffset: ringCircumference }}
                animate={{ strokeDashoffset: ringDashOffset }}
                transition={{
                  type: 'spring',
                  stiffness: 165,
                  damping: 22,
                  mass: 0.85,
                }}
                style={{ filter: palette.glowFilter }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              <AnimatedNumber
                value={displayMetricNum}
                className={`font-display ${ringValueSizeClass} font-bold tracking-[-0.03em] leading-none whitespace-nowrap ${palette.valueColor}`}
              />
              <span
                className={`mt-1 text-[10.5px] font-semibold tracking-[-0.01em] leading-none whitespace-nowrap ${palette.labelColor}`}
              >
                {isExceeded ? `${energyUnit} over` : `${energyUnit} left`}
              </span>
            </div>
          </div>

          {/* Bottom Caption: Taken / Goal */}
          <div className="relative z-10 pointer-events-none text-center pt-0.5">
            <p className="text-[11px] font-medium tabular-nums leading-tight text-[#4A6358] dark:text-[#98989D] truncate">
              <span className="font-semibold text-[#143A2C] dark:text-white">
                {formattedTaken}
              </span>{' '}
              / {formattedGoal} {energyUnit}
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-[#4A6358]/80 dark:text-[#98989D]/80 truncate">
              Tap to log meal
            </p>
          </div>
        </motion.article>

        {/* Right Widget: Interactive Filling Water Bottle */}
        <motion.article
          animate={
            celebratingWater
              ? {
                  scale: [1, 1.02, 1],
                  boxShadow: [
                    '0 0 0 0 rgba(59,130,246,0)',
                    '0 0 0 5px rgba(59,130,246,0.28)',
                    '0 0 0 0 rgba(59,130,246,0)',
                  ],
                }
              : {}
          }
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="relative glass-card rounded-[24px] p-3.5 overflow-hidden flex flex-col justify-between min-h-[214px] transition-colors duration-200"
        >
          <div aria-hidden="true" className="glass-sheen" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#1B4332]/[0.07] via-transparent to-[#2D6A4F]/[0.05] dark:from-[#2563EB]/[0.16] dark:to-[#3B82F6]/[0.08]"
          />

          {/* Top Row: Title + Percentage / Goal Met Badge */}
          <div className="relative z-10 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              <AnimatePresence mode="wait" initial={false}>
                {isWaterGoalReached ? (
                  <motion.span
                    key="widget-water-check"
                    initial={{ scale: 0.5, rotate: -25, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={SPRING_TAP}
                    className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#EC4899]/16 dark:bg-[#F97316]/24 text-[#EC4899] dark:text-[#FB923C]"
                  >
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="widget-water-drop"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="inline-flex shrink-0"
                  >
                    <Droplets
                      className="h-3.5 w-3.5 text-[#1B4332] dark:text-[#3B82F6]"
                      strokeWidth={2.2}
                    />
                  </motion.span>
                )}
              </AnimatePresence>
              <span className="text-[13px] font-semibold tracking-[-0.015em] truncate text-[#143A2C] dark:text-white">
                Water
              </span>
            </div>

            <span
              className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums whitespace-nowrap ${
                isWaterGoalReached
                  ? 'bg-[#EC4899]/14 dark:bg-[#F97316]/22 text-[#DB2777] dark:text-[#FB923C]'
                  : 'bg-[#1B4332]/12 dark:bg-[#3B82F6]/20 text-[#143A2C] dark:text-[#60A5FA]'
              }`}
            >
              {isWaterGoalReached ? '100%' : `${Math.round(waterPercent)}%`}
            </span>
          </div>

          {/* Center: Compact Interactive Frosted-Glass Water Bottle */}
          <div className="relative z-10 flex items-center justify-center my-0.5">
            <WaterBottleVisual
              size="compact"
              percent={waterPercent}
              isGoalReached={isWaterGoalReached}
              bubbleBurstKey={bubbleBurstKey}
              floatingBadges={floatingBadges}
              onQuickTap={handleQuickAddWater}
            />
          </div>

          {/* Bottom Readout + Quick +250 ml Pill Button */}
          <div className="relative z-10 space-y-1.5">
            <p className="text-center text-[11px] font-medium tabular-nums leading-tight text-[#4A6358] dark:text-[#94A3B8] truncate">
              <AnimatedNumber
                value={safeCurrentWater}
                className="font-semibold text-[#143A2C] dark:text-white"
              />{' '}
              / {safeWaterGoal.toLocaleString('en-US')} ml
            </p>

            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_TAP}
              onClick={handleQuickAddWater}
              aria-label="Add 250 ml of water"
              className="w-full min-h-8 rounded-full inline-flex items-center justify-center gap-1 px-2 text-[12px] font-semibold tabular-nums whitespace-nowrap bg-gradient-to-r from-[#2D6A4F] to-[#143A2C] dark:from-[#2563EB] dark:to-[#3B82F6] text-white shadow-[0_3px_12px_rgba(20,58,44,0.28),inset_0_1px_0_rgba(255,255,255,0.28)] dark:shadow-[0_3px_12px_rgba(37,99,235,0.36),inset_0_1px_0_rgba(255,255,255,0.34)] hover:brightness-110 transition"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
              <span>250 ml</span>
            </motion.button>
          </div>
        </motion.article>
      </div>

      {/* 3-Column Compact Macro Pills Strip */}
      <div
        aria-label="Daily macronutrients"
        className="grid grid-cols-3 gap-2"
      >
        {macroPills.map((macro, idx) => {
          const percent =
            macro.target > 0
              ? Math.min(Math.max((macro.taken / macro.target) * 100, 0), 100)
              : 0;

          return (
            <div
              key={macro.id}
              className="glass-card rounded-[16px] px-2.5 pt-2.5 pb-2 overflow-hidden min-w-0 transition-colors duration-200"
            >
              <div aria-hidden="true" className="glass-sheen" />
              <div className="relative z-10 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${macro.dotClass}`}
                    />
                    <span
                      className={`text-[11px] font-semibold tracking-[-0.01em] truncate ${macro.labelClass}`}
                    >
                      {macro.label}
                    </span>
                  </span>
                </div>

                <p className="mt-1 text-[11px] tabular-nums leading-tight whitespace-nowrap truncate">
                  <AnimatedNumber
                    value={macro.taken}
                    format={(val) => `${Math.round(val)}`}
                    className="font-bold text-[#143A2C] dark:text-white"
                  />
                  <span className="text-[#4A6358] dark:text-[#98989D]">
                    {' '}
                    / {macro.target}g
                  </span>
                </p>

                <div
                  role="progressbar"
                  aria-label={`${macro.label}: ${macro.taken}g of ${macro.target}g`}
                  aria-valuenow={macro.taken}
                  aria-valuemin={0}
                  aria-valuemax={macro.target}
                  className="mt-2 h-1.5 w-full rounded-full bg-[#143A2C]/[0.08] dark:bg-white/[0.1] overflow-hidden"
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percent}%` }}
                    transition={{
                      type: 'spring',
                      stiffness: 260,
                      damping: 28,
                      delay: idx * 0.05,
                    }}
                    className={`h-full rounded-full ${macro.barClass}`}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
