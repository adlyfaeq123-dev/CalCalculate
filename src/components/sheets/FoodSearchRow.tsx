import { AnimatePresence, motion } from 'framer-motion';
import { Check, Minus, Plus, Star, Trash2 } from 'lucide-react';
import type { FoodSource, MyFCDFood } from '../../types/nutrition';
import { formatMacroGrams, safeMacroValue } from '../../utils/calories';
import {
  formatEnergy,
  formatEnergyNumber,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticSuccess, hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';

interface FoodSearchRowProps {
  food: MyFCDFood;
  energyUnit: EnergyUnit;
  mealLabel: string;
  isFirst: boolean;
  isExpanded: boolean;
  isJustAdded: boolean;
  isFavorite: boolean;
  servings: number;
  rememberedServings?: number;
  onToggleFavorite: () => void;
  onToggleExpand: () => void;
  onChangeServings: (nextServings: number) => void;
  onQuickAdd: () => void;
  onConfirmAdd: () => void;
  onDeleteCustom?: () => void;
}

const SERVING_PRESETS = [0.5, 1, 1.5, 2];

const SOURCE_BADGE_STYLES: Record<FoodSource, string> = {
  MyFCD: 'bg-[#34C759]/10 dark:bg-[#30D158]/18 text-[#248A3D] dark:text-[#30D158]',
  'SG HPB':
    'bg-[#007AFF]/10 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]',
  USDA: 'bg-[#32ADE6]/14 dark:bg-[#64D2FF]/20 text-[#0077A3] dark:text-[#64D2FF]',
  Imported:
    'bg-[#AF52DE]/10 dark:bg-[#BF5AF2]/20 text-[#AF52DE] dark:text-[#BF5AF2]',
  'AI Estimate':
    'bg-gradient-to-r from-[#007AFF]/14 via-[#AF52DE]/16 to-[#FF2D55]/14 dark:from-[#0A84FF]/22 dark:via-[#BF5AF2]/24 dark:to-[#FF375F]/22 text-[#8944AB] dark:text-[#DA8FFF]',
  Custom: 'bg-[#767680]/12 dark:bg-white/10 text-[#8E8E93] dark:text-[#98989D]',
};

function formatServingCount(servings: number): string {
  const display = Number.isInteger(servings)
    ? servings.toString()
    : servings.toFixed(1);
  return servings === 1 ? `${display} serving` : `${display} servings`;
}

export function FoodSearchRow({
  food,
  energyUnit,
  mealLabel,
  isFirst,
  isExpanded,
  isJustAdded,
  isFavorite,
  servings,
  rememberedServings,
  onToggleFavorite,
  onToggleExpand,
  onChangeServings,
  onQuickAdd,
  onConfirmAdd,
  onDeleteCustom,
}: FoodSearchRowProps) {
  const baseProtein = safeMacroValue(food.protein);
  const baseCarbs = safeMacroValue(food.carbs);
  const baseFat = safeMacroValue(food.fat);

  const displayMultiplier = rememberedServings ?? 1;
  const displayCalories = Math.round(food.calories * displayMultiplier);
  const displayProtein = baseProtein * displayMultiplier;
  const displayCarbs = baseCarbs * displayMultiplier;
  const displayFat = baseFat * displayMultiplier;

  const adjustedCalories = Math.round(food.calories * servings);
  const adjustedProtein = baseProtein * servings;
  const adjustedCarbs = baseCarbs * servings;
  const adjustedFat = baseFat * servings;

  const badgeStyle =
    SOURCE_BADGE_STYLES[food.source] ?? SOURCE_BADGE_STYLES.Custom;

  const servingSubtitle =
    rememberedServings !== undefined
      ? `${formatServingCount(rememberedServings)} · ${food.servingSize}`
      : food.servingSize;

  const handleDecrement = () => {
    const next = Math.max(0.5, Math.round((servings - 0.5) * 2) / 2);
    if (next !== servings) {
      hapticTap();
      playTap();
    }
    onChangeServings(next);
  };

  const handleIncrement = () => {
    const next = Math.min(10, Math.round((servings + 0.5) * 2) / 2);
    if (next !== servings) {
      hapticTap();
      playTap();
    }
    onChangeServings(next);
  };

  return (
    <li className="pl-1.5 pr-1.5">
      <div
        className={
          isFirst ? '' : 'border-t border-gray-100 dark:border-[#38383A]'
        }
      >
        {/* Main row */}
        <div className="flex items-center justify-between gap-1 py-2">
          {/* Favorite Star Toggle */}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              hapticTap();
              playTap();
              onToggleFavorite();
            }}
            aria-pressed={isFavorite}
            aria-label={
              isFavorite
                ? `Remove ${food.name} from favorites`
                : `Add ${food.name} to favorites`
            }
            className="flex h-11 w-9 shrink-0 items-center justify-center rounded-full active:scale-90 transition"
          >
            <Star
              className={`h-[17px] w-[17px] transition-colors ${
                isFavorite
                  ? 'text-[#FFCC00] fill-[#FFCC00] dark:text-[#FFD60A] dark:fill-[#FFD60A]'
                  : 'text-[#C7C7CC] dark:text-[#636366] hover:text-[#8E8E93] dark:hover:text-[#98989D]'
              }`}
              strokeWidth={1.9}
            />
          </button>

          {/* Main Tappable Food Info */}
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={isExpanded}
            className="flex-1 min-w-0 min-h-11 flex items-center justify-between gap-2 py-1 text-left active:opacity-70 transition"
          >
            <div className="min-w-0">
              <p className="text-[15px] font-medium tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate">
                {food.name}
              </p>
              <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D] truncate mt-0.5 tabular-nums">
                {servingSubtitle}
              </p>
              <p className="text-[11px] font-medium text-[#AEAEB2] dark:text-[#636366] tabular-nums truncate mt-0.5">
                P {formatMacroGrams(displayProtein)} · C{' '}
                {formatMacroGrams(displayCarbs)} · F{' '}
                {formatMacroGrams(displayFat)}
              </p>
            </div>

            <div className="shrink-0 flex flex-col items-end">
              <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums whitespace-nowrap leading-tight">
                {formatEnergyNumber(displayCalories, energyUnit)}
                <span className="text-[12px] font-normal text-[#8E8E93] dark:text-[#98989D] ml-1">
                  {energyUnit}
                </span>
              </span>
              <span
                className={`mt-1 inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none whitespace-nowrap ${badgeStyle}`}
              >
                {food.source}
              </span>
            </div>
          </button>

          {/* Trailing Actions */}
          <div className="flex items-center shrink-0">
            {food.isCustom && onDeleteCustom && (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onDeleteCustom();
                }}
                aria-label={`Delete custom food ${food.name}`}
                className="flex h-10 w-8 items-center justify-center rounded-full text-[#AEAEB2] dark:text-[#636366] hover:text-[#FF3B30] dark:hover:text-[#FF453A] hover:bg-[#FF3B30]/[0.08] dark:hover:bg-[#FF453A]/15 active:scale-[0.92] active:text-[#FF3B30] dark:active:text-[#FF453A] transition"
              >
                <Trash2 className="h-[15px] w-[15px]" strokeWidth={1.85} />
              </button>
            )}

            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              animate={isJustAdded ? { scale: [1, 1.18, 1] } : { scale: 1 }}
              transition={{ type: 'spring', stiffness: 460, damping: 24 }}
              onClick={(event) => {
                event.stopPropagation();
                hapticSuccess();
                onQuickAdd();
              }}
              aria-label={`Quick add ${formatServingCount(displayMultiplier)} of ${food.name} to ${mealLabel}`}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
                isJustAdded
                  ? 'bg-[#34C759]/18 dark:bg-[#30D158]/24 text-[#248A3D] dark:text-[#30D158]'
                  : 'text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/[0.08] dark:hover:bg-[#0A84FF]/15'
              }`}
            >
              <AnimatePresence mode="wait" initial={false}>
                {isJustAdded ? (
                  <motion.span
                    key="added-check"
                    initial={{ scale: 0.4, rotate: -30, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                    className="inline-flex"
                  >
                    <Check className="h-[20px] w-[20px]" strokeWidth={2.5} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="quick-plus"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.14 }}
                    className="inline-flex"
                  >
                    <Plus className="h-[20px] w-[20px]" strokeWidth={2} />
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>

        {/* Inline iOS Serving Stepper */}
        {isExpanded && (
          <div className="pl-2.5 pr-2.5 pb-3 pt-0.5">
            <div className="rounded-[14px] bg-[#F2F2F7] dark:bg-[#1C1C1E] p-3 space-y-3">
              {/* Stepper row */}
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                    Portion Size
                  </p>
                  <p className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums mt-0.5">
                    {formatServingCount(servings)}
                  </p>
                </div>

                {/* iOS Stepper Control */}
                <div className="inline-flex items-center rounded-[10px] bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/10 overflow-hidden">
                  <button
                    type="button"
                    onClick={handleDecrement}
                    disabled={servings <= 0.5}
                    aria-label="Decrease servings by 0.5"
                    className="flex h-11 w-11 items-center justify-center text-[#007AFF] dark:text-[#0A84FF] active:bg-black/[0.05] dark:active:bg-white/10 disabled:text-[#C7C7CC] dark:disabled:text-[#48484A] disabled:pointer-events-none transition"
                  >
                    <Minus className="h-4 w-4" strokeWidth={2.2} />
                  </button>
                  <div
                    className="h-5 w-px bg-gray-200 dark:bg-[#38383A]"
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    onClick={handleIncrement}
                    disabled={servings >= 10}
                    aria-label="Increase servings by 0.5"
                    className="flex h-11 w-11 items-center justify-center text-[#007AFF] dark:text-[#0A84FF] active:bg-black/[0.05] dark:active:bg-white/10 disabled:text-[#C7C7CC] dark:disabled:text-[#48484A] disabled:pointer-events-none transition"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.2} />
                  </button>
                </div>
              </div>

              {/* Quick serving presets */}
              <div className="grid grid-cols-4 gap-1.5">
                {SERVING_PRESETS.map((preset) => {
                  const isActive = servings === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        hapticTap();
                        playTap();
                        onChangeServings(preset);
                      }}
                      className={`min-h-9 rounded-[9px] text-[13px] font-semibold tabular-nums active:scale-[0.97] transition ${
                        isActive
                          ? 'bg-white dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF] border border-[#007AFF]/30 dark:border-[#0A84FF]/40 shadow-[0_1px_2px_rgba(0,0,0,0.05)]'
                          : 'bg-black/[0.05] dark:bg-[#2C2C2E] text-[#1C1C1E]/80 dark:text-[#98989D] hover:bg-black/[0.08] dark:hover:bg-[#3A3A3C]'
                      }`}
                    >
                      {preset}×
                    </button>
                  );
                })}
              </div>

              {/* Live Scaled Macros Preview */}
              <div className="grid grid-cols-3 gap-2 rounded-[10px] bg-white/80 dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-2.5 py-2 text-center">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#007AFF] dark:text-[#0A84FF]">
                    Protein
                  </span>
                  <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums mt-0.5">
                    {formatMacroGrams(adjustedProtein)}
                  </p>
                </div>
                <div className="border-x border-gray-100 dark:border-[#38383A]">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#FF9500] dark:text-[#FF9F0A]">
                    Carbs
                  </span>
                  <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums mt-0.5">
                    {formatMacroGrams(adjustedCarbs)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-[#AF52DE] dark:text-[#BF5AF2]">
                    Fat
                  </span>
                  <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums mt-0.5">
                    {formatMacroGrams(adjustedFat)}
                  </p>
                </div>
              </div>

              {/* Primary Add CTA with Live Energy Preview */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                onClick={() => {
                  hapticSuccess();
                  onConfirmAdd();
                }}
                className="w-full min-h-11 rounded-[12px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15px] font-semibold tracking-[-0.01em] tabular-nums shadow-[0_2px_10px_rgba(0,122,255,0.28),inset_0_1px_0_rgba(255,255,255,0.3)] hover:brightness-105 transition flex items-center justify-center gap-1.5"
              >
                <span>Add to {mealLabel}</span>
                <span className="opacity-80">·</span>
                <span>{formatEnergy(adjustedCalories, energyUnit)}</span>
              </motion.button>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}
