import { motion } from 'framer-motion';
import { Copy } from 'lucide-react';
import type {
  CalorieStatus,
  CalorieSummary,
  DailyMeals,
  MealSection,
  MealType,
} from '../../types/nutrition';
import { safeMacroValue } from '../../utils/calories';
import {
  formatEnergy,
  toDisplayEnergy,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { DiaryMealCard } from '../diary/DiaryMealCard';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface DiaryTabProps {
  meals: MealSection[];
  summary: CalorieSummary;
  previousDayMeals?: DailyMeals;
  isSelectedDateToday: boolean;
  energyUnit: EnergyUnit;
  recentlyAddedLogIds: Set<string>;
  onCopyPreviousDay: () => void;
  onCopyPreviousMeal: (mealType: MealType) => void;
  onAddFood: (mealType: MealType) => void;
  onUpdateServings: (
    mealType: MealType,
    logId: string,
    nextServings: number
  ) => void;
  onRemoveFood: (mealType: MealType, logId: string) => void;
}

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

const PROGRESS_BAR_COLOR: Record<CalorieStatus, string> = {
  'on-track':
    'bg-gradient-to-r from-[#1B4332] via-[#2D6A4F] to-[#EC4899] dark:from-[#2563EB] dark:via-[#3B82F6] dark:to-[#F97316]',
  approaching:
    'bg-gradient-to-r from-[#EC4899] to-[#FF2D87] dark:from-[#F97316] dark:to-[#FF6B00]',
  exceeded:
    'bg-gradient-to-r from-[#FF2D87] to-[#DC2626] dark:from-[#FF6B00] dark:to-[#EF4444]',
};

export function DiaryTab({
  meals,
  summary,
  previousDayMeals,
  isSelectedDateToday,
  energyUnit,
  recentlyAddedLogIds,
  onCopyPreviousDay,
  onCopyPreviousMeal,
  onAddFood,
  onUpdateServings,
  onRemoveFood,
}: DiaryTabProps) {
  let prevTotalItems = 0;
  let prevTotalCalories = 0;
  const prevCountsByMeal: Record<MealType, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snacks: 0,
  };

  if (previousDayMeals) {
    for (const type of MEAL_ORDER) {
      const list = previousDayMeals[type] ?? [];
      prevCountsByMeal[type] = list.length;
      prevTotalItems += list.length;
      for (const item of list) {
        prevTotalCalories += safeMacroValue(item.calories);
      }
    }
  }

  const prevLabel = isSelectedDateToday ? 'Yesterday' : 'Previous Day';
  const takenDisplay = Math.abs(toDisplayEnergy(summary.taken, energyUnit));

  return (
    <div className="space-y-4">
      {/* One-Tap "Copy Yesterday's Meals" Frosted Action Bar */}
      {prevTotalItems > 0 && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.975 }}
          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          onClick={onCopyPreviousDay}
          className="w-full glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left overflow-hidden hover:border-[#007AFF]/35 dark:hover:border-[#0A84FF]/40 transition-colors"
        >
          <div aria-hidden="true" className="glass-sheen" />
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
              <Copy className="h-[17px] w-[17px]" strokeWidth={2.1} />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#1C1C1E] dark:text-white leading-tight truncate">
                {isSelectedDateToday
                  ? "Copy Yesterday's Meals"
                  : 'Copy Previous Day'}
              </p>
              <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] tabular-nums mt-0.5 truncate">
                {prevTotalItems} {prevTotalItems === 1 ? 'item' : 'items'} ·{' '}
                {formatEnergy(prevTotalCalories, energyUnit)}
              </p>
            </div>
          </div>

          <span className="relative z-10 shrink-0 rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 px-3 py-1.5 text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] whitespace-nowrap">
            Copy All
          </span>
        </motion.button>
      )}

      {/* Compact Daily Nutrition Strip */}
      <section
        aria-label="Daily nutrition totals"
        className="glass-card rounded-2xl p-4 overflow-hidden transition-colors duration-200"
      >
        <div aria-hidden="true" className="glass-sheen" />

        <div className="relative z-10 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <AnimatedNumber
                value={takenDisplay}
                className="font-display text-[22px] font-bold tracking-[-0.025em] text-[#1C1C1E] dark:text-white whitespace-nowrap leading-none"
              />
              <span className="text-[13px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums whitespace-nowrap">
                / {formatEnergy(summary.goal, energyUnit)}
              </span>
            </div>

            <span className="text-[12px] font-semibold text-[#8E8E93] dark:text-[#98989D] tabular-nums whitespace-nowrap">
              {summary.percentage}%
            </span>
          </div>

          {/* Mini Color-Coded Energy Progress Bar */}
          <div
            role="progressbar"
            aria-label={`Daily energy: ${summary.percentage}% of goal`}
            aria-valuenow={summary.taken}
            aria-valuemin={0}
            aria-valuemax={summary.goal}
            className="h-1.5 w-full rounded-full bg-black/[0.06] dark:bg-white/10 overflow-hidden"
          >
            <motion.div
              initial={false}
              animate={{ width: `${summary.ringProgress}%` }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              className={`h-full rounded-full ${PROGRESS_BAR_COLOR[summary.status]}`}
            />
          </div>

          {/* Compact Macro Totals Strip */}
          <div className="flex items-center justify-between gap-2 pt-0.5 text-[12.5px] font-semibold tabular-nums">
            <span className="text-[#143A2C] dark:text-[#60A5FA] whitespace-nowrap">
              P:{' '}
              <span className="text-[#143A2C] dark:text-white">
                {summary.macros.taken.protein}g
              </span>
            </span>
            <span className="text-[#4A6358]/50 dark:text-[#475569]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#DB2777] dark:text-[#FB923C] whitespace-nowrap">
              C:{' '}
              <span className="text-[#143A2C] dark:text-white">
                {summary.macros.taken.carbs}g
              </span>
            </span>
            <span className="text-[#4A6358]/50 dark:text-[#475569]" aria-hidden="true">
              ·
            </span>
            <span className="text-[#52796F] dark:text-[#94A3B8] whitespace-nowrap">
              F:{' '}
              <span className="text-[#143A2C] dark:text-white">
                {summary.macros.taken.fat}g
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* Detailed Meal Breakdown Cards */}
      <div className="space-y-3">
        {meals.map((meal) => (
          <DiaryMealCard
            key={meal.type}
            meal={meal}
            energyUnit={energyUnit}
            previousDayItemCount={prevCountsByMeal[meal.type]}
            previousDayLabel={prevLabel}
            recentlyAddedLogIds={recentlyAddedLogIds}
            onAddFood={onAddFood}
            onCopyPreviousMeal={onCopyPreviousMeal}
            onUpdateServings={onUpdateServings}
            onRemoveFood={onRemoveFood}
          />
        ))}
      </div>
    </div>
  );
}
