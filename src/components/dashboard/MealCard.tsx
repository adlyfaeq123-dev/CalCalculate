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

const MEAL_VISUALS: Record<
  MealType,
  {
    icon: ComponentType<{ className?: string; strokeWidth?: number }>;
    iconBadge: string;
    cardTint: string;
    subtotalColor: string;
    addBtn: string;
  }
> = {
  breakfast: {
    icon: Sunrise,
    iconBadge:
      'bg-gradient-to-br from-[#FFB340]/25 to-[#FF9500]/18 dark:from-[#FFB340]/28 dark:to-[#FF9F0A]/18 text-[#D97706] dark:text-[#FF9F0A] shadow-[0_0_12px_rgba(255,149,0,0.22)]',
    cardTint:
      'bg-[radial-gradient(ellipse_at_top_left,rgba(255,149,0,0.12),transparent_58%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(255,159,10,0.14),transparent_60%)]',
    subtotalColor: 'text-[#C26D00] dark:text-[#FFB340]',
    addBtn:
      'bg-[#FF9500]/14 dark:bg-[#FF9F0A]/20 text-[#D97706] dark:text-[#FF9F0A] hover:bg-[#FF9500]/22 dark:hover:bg-[#FF9F0A]/28',
  },
  lunch: {
    icon: Utensils,
    iconBadge:
      'bg-gradient-to-br from-[#4CD964]/25 to-[#34C759]/18 dark:from-[#4AE06E]/28 dark:to-[#30D158]/18 text-[#1E8E3E] dark:text-[#30D158] shadow-[0_0_12px_rgba(52,199,89,0.22)]',
    cardTint:
      'bg-[radial-gradient(ellipse_at_top_left,rgba(52,199,89,0.12),transparent_58%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(48,209,88,0.14),transparent_60%)]',
    subtotalColor: 'text-[#1E8E3E] dark:text-[#30D158]',
    addBtn:
      'bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#1E8E3E] dark:text-[#30D158] hover:bg-[#34C759]/22 dark:hover:bg-[#30D158]/28',
  },
  dinner: {
    icon: Moon,
    iconBadge:
      'bg-gradient-to-br from-[#7D7AFF]/25 to-[#5856D6]/18 dark:from-[#7D7AFF]/28 dark:to-[#5E5CE6]/18 text-[#5856D6] dark:text-[#8E8CFF] shadow-[0_0_12px_rgba(88,86,214,0.24)]',
    cardTint:
      'bg-[radial-gradient(ellipse_at_top_left,rgba(88,86,214,0.12),transparent_58%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(94,92,230,0.16),transparent_60%)]',
    subtotalColor: 'text-[#5856D6] dark:text-[#9896FF]',
    addBtn:
      'bg-[#5856D6]/14 dark:bg-[#5E5CE6]/22 text-[#5856D6] dark:text-[#9896FF] hover:bg-[#5856D6]/22 dark:hover:bg-[#5E5CE6]/30',
  },
  snacks: {
    icon: Cookie,
    iconBadge:
      'bg-gradient-to-br from-[#FF6482]/25 to-[#FF2D55]/18 dark:from-[#FF6482]/28 dark:to-[#FF375F]/18 text-[#E01E48] dark:text-[#FF375F] shadow-[0_0_12px_rgba(255,45,85,0.22)]',
    cardTint:
      'bg-[radial-gradient(ellipse_at_top_left,rgba(255,45,85,0.11),transparent_58%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(255,55,95,0.14),transparent_60%)]',
    subtotalColor: 'text-[#D61F46] dark:text-[#FF6482]',
    addBtn:
      'bg-[#FF2D55]/14 dark:bg-[#FF375F]/20 text-[#E01E48] dark:text-[#FF6482] hover:bg-[#FF2D55]/22 dark:hover:bg-[#FF375F]/28',
  },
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
  const visual = MEAL_VISUALS[meal.type];
  const Icon = visual.icon;
  const subtotal = getMealCalories(meal);
  const hasItems = meal.items.length > 0;
  const [rangeMin, rangeMax] = MEAL_TARGET_RANGES_KCAL[meal.type];

  return (
    <motion.article
      layout="position"
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className="glass-card rounded-[18px] overflow-hidden transition-colors duration-200"
    >
      {/* Subtle Top Specular Sheen + Meal-Specific Ambient Tint */}
      <div aria-hidden="true" className="glass-sheen" />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${visual.cardTint}`}
      />

      <div className="relative z-10">
        {/* Section header */}
        <div className="flex items-center justify-between gap-3 pl-4 pr-3 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${visual.iconBadge}`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.95} />
            </div>
            <div className="min-w-0">
              <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white leading-tight">
                {meal.label}
              </h3>
              <p
                className={`text-[13px] tabular-nums leading-tight mt-0.5 ${
                  hasItems
                    ? `font-semibold ${visual.subtotalColor}`
                    : 'font-normal text-[#8E8E93] dark:text-[#98989D]'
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
            whileTap={{ scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 450, damping: 26 }}
            onClick={() => {
              hapticTap();
              playTap();
              onAddFood(meal.type);
            }}
            aria-label={`Add food to ${meal.label}`}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors ${visual.addBtn}`}
          >
            <Plus className="h-[19px] w-[19px]" strokeWidth={2.3} />
          </motion.button>
        </div>

        {/* Inset grouped food items with spring insert & collapse exit */}
        {hasItems ? (
          <ul className="border-t border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
            <AnimatePresence initial={false}>
              {meal.items.map((item, idx) => {
                const isJustLogged = item.id === recentlyAddedLogId;
                return (
                  <motion.li
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, height: 0, scale: 0.96 }}
                    transition={{
                      type: 'spring',
                      stiffness: 380,
                      damping: 30,
                    }}
                    className={`pl-4 pr-1.5 overflow-hidden ${
                      isJustLogged ? 'animate-emerald-flash' : ''
                    }`}
                  >
                    <div
                      className={`flex items-center justify-between gap-2 py-2 ${
                        idx > 0
                          ? 'border-t border-black/[0.05] dark:border-white/[0.08]'
                          : ''
                      }`}
                    >
                      <div className="min-w-0 py-1">
                        <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5">
                          {formatLoggedServing(item.servingSize, item.servings)}
                        </p>
                      </div>

                      <div className="flex items-center shrink-0">
                        <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums whitespace-nowrap mr-0.5">
                          {formatEnergyNumber(item.calories, energyUnit)}
                          <span className="text-[13px] font-normal text-[#8E8E93] dark:text-[#98989D] ml-1">
                            {energyUnit}
                          </span>
                        </span>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.88 }}
                          transition={{
                            type: 'spring',
                            stiffness: 450,
                            damping: 26,
                          }}
                          onClick={() => {
                            hapticTap();
                            playDelete();
                            onRemoveFood(meal.type, item.id);
                          }}
                          aria-label={`Remove ${item.name} from ${meal.label}`}
                          className="flex h-11 w-11 items-center justify-center rounded-full text-[#AEAEB2] dark:text-[#636366] hover:text-[#FF3B30] dark:hover:text-[#FF453A] hover:bg-[#FF3B30]/[0.08] dark:hover:bg-[#FF453A]/15 transition-colors"
                        >
                          <Trash2
                            className="h-[16px] w-[16px]"
                            strokeWidth={1.85}
                          />
                        </motion.button>
                      </div>
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        ) : (
          <div className="border-t border-black/[0.06] dark:border-white/[0.08] px-4 py-2">
            <button
              type="button"
              onClick={() => {
                hapticTap();
                playTap();
                onAddFood(meal.type);
              }}
              className="w-full min-h-11 flex items-center justify-between text-left text-[14px] text-[#8E8E93] dark:text-[#98989D] hover:text-[#007AFF] dark:hover:text-[#0A84FF] active:scale-[0.98] transition"
            >
              <span>No items logged</span>
              <span className="text-[14px] font-medium text-[#007AFF] dark:text-[#0A84FF]">
                Add
              </span>
            </button>
          </div>
        )}
      </div>
    </motion.article>
  );
}
