import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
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

const WIDGET_RING_STYLE: Record<
  CalorieStatus,
  {
    trackClass: string;
    strokeColor: string;
    accentText: string;
    valueColor: string;
    labelColor: string;
  }
> = {
  'on-track': {
    trackClass: 'stroke-[#143A2C]/12 dark:stroke-white/[0.08]',
    strokeColor: 'var(--ring-green-start)',
    accentText: 'text-[#E11D74] dark:text-[#F97316]',
    valueColor: 'text-[#143A2C] dark:text-[#F5F5F7]',
    labelColor: 'text-[#5C7267] dark:text-[#8E8E93]',
  },
  approaching: {
    trackClass: 'stroke-[#E11D74]/16 dark:stroke-[#F97316]/16',
    strokeColor: 'var(--ring-orange-start)',
    accentText: 'text-[#E11D74] dark:text-[#F97316]',
    valueColor: 'text-[#143A2C] dark:text-[#F5F5F7]',
    labelColor: 'text-[#E11D74] dark:text-[#F97316]',
  },
  exceeded: {
    trackClass: 'stroke-[#DC2626]/16 dark:stroke-[#EF4444]/16',
    strokeColor: 'var(--ring-red-start)',
    accentText: 'text-[#DC2626] dark:text-[#EF4444]',
    valueColor: 'text-[#DC2626] dark:text-[#EF4444]',
    labelColor: 'text-[#DC2626] dark:text-[#EF4444]',
  },
};

const QUICK_TAP = { duration: 0.14 };

export function WidgetDashboard({
  summary,
  energyUnit,
  currentWaterMl,
  waterGoalMl,
  onOpenFoodLogger,
  onEditCalorieGoal,
  onAdjustWater,
}: WidgetDashboardProps) {
  const [bubbleBurstKey, setBubbleBurstKey] = useState(0);
  const [floatingBadges, setFloatingBadges] = useState<FloatingBadge[]>([]);
  const badgeCounterRef = useRef(0);
  const badgeTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of badgeTimersRef.current) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  const ringStyle = WIDGET_RING_STYLE[summary.status];
  const isExceeded = summary.status === 'exceeded';
  const rawMetric = isExceeded ? summary.overBy : summary.remaining;
  const displayMetricNum = Math.abs(toDisplayEnergy(rawMetric, energyUnit));
  const formattedMetric = formatEnergyNumber(rawMetric, energyUnit);
  const formattedTaken = formatEnergyNumber(summary.taken, energyUnit);
  const formattedGoal = formatEnergyNumber(summary.goal, energyUnit);

  const ringSize = 114;
  const ringStroke = 9.5;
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
    } else {
      hapticTap();
      playWaterDrop();
    }

    setBubbleBurstKey((k) => k + 1);
    badgeCounterRef.current += 1;
    const id = badgeCounterRef.current;
    setFloatingBadges((prev) => [...prev.slice(-3), { id, amount: 250 }]);
    const t = window.setTimeout(() => {
      setFloatingBadges((prev) => prev.filter((b) => b.id !== id));
    }, 680);
    badgeTimersRef.current.push(t);
  };

  const macroPills = [
    {
      id: 'protein',
      label: 'Protein',
      taken: summary.macros.taken.protein,
      target: summary.macros.targets.protein,
      dotClass: 'bg-[#143A2C] dark:bg-[#2563EB]',
      labelClass: 'text-[#143A2C] dark:text-[#F5F5F7]',
      barClass: 'bg-[#143A2C] dark:bg-[#2563EB]',
    },
    {
      id: 'carbs',
      label: 'Carbs',
      taken: summary.macros.taken.carbs,
      target: summary.macros.targets.carbs,
      dotClass: 'bg-[#E11D74] dark:bg-[#F97316]',
      labelClass: 'text-[#143A2C] dark:text-[#F5F5F7]',
      barClass: 'bg-[#E11D74] dark:bg-[#F97316]',
    },
    {
      id: 'fat',
      label: 'Fat',
      taken: summary.macros.taken.fat,
      target: summary.macros.targets.fat,
      dotClass: 'bg-[#5C7267] dark:bg-[#8E8E93]',
      labelClass: 'text-[#143A2C] dark:text-[#F5F5F7]',
      barClass: 'bg-[#5C7267] dark:bg-[#8E8E93]',
    },
  ];

  return (
    <section aria-label="Daily widget dashboard" className="space-y-3">
      {/* 2-Column Tactile Widget Grid */}
      <div className="grid grid-cols-2 gap-3 items-stretch">
        {/* Left Widget: Flat Solid Calorie Ring */}
        <motion.article
          whileTap={{ scale: 0.98 }}
          transition={QUICK_TAP}
          className="relative glass-card rounded-2xl p-3.5 overflow-hidden flex flex-col justify-between min-h-[212px] transition-colors duration-200"
        >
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
            className="absolute inset-0 z-10 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-accent)]/40"
          />

          {/* Top Row: Label + Edit Goal */}
          <div className="relative z-20 flex items-center justify-between gap-1 pointer-events-none">
            <div className="flex items-center gap-1 min-w-0">
              <Flame
                className={`h-3.5 w-3.5 shrink-0 ${ringStyle.accentText}`}
                strokeWidth={2.2}
              />
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C7267] dark:text-[#8E8E93] truncate">
                Calories
              </span>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={QUICK_TAP}
              onClick={(event) => {
                event.stopPropagation();
                hapticTap();
                playTap();
                onEditCalorieGoal();
              }}
              aria-label={`Edit daily calorie goal, currently ${formatEnergy(summary.goal, energyUnit)}`}
              title="Edit calorie goal"
              className="pointer-events-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#143A2C]/[0.06] dark:bg-white/[0.06] text-[#5C7267] dark:text-[#8E8E93] hover:text-[#143A2C] dark:hover:text-[#F5F5F7] transition-colors"
            >
              <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
            </motion.button>
          </div>

          {/* Center: Crisp Solid Ring */}
          <div className="relative z-10 pointer-events-none flex items-center justify-center my-1.5">
            <svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              className="-rotate-90 overflow-visible"
              role="img"
              aria-hidden="true"
            >
              <circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                strokeWidth={ringStroke}
                className={`transition-colors duration-200 ${ringStyle.trackClass}`}
              />

              <motion.circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={ringRadius}
                fill="none"
                stroke={ringStyle.strokeColor}
                strokeWidth={ringStroke}
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                initial={{ strokeDashoffset: ringCircumference }}
                animate={{ strokeDashoffset: ringDashOffset }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
              <AnimatedNumber
                value={displayMetricNum}
                className={`font-display ${ringValueSizeClass} font-semibold tracking-tight leading-none whitespace-nowrap ${ringStyle.valueColor}`}
              />
              <span
                className={`mt-1 text-[10.5px] font-medium leading-none whitespace-nowrap ${ringStyle.labelColor}`}
              >
                {isExceeded ? `${energyUnit} over` : `${energyUnit} left`}
              </span>
            </div>
          </div>

          {/* Bottom Caption */}
          <div className="relative z-10 pointer-events-none text-center pt-0.5">
            <p className="text-[11px] font-medium tabular-nums leading-tight text-[#5C7267] dark:text-[#8E8E93] truncate">
              <span className="font-semibold text-[#143A2C] dark:text-[#F5F5F7]">
                {formattedTaken}
              </span>{' '}
              / {formattedGoal} {energyUnit}
            </p>
            <p className="mt-0.5 text-[10px] font-medium text-[#5C7267]/80 dark:text-[#8E8E93]/80 truncate">
              Tap to log meal
            </p>
          </div>
        </motion.article>

        {/* Right Widget: Interactive Water Bottle */}
        <article className="relative glass-card rounded-2xl p-3.5 overflow-hidden flex flex-col justify-between min-h-[212px] transition-colors duration-200">
          {/* Top Row */}
          <div className="relative z-10 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1 min-w-0">
              {isWaterGoalReached ? (
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#E11D74]/14 dark:bg-[#F97316]/18 text-[#E11D74] dark:text-[#F97316]">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              ) : (
                <Droplets
                  className="h-3.5 w-3.5 shrink-0 text-[#143A2C] dark:text-[#2563EB]"
                  strokeWidth={2.2}
                />
              )}
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#5C7267] dark:text-[#8E8E93] truncate">
                Water
              </span>
            </div>

            <span
              className={`text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                isWaterGoalReached
                  ? 'text-[#E11D74] dark:text-[#F97316]'
                  : 'text-[#143A2C] dark:text-[#2563EB]'
              }`}
            >
              {isWaterGoalReached ? '100%' : `${Math.round(waterPercent)}%`}
            </span>
          </div>

          {/* Center Bottle */}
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

          {/* Bottom Readout + Flat Solid Secondary Action Button */}
          <div className="relative z-10 space-y-1.5">
            <p className="text-center text-[11px] font-medium tabular-nums leading-tight text-[#5C7267] dark:text-[#8E8E93] truncate">
              <AnimatedNumber
                value={safeCurrentWater}
                className="font-semibold text-[#143A2C] dark:text-[#F5F5F7]"
              />{' '}
              / {safeWaterGoal.toLocaleString('en-US')} ml
            </p>

            <motion.button
              type="button"
              whileTap={{ scale: 0.98 }}
              transition={QUICK_TAP}
              onClick={handleQuickAddWater}
              aria-label="Add 250 ml of water"
              className="w-full min-h-8 rounded-xl inline-flex items-center justify-center gap-1 px-2 text-[12px] font-semibold tabular-nums whitespace-nowrap bg-[#143A2C] dark:bg-[#2563EB] text-white active:opacity-90 transition-opacity"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} />
              <span>250 ml</span>
            </motion.button>
          </div>
        </article>
      </div>

      {/* Grouped 3-Column Macro Bar Container (Internal Hairline Dividers) */}
      <div
        aria-label="Daily macronutrients"
        className="glass-card rounded-2xl grid grid-cols-3 divide-x divide-[#143A2C]/10 dark:divide-white/[0.08] overflow-hidden"
      >
        {macroPills.map((macro) => {
          const percent =
            macro.target > 0
              ? Math.min(Math.max((macro.taken / macro.target) * 100, 0), 100)
              : 0;

          return (
            <div key={macro.id} className="px-3 py-2.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${macro.dotClass}`}
                />
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#5C7267] dark:text-[#8E8E93] truncate">
                  {macro.label}
                </span>
              </div>

              <p className="mt-1 text-[12px] tabular-nums leading-tight whitespace-nowrap truncate">
                <AnimatedNumber
                  value={macro.taken}
                  format={(val) => `${Math.round(val)}`}
                  className={`font-semibold tracking-tight ${macro.labelClass}`}
                />
                <span className="text-[#5C7267] dark:text-[#8E8E93]">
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
                className="mt-2 h-1.5 w-full rounded-full bg-[#143A2C]/10 dark:bg-white/[0.08] overflow-hidden"
              >
                <motion.div
                  initial={false}
                  animate={{ width: `${percent}%` }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className={`h-full rounded-full ${macro.barClass}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
