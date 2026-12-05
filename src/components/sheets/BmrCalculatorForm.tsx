import { Check } from 'lucide-react';
import type { BiologicalSex, CalculatorProfile } from '../../types/nutrition';
import { ACTIVITY_OPTIONS, WEIGHT_GOAL_OPTIONS } from '../../utils/bmr';
import {
  formatSignedEnergyDelta,
  type EnergyUnit,
} from '../../utils/energyUtils';

interface BmrCalculatorFormProps {
  profile: CalculatorProfile;
  energyUnit: EnergyUnit;
  onChange: (next: CalculatorProfile) => void;
}

const SEX_OPTIONS: { id: BiologicalSex; label: string }[] = [
  { id: 'male', label: 'Male' },
  { id: 'female', label: 'Female' },
];

function sanitizeInteger(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 3);
}

function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const [whole = '', ...rest] = cleaned.split('.');
  if (rest.length === 0) {
    return whole.slice(0, 3);
  }
  return `${whole.slice(0, 3)}.${rest.join('').slice(0, 1)}`;
}

export function BmrCalculatorForm({
  profile,
  energyUnit,
  onChange,
}: BmrCalculatorFormProps) {
  return (
    <div className="space-y-4">
      {/* Body Metrics — iOS Inset Grouped Card */}
      <section aria-label="Body metrics" className="space-y-1.5">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Body Metrics
        </h3>

        <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
          {/* Sex row */}
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 min-h-[52px]">
            <span className="text-[15px] font-normal text-[#1C1C1E] dark:text-white">
              Sex
            </span>
            <div
              role="radiogroup"
              aria-label="Biological sex"
              className="grid grid-cols-2 gap-0.5 rounded-[9px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5 w-[168px]"
            >
              {SEX_OPTIONS.map((option) => {
                const isSelected = profile.sex === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onChange({ ...profile, sex: option.id })}
                    className={`min-h-8 rounded-[7px] text-[13px] font-semibold transition active:scale-[0.98] ${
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

          {/* Age row */}
          <div className="px-4">
            <label className="flex items-center justify-between gap-3 py-2 min-h-[52px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
              <span className="text-[15px] font-normal text-[#1C1C1E] dark:text-white">
                Age
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={profile.age}
                  onChange={(event) =>
                    onChange({
                      ...profile,
                      age: sanitizeInteger(event.target.value),
                    })
                  }
                  placeholder="28"
                  aria-label="Age in years"
                  className="w-20 min-h-9 rounded-[8px] px-2 text-right text-[16px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                />
                <span className="w-7 text-[14px] text-[#8E8E93] dark:text-[#98989D]">
                  yrs
                </span>
              </div>
            </label>
          </div>

          {/* Weight row */}
          <div className="px-4">
            <label className="flex items-center justify-between gap-3 py-2 min-h-[52px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
              <span className="text-[15px] font-normal text-[#1C1C1E] dark:text-white">
                Weight
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={profile.weight}
                  onChange={(event) =>
                    onChange({
                      ...profile,
                      weight: sanitizeDecimal(event.target.value),
                    })
                  }
                  placeholder="70"
                  aria-label="Weight in kilograms"
                  className="w-20 min-h-9 rounded-[8px] px-2 text-right text-[16px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                />
                <span className="w-7 text-[14px] text-[#8E8E93] dark:text-[#98989D]">
                  kg
                </span>
              </div>
            </label>
          </div>

          {/* Height row */}
          <div className="px-4">
            <label className="flex items-center justify-between gap-3 py-2 min-h-[52px] border-t border-gray-100 dark:border-[#38383A] cursor-text">
              <span className="text-[15px] font-normal text-[#1C1C1E] dark:text-white">
                Height
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={profile.height}
                  onChange={(event) =>
                    onChange({
                      ...profile,
                      height: sanitizeDecimal(event.target.value),
                    })
                  }
                  placeholder="172"
                  aria-label="Height in centimeters"
                  className="w-20 min-h-9 rounded-[8px] px-2 text-right text-[16px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:bg-[#F2F2F7] dark:focus:bg-[#3A3A3C] transition"
                />
                <span className="w-7 text-[14px] text-[#8E8E93] dark:text-[#98989D]">
                  cm
                </span>
              </div>
            </label>
          </div>
        </div>
      </section>

      {/* Activity Level — Selectable iOS Grouped List */}
      <section aria-label="Activity level" className="space-y-1.5">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Activity Level
        </h3>

        <div
          role="radiogroup"
          aria-label="Select activity level"
          className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden"
        >
          {ACTIVITY_OPTIONS.map((option, idx) => {
            const isSelected = profile.activityLevel === option.id;
            return (
              <div key={option.id} className="pl-4 pr-3.5">
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() =>
                    onChange({ ...profile, activityLevel: option.id })
                  }
                  className={`w-full min-h-[54px] flex items-center justify-between gap-3 py-2.5 text-left active:opacity-70 transition ${
                    idx > 0
                      ? 'border-t border-gray-100 dark:border-[#38383A]'
                      : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium tracking-[-0.01em] text-[#1C1C1E] dark:text-white leading-tight">
                      {option.label}
                    </p>
                    <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-snug">
                      {option.subtitle}
                    </p>
                  </div>
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center">
                    {isSelected && (
                      <Check
                        className="h-[18px] w-[18px] text-[#007AFF] dark:text-[#0A84FF]"
                        strokeWidth={2.4}
                      />
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Weight Goal — Selectable Pill Cards */}
      <section aria-label="Weight goal" className="space-y-1.5">
        <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
          Weight Goal
        </h3>

        <div
          role="radiogroup"
          aria-label="Select weight goal"
          className="grid grid-cols-3 gap-2"
        >
          {WEIGHT_GOAL_OPTIONS.map((option) => {
            const isSelected = profile.weightGoal === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() =>
                  onChange({ ...profile, weightGoal: option.id })
                }
                className={`min-h-[60px] flex flex-col items-center justify-center rounded-2xl px-2 py-2.5 text-center active:scale-[0.97] transition ${
                  isSelected
                    ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                    : 'bg-white dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-white border border-black/[0.06] dark:border-white/10 hover:bg-black/[0.02] dark:hover:bg-[#3A3A3C]'
                }`}
              >
                <span className="text-[13px] font-semibold tracking-[-0.01em] leading-tight">
                  {option.label}
                </span>
                <span
                  className={`text-[11px] font-medium tabular-nums mt-1 leading-none whitespace-nowrap ${
                    isSelected
                      ? 'text-white/80'
                      : 'text-[#8E8E93] dark:text-[#98989D]'
                  }`}
                >
                  {option.offset === 0
                    ? option.deltaLabel
                    : formatSignedEnergyDelta(option.offset, energyUnit)}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
