import { AnimatePresence, motion } from 'framer-motion';
import { Cookie, Moon, Plus, Sunrise, Trash2, Utensils } from 'lucide-react';
import type { ComponentType } from 'react';
import type { MealSection, MealType } from '../../types/nutrition';
import { getMealCalories } from '../../utils/calories';
import {
  formatEnergy,
  formatEnergyNumber,
  formatEnergyRange,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticTap } from '../../utils/haptics';
import { playDelete, playTap } from '../../utils/soundEffects';

interface MealCardProps {
  meal: MealSection;
  energyUnit: EnergyUnit;
  recentlyAddedLogId?: string | null;
  onAddFood: (mealType: MealType) => void;
  onRemoveFood: (mealType: MealType, logId: string) => void;
}

const MEAL_TARGET_RANGES_KCAL: Record<MealType, [number, number]> = {
  breakfast: [400, 550],
  lunch: [550, 700],
  dinner: [550, 700],
  snacks: [150, 250],
};

const MEAL_ICONS: Record<
  MealType,
  ComponentType<{ className?: string; strokeWidth?: number }>
> = {
  breakfast: Sunrise,
  lunch: Utensils,
  dinner: Moon,
  snacks: Cookie,
};

function formatLoggedServing(servingSize: string, servings: number): string {
  if (servings === 1) return servingSize;
  const formatted = Number.isInteger(servings)
    ? servings.toString()
    : servings.toFixed(1);
  return `${formatted}× · ${servingSize}`;
}

export function MealCard({
  meal,
  energyUnit,
  recentlyAddedLogId,
  onAddFood,
  onRemoveFood,
}: MealCardProps) {
  const Icon = MEAL_ICONS[meal.type];
  const subtotal = getMealCalories(meal);
  const hasItems = meal.items.length > 0;
  const [rangeMin, rangeMax] = MEAL_TARGET_RANGES_KCAL[meal.type];

  return (
    <article className="transition-colors duration-200">
      {/* Meal Section Header */}
      <div className="flex items-center justify-between gap-2 pl-4 pr-3 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#143A2C]/[0.07] dark:bg-[#2563EB]/14 text-[#143A2C] dark:text-[#2563EB]">
            <Icon className="h-[17px] w-[17px]" strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[15.5px] font-semibold tracking-tight text-[#143A2C] dark:text-[#F5F5F7] leading-tight">
              {meal.label}
            </h3>
            <p
              className={`text-[12.5px] tabular-nums leading-tight mt-0.5 ${
                hasItems
                  ? 'font-semibold text-[#143A2C] dark:text-[#2563EB]'
                  : 'font-normal text-[#5C7267] dark:text-[#8E8E93]'
              }`}
            >
              {hasItems
                ? formatEnergy(subtotal, energyUnit)
                : `Target ${formatEnergyRange(rangeMin, rangeMax, energyUnit)}`}
            </p>
          </div>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          transition={{ duration: 0.14 }}
          onClick={() => {
            hapticTap();
            playTap();
            onAddFood(meal.type);
          }}
          aria-label={`Add food to ${meal.label}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E11D74]/12 dark:bg-[#F97316]/16 text-[#E11D74] dark:text-[#F97316] hover:bg-[#E11D74]/18 dark:hover:bg-[#F97316]/24 transition-colors"
        >
          <Plus className="h-[17px] w-[17px]" strokeWidth={2.3} />
        </motion.button>
      </div>

      {/* Logged Food Rows */}
      {hasItems && (
        <ul className="border-t border-[#143A2C]/[0.07] dark:border-white/[0.06] divide-y divide-[#143A2C]/[0.06] dark:divide-white/[0.06] bg-[#143A2C]/[0.02] dark:bg-white/[0.015]">
          <AnimatePresence initial={false}>
            {meal.items.map((item) => {
              const isJustLogged = item.id === recentlyAddedLogId;
              return (
                <motion.li
                  key={item.id}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                  className={`pl-4 pr-1.5 overflow-hidden ${
                    isJustLogged ? 'animate-emerald-flash' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0 py-0.5">
                      <p className="text-[14.5px] font-medium tracking-[-0.01em] text-[#143A2C] dark:text-[#F5F5F7] truncate">
                        {item.name}
                      </p>
                      <p className="text-[12px] text-[#5C7267] dark:text-[#8E8E93] truncate mt-0.5">
                        {formatLoggedServing(item.servingSize, item.servings)}
                      </p>
                    </div>

                    <div className="flex items-center shrink-0">
                      <span className="text-[14.5px] font-semibold text-[#143A2C] dark:text-[#F5F5F7] tabular-nums whitespace-nowrap mr-0.5">
                        {formatEnergyNumber(item.calories, energyUnit)}
                        <span className="text-[12px] font-normal text-[#5C7267] dark:text-[#8E8E93] ml-1">
                          {energyUnit}
                        </span>
                      </span>

                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
                        transition={{ duration: 0.14 }}
                        onClick={() => {
                          hapticTap();
                          playDelete();
                          onRemoveFood(meal.type, item.id);
                        }}
                        aria-label={`Remove ${item.name} from ${meal.label}`}
                        className="flex h-10 w-10 items-center justify-center rounded-full text-[#5C7267]/70 dark:text-[#8E8E93] hover:text-[#DC2626] dark:hover:text-[#EF4444] transition-colors"
                      >
                        <Trash2
                          className="h-[15px] w-[15px]"
                          strokeWidth={1.9}
                        />
                      </motion.button>
                    </div>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </article>
  );
}
