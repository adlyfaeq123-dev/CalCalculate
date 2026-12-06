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

const UNIFIED_MEAL_STYLE = {
  iconBadge:
    'bg-[#1B4332]/10 dark:bg-[#3B82F6]/16 text-[#143A2C] dark:text-[#60A5FA] border border-[#143A2C]/14 dark:border-[#3B82F6]/22 shadow-[0_0_10px_rgba(20,58,44,0.08)] dark:shadow-[0_0_12px_rgba(37,99,235,0.16)]',
  cardTint:
    'bg-[radial-gradient(ellipse_at_top_left,rgba(27,67,50,0.06),transparent_56%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.12),transparent_58%)]',
  subtotalColor: 'text-[#1B4332] dark:text-[#60A5FA]',
  addBtn:
    'bg-[#EC4899]/12 dark:bg-[#F97316]/16 text-[#DB2777] dark:text-[#FB923C] border border-[#EC4899]/22 dark:border-[#F97316]/26 hover:bg-[#EC4899]/20 dark:hover:bg-[#F97316]/26',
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
  breakfast: { icon: Sunrise, ...UNIFIED_MEAL_STYLE },
  lunch: { icon: Utensils, ...UNIFIED_MEAL_STYLE },
  dinner: { icon: Moon, ...UNIFIED_MEAL_STYLE },
  snacks: { icon: Cookie, ...UNIFIED_MEAL_STYLE },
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
              <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[#143A2C] dark:text-white leading-tight">
                {meal.label}
              </h3>
              <p
                className={`text-[13px] tabular-nums leading-tight mt-0.5 ${
                  hasItems
                    ? `font-semibold ${visual.subtotalColor}`
                    : 'font-normal text-[#4A6358] dark:text-[#98989D]'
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
                        <p className="text-[15px] font-normal tracking-[-0.01em] text-[#143A2C] dark:text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-[13px] text-[#4A6358] dark:text-[#98989D] truncate mt-0.5">
                          {formatLoggedServing(item.servingSize, item.servings)}
                        </p>
                      </div>

                      <div className="flex items-center shrink-0">
                        <span className="text-[15px] font-semibold text-[#143A2C] dark:text-white tabular-nums whitespace-nowrap mr-0.5">
                          {formatEnergyNumber(item.calories, energyUnit)}
                          <span className="text-[13px] font-normal text-[#4A6358] dark:text-[#98989D] ml-1">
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
