import { useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Minus, Plus, Trash2 } from 'lucide-react';
import type { WeightByDate } from '../../types/nutrition';
import {
  clampToTodayDateKey,
  formatDateHeaderMeta,
  shiftDateKey,
} from '../../utils/dateUtils';
import { hapticLight, hapticSuccess, hapticTap } from '../../utils/haptics';
import { playDelete, playError, playTap } from '../../utils/soundEffects';
import { MAX_WEIGHT_KG, MIN_WEIGHT_KG, roundWeightKg } from '../../utils/storage';
import { formatWeightKg, getLatestWeightEntry } from '../../utils/weightUtils';
import { MotionSheet } from '../ui/MotionSheet';

interface LogWeightSheetProps {
  isOpen: boolean;
  initialDate: string;
  todayDate: string;
  weightByDate: WeightByDate;
  fallbackWeightStr: string;
  onSaveWeight: (dateKey: string, weightKg: number) => void;
  onDeleteWeight: (dateKey: string) => void;
  onClose: () => void;
}

function sanitizeWeightInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const [whole = '', ...rest] = cleaned.split('.');
  if (rest.length === 0) {
    return whole.slice(0, 3);
  }
  return `${whole.slice(0, 3)}.${rest.join('').slice(0, 1)}`;
}

export function LogWeightSheet({
  isOpen,
  initialDate,
  todayDate,
  weightByDate,
  fallbackWeightStr,
  onSaveWeight,
  onDeleteWeight,
  onClose,
}: LogWeightSheetProps) {
  const [targetDate, setTargetDate] = useState<string>(initialDate);
  const [weightInput, setWeightInput] = useState<string>('');

  const resolvePrefillWeight = (dateKey: string): string => {
    const existing = weightByDate[dateKey];
    if (typeof existing === 'number' && Number.isFinite(existing)) {
      return formatWeightKg(existing);
    }
    const latest = getLatestWeightEntry(weightByDate);
    if (latest) {
      return formatWeightKg(latest.weightKg);
    }
    const parsedFallback = Number.parseFloat(fallbackWeightStr);
    if (
      Number.isFinite(parsedFallback) &&
      parsedFallback >= MIN_WEIGHT_KG &&
      parsedFallback <= MAX_WEIGHT_KG
    ) {
      return formatWeightKg(parsedFallback);
    }
    return '70.0';
  };

  useEffect(() => {
    if (isOpen) {
      const clamped = clampToTodayDateKey(initialDate);
      setTargetDate(clamped);
      setWeightInput(resolvePrefillWeight(clamped));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialDate]);

  const handleChangeDate = (nextDateKey: string) => {
    const clamped = clampToTodayDateKey(nextDateKey);
    setTargetDate(clamped);
    setWeightInput(resolvePrefillWeight(clamped));
  };

  const existingEntryForDate = weightByDate[targetDate];
  const hasExistingEntry =
    typeof existingEntryForDate === 'number' &&
    Number.isFinite(existingEntryForDate);

  const parsedWeight =
    weightInput.trim() === '' ? NaN : Number.parseFloat(weightInput);
  const isValid =
    Number.isFinite(parsedWeight) &&
    parsedWeight >= MIN_WEIGHT_KG &&
    parsedWeight <= MAX_WEIGHT_KG;

  let validationMessage: string | null = null;
  if (weightInput.trim() === '' || !Number.isFinite(parsedWeight)) {
    validationMessage = `Enter a weight between ${MIN_WEIGHT_KG} and ${MAX_WEIGHT_KG} kg.`;
  } else if (parsedWeight < MIN_WEIGHT_KG) {
    validationMessage = `Minimum weight is ${MIN_WEIGHT_KG} kg.`;
  } else if (parsedWeight > MAX_WEIGHT_KG) {
    validationMessage = `Maximum weight is ${MAX_WEIGHT_KG} kg.`;
  }

  const handleStep = (delta: number) => {
    hapticLight();
    playTap();
    const base = Number.isFinite(parsedWeight) ? parsedWeight : 70.0;
    const next = Math.min(
      MAX_WEIGHT_KG,
      Math.max(MIN_WEIGHT_KG, roundWeightKg(base + delta))
    );
    setWeightInput(formatWeightKg(next));
  };

  const handleSubmit = (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!isValid) {
      playError();
      return;
    }
    hapticSuccess();
    onSaveWeight(targetDate, roundWeightKg(parsedWeight));
    onClose();
  };

  const handleDelete = () => {
    if (!hasExistingEntry) return;
    hapticTap();
    playDelete();
    onDeleteWeight(targetDate);
    onClose();
  };

  const dateMeta = formatDateHeaderMeta(targetDate);
  const isViewingToday = targetDate >= todayDate;

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="log-weight-sheet-title"
      dismissLabel="Dismiss log weight sheet"
      maxHeightClass="max-h-[85dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Header */}
          <div className="shrink-0 bg-[#F2F2F7]/90 dark:bg-[#1C1C1E]/90 border-b border-black/[0.05] dark:border-white/10">
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-1.5 pb-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 min-w-14 flex items-center justify-start text-[16px] font-normal text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white active:opacity-60 transition"
              >
                Cancel
              </button>

              <h2
                id="log-weight-sheet-title"
                className="flex-1 min-w-0 text-center text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white truncate"
              >
                {hasExistingEntry ? 'Edit Weight' : 'Log Weight'}
              </h2>

              <button
                type="button"
                disabled={!isValid}
                onClick={() => handleSubmit()}
                className="min-h-11 min-w-14 flex items-center justify-end text-[16px] font-semibold accent-text active:opacity-60 disabled:opacity-35 disabled:pointer-events-none transition"
              >
                Save
              </button>
            </div>
          </div>

          {/* Form Body */}
          <form
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe space-y-4"
          >
            {/* Date Selector Card */}
            <section aria-label="Select date" className="space-y-1.5">
              <div className="flex items-center justify-between px-2">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                  Date
                </h3>
                {!isViewingToday && (
                  <button
                    type="button"
                    onClick={() => handleChangeDate(todayDate)}
                    className="text-[12px] font-semibold accent-text active:opacity-60 transition"
                  >
                    Jump to Today
                  </button>
                )}
              </div>

              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-2 py-1.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  aria-label="Previous day"
                  onClick={() => {
                    hapticLight();
                    playTap();
                    handleChangeDate(shiftDateKey(targetDate, -1));
                  }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl accent-text hover:bg-black/[0.04] dark:hover:bg-white/[0.06] active:scale-[0.94] transition"
                >
                  <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
                </button>

                <label className="relative flex-1 min-w-0 flex items-center justify-center gap-1.5 min-h-11 rounded-xl px-2 hover:bg-black/[0.03] dark:hover:bg-white/[0.05] cursor-pointer transition">
                  <Calendar
                    className="h-4 w-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                    strokeWidth={2}
                  />
                  <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white truncate">
                    {dateMeta.switcherLabel}
                  </span>
                  {(dateMeta.isToday || dateMeta.isYesterday) && (
                    <span className="text-[13px] text-[#8E8E93] dark:text-[#98989D] shrink-0">
                      · {dateMeta.shortDate}
                    </span>
                  )}
                  <input
                    type="date"
                    value={targetDate}
                    max={todayDate}
                    aria-label="Choose weight log date"
                    onChange={(event) => {
                      if (event.target.value) {
                        handleChangeDate(event.target.value);
                      }
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </label>

                <button
                  type="button"
                  aria-label="Next day"
                  disabled={isViewingToday}
                  onClick={() => {
                    hapticLight();
                    playTap();
                    handleChangeDate(shiftDateKey(targetDate, 1));
                  }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl accent-text hover:bg-black/[0.04] dark:hover:bg-white/[0.06] active:scale-[0.94] disabled:opacity-30 disabled:pointer-events-none transition"
                >
                  <ChevronRight className="h-5 w-5" strokeWidth={2.2} />
                </button>
              </div>
            </section>

            {/* Large Numeric Weight Input + 0.1 kg Circular Steppers */}
            <div className="rounded-[20px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-4 py-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => handleStep(-0.1)}
                  disabled={
                    Number.isFinite(parsedWeight) &&
                    parsedWeight <= MIN_WEIGHT_KG
                  }
                  aria-label="Decrease weight by 0.1 kg"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F2F2F7] dark:bg-[#3A3A3C] accent-text hover:brightness-95 active:scale-[0.93] disabled:opacity-35 disabled:pointer-events-none transition"
                >
                  <Minus className="h-5 w-5" strokeWidth={2.2} />
                </button>

                <div className="flex-1 min-w-0 flex flex-col items-center">
                  <div className="flex items-baseline justify-center gap-1.5">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={weightInput}
                      onChange={(event) =>
                        setWeightInput(sanitizeWeightInput(event.target.value))
                      }
                      aria-label="Body weight in kilograms"
                      aria-invalid={!isValid}
                      placeholder="70.0"
                      className={`w-[138px] rounded-[12px] bg-transparent px-2 py-1 text-center font-display text-[40px] font-bold tracking-[-0.03em] tabular-nums leading-none placeholder:text-[#C7C7CC] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 transition ${
                        isValid
                          ? 'text-[#1C1C1E] dark:text-white focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40'
                          : 'text-[#FF3B30] dark:text-[#FF453A] focus:ring-[#FF3B30]/30 dark:focus:ring-[#FF453A]/40'
                      }`}
                    />
                    <span className="text-[18px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
                      kg
                    </span>
                  </div>
                  <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-1.5">
                    Adjust in 0.1 kg steps or tap to type
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleStep(0.1)}
                  disabled={
                    Number.isFinite(parsedWeight) &&
                    parsedWeight >= MAX_WEIGHT_KG
                  }
                  aria-label="Increase weight by 0.1 kg"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#F2F2F7] dark:bg-[#3A3A3C] accent-text hover:brightness-95 active:scale-[0.93] disabled:opacity-35 disabled:pointer-events-none transition"
                >
                  <Plus className="h-5 w-5" strokeWidth={2.2} />
                </button>
              </div>

              {validationMessage && (
                <p
                  role="alert"
                  className="mt-3 text-center text-[13px] font-medium text-[#FF3B30] dark:text-[#FF453A]"
                >
                  {validationMessage}
                </p>
              )}
            </div>

            {/* Primary Save Button + Optional Delete Entry */}
            <div className="space-y-2.5 pb-4">
              <button
                type="submit"
                disabled={!isValid}
                className="w-full min-h-12 rounded-[14px] cta-orange-btn text-white text-[16px] font-semibold tracking-[-0.015em] active:scale-[0.98] disabled:opacity-35 disabled:pointer-events-none hover:brightness-105 transition"
              >
                Save Weight
              </button>

              {hasExistingEntry && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="w-full min-h-11 rounded-[12px] text-[14px] font-semibold text-[#FF3B30] dark:text-[#FF453A] hover:bg-[#FF3B30]/[0.06] dark:hover:bg-[#FF453A]/10 flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={2} />
                  <span>Delete Entry</span>
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </MotionSheet>
  );
}
