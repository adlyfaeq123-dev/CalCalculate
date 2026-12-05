import { useEffect, useState } from 'react';
import { MYFCD_CATEGORIES } from '../../data/mockDays';
import type { FoodCategory, MyFCDFood } from '../../types/nutrition';
import { roundMacro } from '../../utils/calories';
import {
  CUSTOM_FOOD_MAX_ENERGY,
  toKcal,
  type EnergyUnit,
} from '../../utils/energyUtils';

interface CustomFoodFormProps {
  initialName?: string;
  mealLabel: string;
  dateLabel?: string;
  energyUnit: EnergyUnit;
  onSave: (food: MyFCDFood, alsoLogToMeal: boolean) => void;
}

const CATEGORY_OPTIONS: FoodCategory[] = [...MYFCD_CATEGORIES, 'Custom'];

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const [whole = '', ...rest] = cleaned.split('.');
  if (rest.length === 0) {
    return whole.slice(0, 3);
  }
  return `${whole.slice(0, 3)}.${rest.join('').slice(0, 1)}`;
}

function parseOptionalMacro(raw: string): number {
  if (!raw.trim()) return 0;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return roundMacro(parsed);
}

export function CustomFoodForm({
  initialName = '',
  mealLabel,
  dateLabel,
  energyUnit,
  onSave,
}: CustomFoodFormProps) {
  const [name, setName] = useState(initialName);
  const [caloriesInput, setCaloriesInput] = useState('');
  const [servingSize, setServingSize] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [carbsInput, setCarbsInput] = useState('');
  const [fatInput, setFatInput] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Custom');
  const [alsoLog, setAlsoLog] = useState(true);
  const [touchedCalories, setTouchedCalories] = useState(false);

  useEffect(() => {
    setName(initialName);
  }, [initialName]);

  const maxEnergy = CUSTOM_FOOD_MAX_ENERGY[energyUnit];
  const trimmedName = name.trim();
  const parsedEnergy =
    caloriesInput.trim() === '' ? NaN : Number.parseInt(caloriesInput, 10);
  const isCaloriesValid =
    Number.isFinite(parsedEnergy) &&
    parsedEnergy > 0 &&
    parsedEnergy <= maxEnergy;
  const isFormValid = trimmedName.length > 0 && isCaloriesValid;

  let caloriesError: string | null = null;
  if (touchedCalories && !isCaloriesValid) {
    if (caloriesInput.trim() === '' || parsedEnergy === 0) {
      caloriesError = `Energy must be greater than 0 ${energyUnit}.`;
    } else if (parsedEnergy > maxEnergy) {
      caloriesError = `Energy should be ${maxEnergy.toLocaleString('en-US')} ${energyUnit} or less.`;
    }
  }

  const handleCaloriesChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 5);
    setCaloriesInput(digitsOnly);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setTouchedCalories(true);
    if (!isFormValid) return;

    const caloriesInKcal = Math.max(
      1,
      Math.round(toKcal(parsedEnergy, energyUnit))
    );

    const newFood: MyFCDFood = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      servingSize: servingSize.trim() || '1 serving',
      calories: caloriesInKcal,
      protein: parseOptionalMacro(proteinInput),
      carbs: parseOptionalMacro(carbsInput),
      fat: parseOptionalMacro(fatInput),
      category,
      source: 'Custom',
      isCustom: true,
    };

    onSave(newFood, alsoLog);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-safe">
      {/* Main Food Details — iOS Inset Grouped Card */}
      <section aria-label="Custom food details" className="space-y-1.5">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Food Details
        </h3>

        <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
          {/* Food Name */}
          <label className="flex items-center justify-between gap-3 px-4 py-2 min-h-[54px] cursor-text">
            <span className="text-[15px] font-normal text-[#1C1C1E] dark:text-white shrink-0">
              Name
            </span>
            <input
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g., Homemade Chicken Rice"
              aria-label="Food name"
              autoFocus
              className="flex-1 min-w-0 min-h-10 rounded-[8px] px-2 text-right text-[15px] font-medium text-[#1C1C1E] dark:text-white placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
            />
          </label>

          {/* Energy */}
          <div className="px-4">
            <label className="flex items-center justify-between gap-3 py-2 min-h-[54px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
              <span className="text-[15px] font-normal text-[#1C1C1E] dark:text-white shrink-0">
                {energyUnit === 'kJ' ? 'Energy' : 'Calories'}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={caloriesInput}
                  onChange={(event) => handleCaloriesChange(event.target.value)}
                  onBlur={() => setTouchedCalories(true)}
                  placeholder="0"
                  aria-label={`Energy in ${energyUnit}`}
                  aria-invalid={Boolean(caloriesError)}
                  className={`w-28 min-h-10 rounded-[8px] px-2 text-right text-[16px] font-semibold tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition ${
                    caloriesError
                      ? 'text-[#FF3B30] dark:text-[#FF453A]'
                      : 'text-[#1C1C1E] dark:text-white'
                  }`}
                />
                <span className="text-[14px] text-[#8E8E93] dark:text-[#98989D] shrink-0">
                  {energyUnit}
                </span>
              </div>
            </label>
          </div>

          {/* Serving Size */}
          <div className="px-4">
            <label className="flex items-center justify-between gap-3 py-2 min-h-[54px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
              <span className="text-[15px] font-normal text-[#1C1C1E] dark:text-white shrink-0">
                Serving
              </span>
              <input
                type="text"
                value={servingSize}
                onChange={(event) => setServingSize(event.target.value)}
                placeholder="1 serving"
                aria-label="Serving size (optional)"
                className="flex-1 min-w-0 min-h-10 rounded-[8px] px-2 text-right text-[15px] font-normal text-[#1C1C1E] dark:text-white placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
              />
            </label>
          </div>
        </div>

        {caloriesError && (
          <p
            role="alert"
            className="px-2 text-[12px] font-medium text-[#FF3B30] dark:text-[#FF453A]"
          >
            {caloriesError}
          </p>
        )}
      </section>

      {/* Optional Macros — Compact 3-Column Inline Card */}
      <section aria-label="Optional macronutrients" className="space-y-1.5">
        <div className="flex items-baseline justify-between px-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
            Macros
          </h3>
          <span className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
            Optional
          </span>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 grid grid-cols-3 divide-x divide-gray-100 dark:divide-[#38383A] overflow-hidden">
          <label className="flex flex-col items-center px-2.5 py-2.5 cursor-text">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#007AFF] dark:bg-[#0A84FF]" />
              Protein
            </span>
            <div className="mt-1 flex items-baseline justify-center gap-0.5 w-full">
              <input
                type="text"
                inputMode="decimal"
                value={proteinInput}
                onChange={(event) =>
                  setProteinInput(sanitizeDecimal(event.target.value))
                }
                placeholder="0"
                aria-label="Protein in grams (optional)"
                className="w-12 min-h-9 rounded-[8px] px-1 text-center text-[16px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
              />
              <span className="text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                g
              </span>
            </div>
          </label>

          <label className="flex flex-col items-center px-2.5 py-2.5 cursor-text">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF9500] dark:bg-[#FF9F0A]" />
              Carbs
            </span>
            <div className="mt-1 flex items-baseline justify-center gap-0.5 w-full">
              <input
                type="text"
                inputMode="decimal"
                value={carbsInput}
                onChange={(event) =>
                  setCarbsInput(sanitizeDecimal(event.target.value))
                }
                placeholder="0"
                aria-label="Carbs in grams (optional)"
                className="w-12 min-h-9 rounded-[8px] px-1 text-center text-[16px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
              />
              <span className="text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                g
              </span>
            </div>
          </label>

          <label className="flex flex-col items-center px-2.5 py-2.5 cursor-text">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#AF52DE] dark:bg-[#BF5AF2]" />
              Fat
            </span>
            <div className="mt-1 flex items-baseline justify-center gap-0.5 w-full">
              <input
                type="text"
                inputMode="decimal"
                value={fatInput}
                onChange={(event) =>
                  setFatInput(sanitizeDecimal(event.target.value))
                }
                placeholder="0"
                aria-label="Fat in grams (optional)"
                className="w-12 min-h-9 rounded-[8px] px-1 text-center text-[16px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
              />
              <span className="text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                g
              </span>
            </div>
          </label>
        </div>
      </section>

      {/* Category Pill Selector */}
      <section aria-label="Category" className="space-y-2">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Category
        </h3>

        <div
          role="radiogroup"
          aria-label="Select food category"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-0.5"
        >
          {CATEGORY_OPTIONS.map((option) => {
            const isSelected = category === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setCategory(option)}
                className={`shrink-0 min-h-9 rounded-full px-3.5 text-[13px] font-semibold tracking-[-0.01em] whitespace-nowrap active:scale-[0.97] transition ${
                  isSelected
                    ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                    : 'bg-white dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-white border border-black/[0.06] dark:border-white/10'
                }`}
              >
                {option}
              </button>
            );
          })}
        </div>
      </section>

      {/* Quick Log iOS Switch */}
      <section className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[15px] font-normal tracking-[-0.01em] text-[#1C1C1E] dark:text-white leading-tight">
              Also log to {mealLabel}
            </p>
            <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5">
              {dateLabel
                ? `Adds 1 serving to ${dateLabel}`
                : 'Adds 1 serving right away'}
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={alsoLog}
            aria-label={`Also log to ${mealLabel}`}
            onClick={() => setAlsoLog((prev) => !prev)}
            className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus:outline-none ${
              alsoLog
                ? 'bg-[#34C759] dark:bg-[#30D158]'
                : 'bg-[#E9E9EA] dark:bg-[#39393D]'
            }`}
          >
            <span
              className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)] transition-transform duration-200 ${
                alsoLog ? 'translate-x-[20px]' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Primary Action CTA */}
      <div className="pt-1 space-y-2">
        <button
          type="submit"
          disabled={!isFormValid}
          className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[16px] font-semibold tracking-[-0.015em] active:scale-[0.98] active:bg-[#0071EB] dark:active:bg-[#1A8FFF] disabled:opacity-35 disabled:pointer-events-none transition"
        >
          {alsoLog ? `Save & Add to ${mealLabel}` : 'Save Custom Food'}
        </button>

        <p className="px-2 text-center text-[12px] text-[#8E8E93] dark:text-[#98989D]">
          Saved custom foods stay in your My Foods library for future logging.
        </p>
      </div>
    </form>
  );
}
