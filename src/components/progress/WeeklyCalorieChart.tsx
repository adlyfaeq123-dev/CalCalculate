import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  formatEnergy,
  toDisplayEnergy,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import type { DailyProgressPoint } from '../../utils/progress';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface WeeklyCalorieChartProps {
  points: DailyProgressPoint[];
  sevenDayAverage: number;
  dailyGoal: number;
  energyUnit: EnergyUnit;
}

const CHART_CONTAINER_VARIANTS = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.045,
    },
  },
};

export function WeeklyCalorieChart({
  points,
  sevenDayAverage,
  dailyGoal,
  energyUnit,
}: WeeklyCalorieChartProps) {
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const selectedPoint =
    points.find((point) => point.dateKey === selectedDateKey) ?? null;

  const maxCalories = points.reduce(
    (max, point) => Math.max(max, point.calories),
    0
  );
  const chartMax =
    Math.ceil(Math.max(dailyGoal * 1.22, maxCalories * 1.12, 1000) / 100) * 100;
  const goalLinePercent = Math.min(Math.max((dailyGoal / chartMax) * 100, 8), 94);

  const displayedEnergyValue = Math.abs(
    toDisplayEnergy(
      selectedPoint ? selectedPoint.calories : sevenDayAverage,
      energyUnit
    )
  );

  const handleToggleBar = (dateKey: string) => {
    hapticTap();
    playTap();
    setSelectedDateKey((prev) => (prev === dateKey ? null : dateKey));
  };

  const renderStatusBadge = () => {
    if (!selectedPoint) {
      return (
        <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] whitespace-nowrap">
          Tap a bar
        </span>
      );
    }

    if (!selectedPoint.hasLogs) {
      return (
        <span className="inline-flex items-center rounded-full bg-black/[0.05] dark:bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#8E8E93] dark:text-[#98989D] whitespace-nowrap">
          No Logs
        </span>
      );
    }

    if (selectedPoint.withinGoal) {
      return (
        <span className="inline-flex items-center rounded-md bg-[#143A2C]/10 dark:bg-[#2563EB]/18 px-2 py-0.5 text-[11px] font-semibold text-[#143A2C] dark:text-[#60A5FA] whitespace-nowrap">
          Within Goal
        </span>
      );
    }

    return (
      <span className="inline-flex items-center rounded-md bg-[#E11D74]/12 dark:bg-[#F97316]/18 px-2 py-0.5 text-[11px] font-semibold text-[#E11D74] dark:text-[#F97316] whitespace-nowrap">
        Over Goal
      </span>
    );
  };

  return (
    <section
      aria-label="7-day calorie chart"
      onClick={() => {
        if (selectedDateKey) setSelectedDateKey(null);
      }}
      className="glass-card rounded-2xl p-5 overflow-hidden transition-colors duration-200"
    >
      <div>
        {/* Dynamic Highlight Header */}
        <div className="flex items-start justify-between gap-2 mb-5">
          <div className="min-w-0">
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.06em] leading-tight transition-colors ${
                selectedPoint
                  ? 'text-[#143A2C] dark:text-[#2563EB]'
                  : 'text-[#5C7267] dark:text-[#8E8E93]'
              }`}
            >
              {selectedPoint ? selectedPoint.inspectLabel : '7-Day Average'}
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <AnimatedNumber
                value={displayedEnergyValue}
                className="font-display text-[32px] font-semibold tracking-tight text-[#143A2C] dark:text-[#F5F5F7] whitespace-nowrap leading-none"
              />
              <span className="text-[15px] font-medium text-[#5C7267] dark:text-[#8E8E93]">
                {energyUnit}
              </span>
            </div>
          </div>

          <div className="pt-0.5 shrink-0">{renderStatusBadge()}</div>
        </div>

        {/* Chart Plot Area — shared coordinate box for gridlines, goal line, and bars */}
        <div className="pt-5">
          <div className="relative h-40">
            {/* Subtle Horizontal Background Gridlines */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col justify-between"
            >
              <div className="border-t border-[#143A2C]/[0.06] dark:border-white/[0.06]" />
              <div className="border-t border-[#143A2C]/[0.06] dark:border-white/[0.06]" />
              <div className="border-t border-[#143A2C]/[0.1] dark:border-white/[0.1]" />
            </div>

            {/* Daily Goal Dashed Reference Line */}
            <div
              aria-hidden="true"
              style={{ bottom: `${goalLinePercent}%` }}
              className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
            >
              <div className="w-full border-t border-dashed border-[#5C7267]/55 dark:border-white/25" />
            </div>
            <span
              aria-hidden="true"
              style={{ bottom: `calc(${goalLinePercent}% + 5px)` }}
              className="pointer-events-none absolute left-0 z-30 rounded px-1.5 py-0.5 bg-[#FFFDF9] dark:bg-[#111215] text-[10px] font-semibold text-[#5C7267] dark:text-[#8E8E93] tabular-nums whitespace-nowrap"
            >
              Goal: {formatEnergy(dailyGoal, energyUnit)}
            </span>

            {/* 7-Day Staggered Interactive Bars */}
            <motion.div
              variants={CHART_CONTAINER_VARIANTS}
              initial="hidden"
              animate="show"
              className="relative z-20 grid grid-cols-7 gap-2 h-full items-end"
            >
              {points.map((point) => {
                const isSelected = selectedDateKey === point.dateKey;
                const isDimmed = selectedDateKey !== null && !isSelected;

                const heightPercent =
                  point.calories > 0
                    ? Math.max((point.calories / chartMax) * 100, 7)
                    : 0;

                let barColorClass = 'bg-[#143A2C]/[0.08] dark:bg-white/[0.08]';
                const selectedRingClass =
                  'ring-2 ring-[#143A2C] dark:ring-[#F5F5F7] ring-offset-2 ring-offset-[#FFFDF9] dark:ring-offset-[#111215]';
                if (point.calories > 0) {
                  barColorClass = point.withinGoal
                    ? 'bg-[#143A2C] dark:bg-[#2563EB]'
                    : 'bg-[#E11D74] dark:bg-[#F97316]';
                }

                return (
                  <button
                    key={point.dateKey}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleToggleBar(point.dateKey);
                    }}
                    aria-pressed={isSelected}
                    aria-label={`${point.inspectLabel}: ${formatEnergy(point.calories, energyUnit)}`}
                    className="group relative flex h-full w-full flex-col items-center justify-end focus:outline-none"
                  >
                    <motion.div
                      variants={{
                        hidden: {
                          height: '4px',
                          opacity: 0.4,
                        },
                        show: {
                          height:
                            point.calories > 0 ? `${heightPercent}%` : '6px',
                          opacity: isDimmed ? 0.3 : 1,
                        },
                      }}
                      animate={{
                        height:
                          point.calories > 0 ? `${heightPercent}%` : '6px',
                        opacity: isDimmed ? 0.3 : 1,
                      }}
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: 'bottom center' }}
                      className={`relative w-full max-w-[26px] rounded-t-md ${barColorClass} ${
                        isSelected ? selectedRingClass : ''
                      }`}
                    />
                  </button>
                );
              })}
            </motion.div>
          </div>
        </div>

        {/* Bottom Weekday Labels */}
        <div className="mt-2.5 grid grid-cols-7 gap-2">
          {points.map((point) => {
            const isSelected = selectedDateKey === point.dateKey;
            return (
              <motion.button
                key={point.dateKey}
                type="button"
                whileTap={{ scale: 0.96 }}
                transition={{ duration: 0.14 }}
                onClick={(event) => {
                  event.stopPropagation();
                  handleToggleBar(point.dateKey);
                }}
                className={`min-h-7 flex items-center justify-center rounded-md text-[11px] font-semibold transition-colors ${
                  isSelected
                    ? 'text-[#143A2C] dark:text-[#60A5FA] bg-[#143A2C]/10 dark:bg-[#2563EB]/20'
                    : point.isToday
                      ? 'text-[#143A2C] dark:text-[#F5F5F7]'
                      : 'text-[#5C7267] dark:text-[#8E8E93]'
                }`}
              >
                {point.weekdayInitial}
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
