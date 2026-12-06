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
        <span className="inline-flex items-center rounded-full bg-[#34C759]/14 dark:bg-[#30D158]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#248A3D] dark:text-[#30D158] whitespace-nowrap">
          Within Goal
        </span>
      );
    }

    return (
      <span className="inline-flex items-center rounded-full bg-[#FF3B30]/14 dark:bg-[#FF453A]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#D70015] dark:text-[#FF453A] whitespace-nowrap">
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
      <div aria-hidden="true" className="glass-sheen" />

      <div className="relative z-10">
        {/* Dynamic Apple Health Highlight Header */}
        <div className="flex items-start justify-between gap-2 mb-5">
          <div className="min-w-0">
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.04em] leading-tight transition-colors ${
                selectedPoint
                  ? 'text-[#007AFF] dark:text-[#0A84FF]'
                  : 'text-[#8E8E93] dark:text-[#98989D]'
              }`}
            >
              {selectedPoint ? selectedPoint.inspectLabel : '7-Day Average'}
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <AnimatedNumber
                value={displayedEnergyValue}
                className="font-display text-[32px] font-bold tracking-[-0.03em] text-[#1C1C1E] dark:text-white whitespace-nowrap leading-none"
              />
              <span className="text-[15px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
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
              <div className="border-t border-black/[0.05] dark:border-white/[0.07]" />
              <div className="border-t border-black/[0.05] dark:border-white/[0.07]" />
              <div className="border-t border-black/[0.07] dark:border-white/10" />
            </div>

            {/* Daily Goal Dashed Reference Line */}
            <div
              aria-hidden="true"
              style={{ bottom: `${goalLinePercent}%` }}
              className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
            >
              <div className="w-full border-t border-dashed border-[#8E8E93]/65 dark:border-white/25" />
            </div>
            <span
              aria-hidden="true"
              style={{ bottom: `calc(${goalLinePercent}% + 5px)` }}
              className="pointer-events-none absolute left-0 z-30 rounded-md bg-white/88 dark:bg-[#1C1C1E]/92 backdrop-blur-sm px-1.5 py-0.5 text-[10px] font-semibold text-[#8E8E93] dark:text-[#98989D] tabular-nums whitespace-nowrap"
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

                let barColorClass = 'bg-[#143A2C]/[0.09] dark:bg-white/[0.08]';
                let selectedGlowClass =
                  'ring-2 ring-[#1B4332]/55 dark:ring-[#3B82F6]/65 ring-offset-1 ring-offset-[#FFFDF9] dark:ring-offset-[#13151C] shadow-[0_4px_14px_rgba(20,58,44,0.22)] dark:shadow-[0_4px_14px_rgba(37,99,235,0.34)]';
                if (point.calories > 0) {
                  if (point.withinGoal) {
                    barColorClass =
                      'bg-gradient-to-t from-[#143A2C] via-[#1B4332] to-[#2D6A4F] dark:from-[#1D4ED8] dark:via-[#2563EB] dark:to-[#60A5FA]';
                    selectedGlowClass =
                      'ring-2 ring-[#2D6A4F]/75 dark:ring-[#60A5FA]/80 ring-offset-1 ring-offset-[#FFFDF9] dark:ring-offset-[#13151C] shadow-[0_0_16px_rgba(20,58,44,0.34)] dark:shadow-[0_0_18px_rgba(59,130,246,0.52)]';
                  } else {
                    barColorClass =
                      'bg-gradient-to-t from-[#DB2777] via-[#EC4899] to-[#FF2D87] dark:from-[#EA580C] dark:via-[#F97316] dark:to-[#FB923C]';
                    selectedGlowClass =
                      'ring-2 ring-[#EC4899]/75 dark:ring-[#F97316]/80 ring-offset-1 ring-offset-[#FFFDF9] dark:ring-offset-[#13151C] shadow-[0_0_16px_rgba(236,72,153,0.4)] dark:shadow-[0_0_18px_rgba(249,115,22,0.52)]';
                  }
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
                        scaleX: isSelected ? 1.12 : 1,
                        scaleY: isSelected ? 1.03 : 1,
                      }}
                      whileTap={{ scale: 0.94 }}
                      transition={{
                        type: 'spring',
                        stiffness: 340,
                        damping: 26,
                      }}
                      style={{ transformOrigin: 'bottom center' }}
                      className={`relative w-full max-w-[26px] rounded-t-lg overflow-hidden ${barColorClass} ${
                        isSelected ? selectedGlowClass : ''
                      }`}
                    >
                      {/* Glossy specular sheen on active/colored bar */}
                      {point.calories > 0 && (
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b ${
                            isSelected
                              ? 'from-white/55 to-transparent'
                              : 'from-white/30 to-transparent'
                          }`}
                        />
                      )}
                    </motion.div>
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
                whileTap={{ scale: 0.9 }}
                onClick={(event) => {
                  event.stopPropagation();
                  handleToggleBar(point.dateKey);
                }}
                className={`min-h-7 flex items-center justify-center rounded-md text-[11px] font-semibold transition-colors ${
                  isSelected
                    ? 'text-[#007AFF] dark:text-[#0A84FF] bg-[#007AFF]/12 dark:bg-[#0A84FF]/22'
                    : point.isToday
                      ? 'text-[#1C1C1E] dark:text-white'
                      : 'text-[#8E8E93] dark:text-[#98989D]'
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
