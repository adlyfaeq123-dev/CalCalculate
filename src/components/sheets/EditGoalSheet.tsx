import { useEffect, useMemo, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { CalculatorProfile } from '../../types/nutrition';
import {
  calculateBmrAndTdee,
  SAFE_MIN_RECOMMENDED_GOAL,
} from '../../utils/bmr';
import {
  formatEnergy,
  formatEnergyNumber,
  GOAL_CONFIG_BY_UNIT,
  toDisplayEnergy,
  toKcal,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { MAX_DAILY_GOAL, MIN_DAILY_GOAL } from '../../utils/storage';
import { MotionSheet } from '../ui/MotionSheet';
import { BmrCalculatorForm } from './BmrCalculatorForm';

export type GoalSheetMode = 'manual' | 'calculate';

interface EditGoalSheetProps {
  isOpen: boolean;
  initialMode?: GoalSheetMode;
  currentGoal: number;
  energyUnit: EnergyUnit;
  calculatorProfile: CalculatorProfile;
  onChangeCalculatorProfile: (next: CalculatorProfile) => void;
  onSave: (nextGoal: number) => void;
  onClose: () => void;
}

const MODE_OPTIONS: { id: GoalSheetMode; label: string }[] = [
  { id: 'manual', label: 'Manual' },
  { id: 'calculate', label: 'Calculate' },
];

export function EditGoalSheet({
  isOpen,
  initialMode = 'manual',
  currentGoal,
  energyUnit,
  calculatorProfile,
  onChangeCalculatorProfile,
  onSave,
  onClose,
}: EditGoalSheetProps) {
  const unitConfig = GOAL_CONFIG_BY_UNIT[energyUnit];
  const [mode, setMode] = useState<GoalSheetMode>(initialMode);
  const [inputValue, setInputValue] = useState<string>(() =>
    String(toDisplayEnergy(currentGoal, energyUnit))
  );

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setInputValue(String(toDisplayEnergy(currentGoal, energyUnit)));
    }
  }, [isOpen, initialMode, currentGoal, energyUnit]);

  const calcResult = useMemo(
    () => calculateBmrAndTdee(calculatorProfile),
    [calculatorProfile]
  );

  const parsedValue =
    inputValue.trim() === '' ? NaN : Number.parseInt(inputValue, 10);
  const isManualValid =
    Number.isFinite(parsedValue) &&
    parsedValue >= unitConfig.min &&
    parsedValue <= unitConfig.max;

  let manualValidationMessage: string | null = null;
  if (inputValue.trim() === '' || parsedValue === 0) {
    manualValidationMessage = `Enter a daily goal between ${unitConfig.min.toLocaleString('en-US')} and ${unitConfig.max.toLocaleString('en-US')} ${energyUnit}.`;
  } else if (parsedValue < unitConfig.min) {
    manualValidationMessage = `Minimum daily goal is ${unitConfig.min.toLocaleString('en-US')} ${energyUnit}.`;
  } else if (parsedValue > unitConfig.max) {
    manualValidationMessage = `Maximum daily goal is ${unitConfig.max.toLocaleString('en-US')} ${energyUnit}.`;
  }

  const handleStep = (delta: number) => {
    const base = Number.isFinite(parsedValue)
      ? parsedValue
      : toDisplayEnergy(currentGoal, energyUnit);
    const next = Math.min(unitConfig.max, Math.max(unitConfig.min, base + delta));
    setInputValue(String(next));
  };

  const handleInputChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, unitConfig.maxDigits);
    setInputValue(digitsOnly);
  };

  const saveManualGoal = () => {
    if (!isManualValid) return;
    // Preserve exact stored kcal value if user didn't change the displayed number (prevents kJ round-trip drift)
    if (parsedValue === toDisplayEnergy(currentGoal, energyUnit)) {
      onClose();
      return;
    }
    const goalInKcal = Math.min(
      MAX_DAILY_GOAL,
      Math.max(MIN_DAILY_GOAL, Math.round(toKcal(parsedValue, energyUnit)))
    );
    onSave(goalInKcal);
    onClose();
  };

  const handleManualSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (mode !== 'manual') return;
    saveManualGoal();
  };

  const handleApplyCalculated = () => {
    if (!calcResult.isValid) return;
    onSave(calcResult.recommendedGoal);
    onClose();
  };

  const canDecrement =
    !Number.isFinite(parsedValue) || parsedValue > unitConfig.min;
  const canIncrement =
    !Number.isFinite(parsedValue) || parsedValue < unitConfig.max;

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="edit-goal-sheet-title"
      dismissLabel="Dismiss daily calorie goal sheet"
      maxHeightClass="max-h-[90dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Top Chrome: Handle + Nav Bar + Mode Switcher */}
          <div className="shrink-0 bg-[#F2F2F7]/90 dark:bg-[#1C1C1E]/90 border-b border-black/[0.05] dark:border-white/10">
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
            </div>

          <div className="flex items-center justify-between gap-2 px-4 py-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-12 flex items-center justify-start text-[16px] font-normal text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white active:opacity-60 transition"
            >
              Cancel
            </button>

            <h2
              id="edit-goal-sheet-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white whitespace-nowrap"
            >
              Daily Calorie Goal
            </h2>

            {mode === 'manual' ? (
              <button
                type="button"
                onClick={saveManualGoal}
                disabled={!isManualValid}
                className="min-h-11 min-w-12 flex items-center justify-end text-[16px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 disabled:text-[#007AFF]/35 dark:disabled:text-[#0A84FF]/35 disabled:pointer-events-none transition"
              >
                Save
              </button>
            ) : (
              <div className="min-w-12" aria-hidden="true" />
            )}
          </div>

          {/* iOS Mode Segmented Control: Manual | Calculate */}
          <div className="px-4 pt-1 pb-3">
            <div
              role="tablist"
              aria-label="Goal setting mode"
              className="grid grid-cols-2 gap-0.5 rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5"
            >
              {MODE_OPTIONS.map((option) => {
                const isSelected = mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setMode(option.id)}
                    className={`min-h-9 rounded-[8px] text-[13px] font-semibold tracking-[-0.01em] transition active:scale-[0.98] ${
                      isSelected
                        ? 'bg-white dark:bg-[#636366] text-[#1C1C1E] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                        : 'text-[#1C1C1E]/70 dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {mode === 'manual' ? (
          /* Manual Mode */
          <form
            onSubmit={handleManualSubmit}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe"
          >
            <div className="space-y-4 pb-4">
              {/* Large Numeric Input + Circular Steppers */}
              <div className="rounded-[20px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-4 py-5">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleStep(-unitConfig.step)}
                    disabled={!canDecrement}
                    aria-label={`Decrease daily goal by ${unitConfig.step} ${energyUnit}`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F2F2F7] dark:bg-[#3A3A3C] text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/12 dark:hover:bg-[#0A84FF]/20 active:scale-[0.94] disabled:text-[#C7C7CC] dark:disabled:text-[#636366] disabled:pointer-events-none transition"
                  >
                    <Minus className="h-5 w-5" strokeWidth={2.2} />
                  </button>

                  <div className="flex-1 min-w-0 flex flex-col items-center">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={inputValue}
                      onChange={(event) => handleInputChange(event.target.value)}
                      aria-label={`Daily energy goal in ${energyUnit}`}
                      aria-invalid={!isManualValid}
                      placeholder={unitConfig.placeholder}
                      className={`w-full max-w-[176px] rounded-[12px] bg-transparent px-2 py-1 text-center font-display ${
                        energyUnit === 'kJ' ? 'text-[34px]' : 'text-[40px]'
                      } font-bold tracking-[-0.03em] tabular-nums leading-none placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 transition ${
                        isManualValid
                          ? 'text-[#1C1C1E] dark:text-white focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40'
                          : 'text-[#FF3B30] dark:text-[#FF453A] focus:ring-[#FF3B30]/30 dark:focus:ring-[#FF453A]/40'
                      }`}
                    />
                    <span className="text-[13px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-1.5">
                      {energyUnit} / day
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStep(unitConfig.step)}
                    disabled={!canIncrement}
                    aria-label={`Increase daily goal by ${unitConfig.step} ${energyUnit}`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F2F2F7] dark:bg-[#3A3A3C] text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/12 dark:hover:bg-[#0A84FF]/20 active:scale-[0.94] disabled:text-[#C7C7CC] dark:disabled:text-[#636366] disabled:pointer-events-none transition"
                  >
                    <Plus className="h-5 w-5" strokeWidth={2.2} />
                  </button>
                </div>

                {manualValidationMessage ? (
                  <p
                    role="alert"
                    className="mt-3 text-center text-[13px] font-medium text-[#FF3B30] dark:text-[#FF453A]"
                  >
                    {manualValidationMessage}
                  </p>
                ) : (
                  <p className="mt-3 text-center text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                    Adjust in {unitConfig.step} {energyUnit} steps or tap the
                    number to type
                  </p>
                )}
              </div>

              {/* Quick Presets */}
              <div className="space-y-2">
                <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                  Quick Presets ({energyUnit})
                </p>
                <div className="grid grid-cols-5 gap-1.5">
                  {unitConfig.presets.map((preset) => {
                    const isSelected = parsedValue === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setInputValue(String(preset))}
                        className={`min-h-11 rounded-[12px] px-0.5 text-[12px] sm:text-[13px] font-semibold tabular-nums whitespace-nowrap active:scale-[0.97] transition ${
                          isSelected
                            ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                            : 'bg-white dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-white border border-black/[0.06] dark:border-white/10 hover:bg-black/[0.02] dark:hover:bg-[#3A3A3C]'
                        }`}
                      >
                        {preset.toLocaleString('en-US')}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="px-2 text-center text-[12px] leading-relaxed text-[#8E8E93] dark:text-[#98989D]">
                Not sure what to pick? Switch to{' '}
                <button
                  type="button"
                  onClick={() => setMode('calculate')}
                  className="font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:underline"
                >
                  Calculate
                </button>{' '}
                for a BMR &amp; TDEE recommendation.
              </p>
            </div>
          </form>
        ) : (
          /* Calculate Mode: Scrollable Form + Docked Live Summary Footer */
          <>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3.5 pb-4">
              <BmrCalculatorForm
                profile={calculatorProfile}
                energyUnit={energyUnit}
                onChange={onChangeCalculatorProfile}
              />
            </div>

            {/* Docked Apple Health Live Results Summary + Apply CTA */}
            <div className="shrink-0 bg-[#F2F2F7]/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border-t border-black/[0.06] dark:border-white/10 px-4 pt-3 pb-safe space-y-2.5">
              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-4 py-3">
                {calcResult.isValid ? (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                          Recommended Goal
                        </p>
                        <p className="font-display text-[24px] font-bold tracking-[-0.025em] text-[#34C759] dark:text-[#30D158] tabular-nums whitespace-nowrap leading-tight mt-0.5">
                          {formatEnergyNumber(
                            calcResult.recommendedGoal,
                            energyUnit
                          )}
                          <span className="text-[13px] font-semibold text-[#8E8E93] dark:text-[#98989D] ml-1">
                            {energyUnit}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 border-l border-gray-100 dark:border-[#38383A] pl-3">
                        <div className="text-right">
                          <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                            BMR
                          </p>
                          <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums whitespace-nowrap">
                            {formatEnergyNumber(calcResult.bmr, energyUnit)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                            TDEE
                          </p>
                          <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums whitespace-nowrap">
                            {formatEnergyNumber(calcResult.tdee, energyUnit)}
                          </p>
                        </div>
                      </div>
                    </div>

                    {calcResult.floorTriggered && (
                      <p className="mt-2 pt-2 border-t border-gray-100 dark:border-[#38383A] text-[11px] text-[#8E8E93] dark:text-[#98989D]">
                        Safe minimum floor of{' '}
                        {formatEnergy(SAFE_MIN_RECOMMENDED_GOAL, energyUnit)}{' '}
                        applied.
                      </p>
                    )}
                  </>
                ) : (
                  <p
                    role="alert"
                    className="py-1 text-center text-[13px] font-medium text-[#FF3B30] dark:text-[#FF453A]"
                  >
                    {calcResult.errorMessage}
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={!calcResult.isValid}
                onClick={handleApplyCalculated}
                className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15px] font-semibold tracking-[-0.015em] tabular-nums active:scale-[0.98] active:bg-[#0071EB] dark:active:bg-[#1A8FFF] disabled:opacity-35 disabled:pointer-events-none transition"
              >
                {calcResult.isValid
                  ? `Apply ${formatEnergy(calcResult.recommendedGoal, energyUnit)} as Daily Goal`
                  : 'Enter Valid Metrics to Apply'}
              </button>
            </div>
          </>
        )}
        </>
      )}
    </MotionSheet>
  );
}
