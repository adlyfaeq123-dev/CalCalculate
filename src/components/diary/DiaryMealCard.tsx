import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Cookie,
  Copy,
  Minus,
  Moon,
  Plus,
  Sunrise,
  Trash2,
  Utensils,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type {
  FoodSource,
  LoggedFoodItem,
  MealSection,
  MealType,
} from '../../types/nutrition';
import {
  formatMacroGrams,
  getMealCalories,
  safeMacroValue,
} from '../../utils/calories';
import {
  formatEnergy,
  formatEnergyNumber,
  formatEnergyRange,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticTap } from '../../utils/haptics';
import { playDelete, playTap } from '../../utils/soundEffects';

interface DiaryMealCardProps {
  meal: MealSection;
  energyUnit: EnergyUnit;
  previousDayItemCount: number;
  previousDayLabel: string; // e.g. "Yesterday" or "Prev Day"
  recentlyAddedLogIds: Set<string>;
  onAddFood: (mealType: MealType) => void;
  onCopyPreviousMeal: (mealType: MealType) => void;
  onUpdateServings: (
    mealType: MealType,
    logId: string,
    nextServings: number
  ) => void;
  onRemoveFood: (mealType: MealType, logId: string) => void;
}

const MEAL_TARGET_RANGES_KCAL: Record<MealType, [number, number]> = {
  breakfast: [400, 550],
  lunch: [550, 700],
  dinner: [550, 700],
  snacks: [150, 250],
};

const SERVING_PRESETS = [0.5, 1, 1.5, 2];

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

const SOURCE_BADGE_STYLES: Record<FoodSource, string> = {
  MyFCD:
    'bg-[#34C759]/12 dark:bg-[#30D158]/18 text-[#248A3D] dark:text-[#30D158]',
  'SG HPB':
    'bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]',
  USDA: 'bg-[#32ADE6]/14 dark:bg-[#64D2FF]/20 text-[#0077A3] dark:text-[#64D2FF]',
  Imported:
    'bg-[#AF52DE]/12 dark:bg-[#BF5AF2]/20 text-[#AF52DE] dark:text-[#BF5AF2]',
  'AI Estimate':
    'bg-gradient-to-r from-[#007AFF]/14 via-[#AF52DE]/16 to-[#FF2D55]/14 dark:from-[#0A84FF]/22 dark:via-[#BF5AF2]/24 dark:to-[#FF375F]/22 text-[#8944AB] dark:text-[#DA8FFF]',
  Custom: 'bg-black/[0.06] dark:bg-white/10 text-[#8E8E93] dark:text-[#98989D]',
};

function formatServingLine(servingSize: string, servings: number): string {
  const formatted = Number.isInteger(servings)
    ? servings.toString()
    : servings.toFixed(1);
  return `${formatted} × ${servingSize}`;
}

function getMealMacros(items: LoggedFoodItem[]) {
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  for (const item of items) {
    protein += safeMacroValue(item.protein);
    carbs += safeMacroValue(item.carbs);
    fat += safeMacroValue(item.fat);
  }
  return {
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
  };
}

export function DiaryMealCard({
  meal,
  energyUnit,
  previousDayItemCount,
  previousDayLabel,
  recentlyAddedLogIds,
  onAddFood,
  onCopyPreviousMeal,
  onUpdateServings,
  onRemoveFood,
}: DiaryMealCardProps) {
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const visual = MEAL_VISUALS[meal.type];
  const Icon = visual.icon;
  const subtotal = getMealCalories(meal);
  const macros = getMealMacros(meal.items);
  const hasItems = meal.items.length > 0;
  const [rangeMin, rangeMax] = MEAL_TARGET_RANGES_KCAL[meal.type];

  const handleToggleItem = (id: string) => {
    hapticTap();
    playTap();
    setExpandedItemId((prev) => (prev === id ? null : id));
  };

  const handleStepServing = (item: LoggedFoodItem, delta: number) => {
    const next = Math.min(
      10,
      Math.max(0.5, Math.round((item.servings + delta) * 2) / 2)
    );
    if (next === item.servings) return;
    hapticTap();
    playTap();
    onUpdateServings(meal.type, item.id, next);
  };

  return (
    <motion.article
      layout="position"
      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
      className="glass-card rounded-[18px] overflow-hidden transition-colors duration-200"
    >
      <div aria-hidden="true" className="glass-sheen" />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 ${visual.cardTint}`}
      />

      <div className="relative z-10">
        {/* Meal Header */}
        <div className="flex items-center justify-between gap-2 pl-4 pr-3 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] ${visual.iconBadge}`}
            >
              <Icon className="h-[18px] w-[18px]" strokeWidth={1.95} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h3 className="text-[16px] sm:text-[17px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white leading-tight whitespace-nowrap">
                  {meal.label}
                </h3>
                {hasItems && (
                  <span
                    className={`text-[13px] font-semibold tabular-nums whitespace-nowrap ${visual.subtotalColor}`}
                  >
                    {formatEnergy(subtotal, energyUnit)}
                  </span>
                )}
              </div>

              {hasItems ? (
                <p className="text-[11.5px] font-medium tabular-nums leading-tight mt-0.5 truncate">
                  <span className="text-[#007AFF] dark:text-[#0A84FF]">
                    P {macros.protein}g
                  </span>
                  <span className="text-[#AEAEB2] dark:text-[#636366] mx-1">
                    ·
                  </span>
                  <span className="text-[#FF9500] dark:text-[#FF9F0A]">
                    C {macros.carbs}g
                  </span>
                  <span className="text-[#AEAEB2] dark:text-[#636366] mx-1">
                    ·
                  </span>
                  <span className="text-[#AF52DE] dark:text-[#BF5AF2]">
                    F {macros.fat}g
                  </span>
                </p>
              ) : (
                <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] tabular-nums leading-tight mt-0.5">
                  Target {formatEnergyRange(rangeMin, rangeMax, energyUnit)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {previousDayItemCount > 0 && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                onClick={() => onCopyPreviousMeal(meal.type)}
                aria-label={`Copy ${previousDayLabel}'s ${meal.label} (${previousDayItemCount} ${previousDayItemCount === 1 ? 'item' : 'items'})`}
                title={`Copy ${previousDayLabel}'s ${meal.label}`}
                className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[11px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/12 dark:hover:bg-[#0A84FF]/20 transition-colors whitespace-nowrap"
              >
                <Copy className="h-3 w-3 shrink-0" strokeWidth={2.2} />
                <span>Copy</span>
              </motion.button>
            )}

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
        </div>

        {/* Food Items List with Inline Serving Adjuster & Collapse Animation */}
        {hasItems ? (
          <ul className="border-t border-black/[0.06] dark:border-white/[0.08] overflow-hidden">
            <AnimatePresence initial={false}>
              {meal.items.map((item, idx) => {
                const isExpanded = expandedItemId === item.id;
                const isRecentlyAdded = recentlyAddedLogIds.has(item.id);
                const sourceLabel: FoodSource = item.source ?? 'Custom';
                const badgeStyle =
                  SOURCE_BADGE_STYLES[sourceLabel] ?? SOURCE_BADGE_STYLES.Custom;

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
                    className={`px-4 overflow-hidden ${
                      isRecentlyAdded ? 'animate-emerald-flash' : ''
                    }`}
                  >
                    <div
                      className={
                        idx > 0
                          ? 'border-t border-black/[0.05] dark:border-white/[0.08]'
                          : ''
                      }
                    >
                      {/* Main Tappable Row */}
                      <button
                        type="button"
                        onClick={() => handleToggleItem(item.id)}
                        aria-expanded={isExpanded}
                        aria-label={`Edit portion or delete ${item.name}`}
                        className="w-full py-2.5 flex items-center justify-between gap-2.5 text-left active:opacity-75 transition"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="text-[15px] font-medium tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate">
                              {item.name}
                            </p>
                          </div>
                          <p className="text-[12.5px] text-[#8E8E93] dark:text-[#98989D] tabular-nums truncate mt-0.5">
                            {formatServingLine(item.servingSize, item.servings)}
                          </p>
                          <p className="text-[11px] font-medium text-[#AEAEB2] dark:text-[#636366] tabular-nums truncate mt-0.5">
                            P {formatMacroGrams(item.protein)} · C{' '}
                            {formatMacroGrams(item.carbs)} · F{' '}
                            {formatMacroGrams(item.fat)}
                          </p>
                        </div>

                        <div className="shrink-0 flex flex-col items-end">
                          <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums whitespace-nowrap leading-tight">
                            {formatEnergyNumber(item.calories, energyUnit)}
                            <span className="text-[12px] font-normal text-[#8E8E93] dark:text-[#98989D] ml-1">
                              {energyUnit}
                            </span>
                          </span>
                          <span
                            className={`mt-1 inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap ${badgeStyle}`}
                          >
                            {sourceLabel}
                          </span>
                        </div>
                      </button>

                      {/* Inline Serving Adjuster & Delete Drawer */}
                      <AnimatePresence initial={false}>
                        {isExpanded && (
                          <motion.div
                            key="inline-editor"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{
                              type: 'spring',
                              stiffness: 380,
                              damping: 32,
                            }}
                            className="overflow-hidden"
                          >
                            <div className="pb-3 pt-0.5">
                              <div className="rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08] p-3 space-y-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                                      Adjust Portion
                                    </p>
                                    <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums mt-0.5">
                                      {Number.isInteger(item.servings)
                                        ? item.servings
                                        : item.servings.toFixed(1)}{' '}
                                      {item.servings === 1
                                        ? 'serving'
                                        : 'servings'}
                                    </p>
                                  </div>

                                  <div className="inline-flex items-center rounded-[10px] bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/10 overflow-hidden">
                                    <button
                                      type="button"
                                      disabled={item.servings <= 0.5}
                                      onClick={() =>
                                        handleStepServing(item, -0.5)
                                      }
                                      aria-label={`Decrease ${item.name} servings by 0.5`}
                                      className="flex h-10 w-10 items-center justify-center text-[#007AFF] dark:text-[#0A84FF] active:bg-black/[0.05] dark:active:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition"
                                    >
                                      <Minus
                                        className="h-4 w-4"
                                        strokeWidth={2.2}
                                      />
                                    </button>
                                    <div
                                      className="h-5 w-px bg-gray-200 dark:bg-[#38383A]"
                                      aria-hidden="true"
                                    />
                                    <button
                                      type="button"
                                      disabled={item.servings >= 10}
                                      onClick={() =>
                                        handleStepServing(item, 0.5)
                                      }
                                      aria-label={`Increase ${item.name} servings by 0.5`}
                                      className="flex h-10 w-10 items-center justify-center text-[#007AFF] dark:text-[#0A84FF] active:bg-black/[0.05] dark:active:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition"
                                    >
                                      <Plus
                                        className="h-4 w-4"
                                        strokeWidth={2.2}
                                      />
                                    </button>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2">
                                  <div className="grid grid-cols-4 gap-1 flex-1">
                                    {SERVING_PRESETS.map((preset) => {
                                      const isSelected =
                                        item.servings === preset;
                                      return (
                                        <button
                                          key={preset}
                                          type="button"
                                          onClick={() => {
                                            if (item.servings === preset) return;
                                            hapticTap();
                                            playTap();
                                            onUpdateServings(
                                              meal.type,
                                              item.id,
                                              preset
                                            );
                                          }}
                                          className={`min-h-8 rounded-[8px] text-[12px] font-semibold tabular-nums active:scale-95 transition ${
                                            isSelected
                                              ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                                              : 'bg-white dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-white'
                                          }`}
                                        >
                                          {preset}×
                                        </button>
                                      );
                                    })}
                                  </div>

                                  <motion.button
                                    type="button"
                                    whileTap={{ scale: 0.92 }}
                                    onClick={() => {
                                      hapticTap();
                                      playDelete();
                                      setExpandedItemId(null);
                                      onRemoveFood(meal.type, item.id);
                                    }}
                                    aria-label={`Delete ${item.name} from ${meal.label}`}
                                    className="inline-flex items-center gap-1 min-h-8 px-3 rounded-[8px] bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#FF3B30] dark:text-[#FF453A] text-[12px] font-semibold shrink-0 hover:bg-[#FF3B30]/18 dark:hover:bg-[#FF453A]/28 transition-colors"
                                  >
                                    <Trash2
                                      className="h-3.5 w-3.5"
                                      strokeWidth={2}
                                    />
                                    <span>Delete</span>
                                  </motion.button>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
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
              <span className="text-[14px] font-semibold text-[#007AFF] dark:text-[#0A84FF]">
                Add {meal.label}
              </span>
            </button>
          </div>
        )}
      </div>
    </motion.article>
  );
}
