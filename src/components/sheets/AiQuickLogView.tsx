import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Camera,
  Check,
  KeyRound,
  RefreshCw,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  compressMealImage,
  estimateMealWithGemini,
  type CompressedMealPhoto,
  type EstimatedMealItem,
  type EstimationConfidence,
  type MealEstimationResult,
} from '../../services/aiMealEstimator';
import type { MyFCDFood } from '../../types/nutrition';
import { formatMacroGrams, roundMacro } from '../../utils/calories';
import {
  formatEnergy,
  formatEnergyNumber,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticLight, hapticSuccess, hapticTap } from '../../utils/haptics';
import { playError, playTap } from '../../utils/soundEffects';

export interface ConfirmedAiLogEntry {
  food: MyFCDFood;
  servings: number;
}

interface AiQuickLogViewProps {
  apiKey: string;
  isOnline: boolean;
  mealLabel: string;
  energyUnit: EnergyUnit;
  initialDescription?: string;
  onOpenAiCoachSetup: () => void;
  onConfirmLogItems: (entries: ConfirmedAiLogEntry[]) => void;
}

const SERVING_MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

const CONFIDENCE_STYLE: Record<
  EstimationConfidence,
  { label: string; className: string }
> = {
  high: {
    label: 'High confidence',
    className:
      'bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#1E8E3E] dark:text-[#30D158]',
  },
  medium: {
    label: 'Medium confidence',
    className:
      'bg-[#FF9500]/14 dark:bg-[#FF9F0A]/20 text-[#B25000] dark:text-[#FFB340]',
  },
  low: {
    label: 'Low confidence',
    className:
      'bg-[#FF3B30]/12 dark:bg-[#FF453A]/20 text-[#D70015] dark:text-[#FF6482]',
  },
};

export function AiQuickLogView({
  apiKey,
  isOnline,
  mealLabel,
  energyUnit,
  initialDescription = '',
  onOpenAiCoachSetup,
  onConfirmLogItems,
}: AiQuickLogViewProps) {
  const [description, setDescription] = useState(initialDescription);
  const [photo, setPhoto] = useState<CompressedMealPhoto | null>(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [isEstimating, setIsEstimating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [result, setResult] = useState<MealEstimationResult | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [multipliers, setMultipliers] = useState<Record<string, number>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasApiKey = apiKey.trim().length > 0;
  const canEstimate =
    hasApiKey &&
    isOnline &&
    !isCompressing &&
    !isEstimating &&
    (Boolean(photo) || description.trim().length > 0);

  const handlePhotoChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage(null);
    setIsCompressing(true);
    try {
      const compressed = await compressMealImage(file);
      setPhoto(compressed);
      hapticLight();
      playTap();
    } catch (err) {
      playError();
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not process meal photo.'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const handleClearPhoto = () => {
    hapticLight();
    playTap();
    setPhoto(null);
  };

  const handleEstimate = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (!canEstimate) return;

    hapticTap();
    playTap();
    setErrorMessage(null);
    setIsEstimating(true);
    try {
      const estimation = await estimateMealWithGemini({
        apiKey,
        description,
        photo,
      });
      setResult(estimation);
      setCheckedIds(new Set(estimation.items.map((item) => item.id)));
      const initialMultipliers: Record<string, number> = {};
      for (const item of estimation.items) {
        initialMultipliers[item.id] = 1;
      }
      setMultipliers(initialMultipliers);
      hapticSuccess();
      playTap();
    } catch (err) {
      playError();
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to estimate meal.'
      );
    } finally {
      setIsEstimating(false);
    }
  };

  const handleToggleItem = (id: string) => {
    hapticLight();
    playTap();
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleSetMultiplier = (id: string, mult: number) => {
    hapticLight();
    playTap();
    setMultipliers((prev) => ({ ...prev, [id]: mult }));
    // Ensure item is checked when user explicitly adjusts its portion
    setCheckedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  const checkedTotals = useMemo(() => {
    if (!result) {
      return { count: 0, calories: 0, protein: 0, carbs: 0, fat: 0 };
    }
    let count = 0;
    let calories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;

    for (const item of result.items) {
      if (!checkedIds.has(item.id)) continue;
      const mult = multipliers[item.id] ?? 1;
      count += 1;
      calories += Math.round(item.calories * mult);
      protein += item.protein * mult;
      carbs += item.carbs * mult;
      fat += item.fat * mult;
    }

    return {
      count,
      calories,
      protein: roundMacro(protein),
      carbs: roundMacro(carbs),
      fat: roundMacro(fat),
    };
  }, [result, checkedIds, multipliers]);

  const handleConfirmLog = () => {
    if (!result || checkedTotals.count === 0) return;

    const entries: ConfirmedAiLogEntry[] = result.items
      .filter((item) => checkedIds.has(item.id))
      .map((item: EstimatedMealItem) => {
        const mult = multipliers[item.id] ?? 1;
        const food: MyFCDFood = {
          id: item.id,
          name: item.name,
          servingSize: item.servingSize,
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          fat: item.fat,
          category: 'Custom',
          source: 'AI Estimate',
        };
        return {
          food,
          servings: mult,
        };
      });

    hapticSuccess();
    onConfirmLogItems(entries);
  };

  // No Gemini API key configured -> clean inline prompt with 1-tap shortcut
  if (!hasApiKey) {
    return (
      <div className="space-y-4 pb-safe">
        <div className="rounded-[20px] p-[1.5px] ai-iridescent-border">
          <div className="rounded-[18.5px] bg-white/90 dark:bg-[#2C2C2E]/95 p-5 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#007AFF]/18 via-[#AF52DE]/20 to-[#FF2D55]/18 dark:from-[#0A84FF]/24 dark:via-[#BF5AF2]/26 dark:to-[#FF375F]/22 text-[#AF52DE] dark:text-[#DA8FFF]">
              <KeyRound className="h-6 w-6" strokeWidth={2} />
            </div>
            <div>
              <h3 className="text-[16px] font-semibold text-[#1C1C1E] dark:text-white">
                Add Your Gemini API Key
              </h3>
              <p className="mt-1 text-[13px] text-[#8E8E93] dark:text-[#98989D] leading-relaxed">
                AI Photo &amp; Text Quick-Log uses your personal Gemini API key
                to estimate calories and macros from meal photos or natural
                descriptions.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                hapticTap();
                onOpenAiCoachSetup();
              }}
              className="w-full min-h-12 rounded-[14px] accent-gradient-btn text-white text-[15px] font-semibold active:scale-[0.98] transition"
            >
              Add Gemini Key in Profile
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-safe">
      {/* Offline Guard Pill */}
      {!isOnline && (
        <div
          role="status"
          className="rounded-2xl bg-[#FF9500]/12 dark:bg-[#FF9F0A]/18 border border-[#FF9500]/25 dark:border-[#FF9F0A]/30 px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] font-semibold text-[#B25000] dark:text-[#FFB340]"
        >
          <WifiOff className="h-4 w-4 shrink-0" strokeWidth={2.2} />
          <span>Requires internet connection to estimate meals with Gemini.</span>
        </div>
      )}

      {/* Input Form (Photo + Natural-Language Description) */}
      <form onSubmit={handleEstimate} className="space-y-3.5">
        {/* Photo Capture / Upload Card */}
        <section aria-label="Meal photo" className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
              Meal Photo
            </span>
            <span className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
              Optional
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(event) => {
              void handlePhotoChange(event);
            }}
            className="sr-only"
            aria-label="Take photo or upload meal image"
          />

          {photo ? (
            <div className="relative rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/10 p-2.5 flex items-center gap-3">
              <img
                src={photo.dataUrl}
                alt="Selected meal preview"
                className="h-20 w-20 rounded-[12px] object-cover shrink-0 bg-black/10"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white truncate">
                  Meal photo ready
                </p>
                <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] tabular-nums mt-0.5">
                  {photo.width}×{photo.height} · ~{photo.sizeKb} KB JPEG
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1.5 text-[12px] font-semibold accent-text active:opacity-60 transition"
                >
                  Change photo
                </button>
              </div>
              <button
                type="button"
                onClick={handleClearPhoto}
                aria-label="Clear meal photo"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.07] dark:bg-white/12 text-[#1C1C1E] dark:text-white active:scale-90 transition"
              >
                <X className="h-4 w-4" strokeWidth={2.3} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isCompressing || isEstimating}
              onClick={() => fileInputRef.current?.click()}
              className="w-full rounded-2xl bg-gradient-to-br from-[#007AFF]/[0.08] via-[#AF52DE]/[0.08] to-[#FF2D55]/[0.08] dark:from-[#0A84FF]/[0.14] dark:via-[#BF5AF2]/[0.14] dark:to-[#FF375F]/[0.12] border border-dashed border-[#AF52DE]/35 dark:border-[#BF5AF2]/40 px-4 py-4 flex items-center justify-center gap-3 active:scale-[0.985] disabled:opacity-50 transition"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/85 dark:bg-[#2C2C2E] text-[#AF52DE] dark:text-[#DA8FFF] shadow-sm">
                <Camera className="h-5 w-5" strokeWidth={2} />
              </div>
              <div className="text-left min-w-0">
                <p className="text-[14.5px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                  {isCompressing
                    ? 'Optimizing photo...'
                    : 'Take Photo / Upload'}
                </p>
                <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                  Auto-resized for fast mobile upload
                </p>
              </div>
            </button>
          )}
        </section>

        {/* Natural-Language Meal Description */}
        <section aria-label="Meal description" className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <label
              htmlFor="ai-meal-description"
              className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]"
            >
              Describe Your Meal
            </label>
            <span className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
              Photo, text, or both
            </span>
          </div>

          <textarea
            id="ai-meal-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Describe your meal (e.g., 1 plate nasi ayam with extra chicken and iced teh o limau)..."
            className="w-full rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.06] dark:border-white/10 px-3.5 py-3 text-[14.5px] text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 focus:ring-[#AF52DE]/35 dark:focus:ring-[#BF5AF2]/45 resize-none leading-snug transition"
          />
        </section>

        {/* Estimate CTA */}
        <motion.button
          type="submit"
          whileTap={canEstimate ? { scale: 0.98 } : undefined}
          disabled={!canEstimate}
          className="w-full min-h-12 rounded-[14px] bg-gradient-to-r from-[#007AFF] via-[#8E5BF5] to-[#AF52DE] text-white text-[15.5px] font-semibold tracking-[-0.015em] shadow-[0_6px_20px_rgba(142,91,245,0.34),inset_0_1px_0_rgba(255,255,255,0.35)] flex items-center justify-center gap-2 disabled:opacity-40 disabled:pointer-events-none transition"
        >
          {isEstimating ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" strokeWidth={2.3} />
              <span>Analyzing meal...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" strokeWidth={2.2} />
              <span>{result ? 'Re-Estimate Nutrition' : 'Estimate Nutrition'}</span>
            </>
          )}
        </motion.button>
      </form>

      {/* Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="rounded-2xl bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 border border-[#FF3B30]/20 dark:border-[#FF453A]/30 px-3.5 py-3 flex items-start gap-2.5"
        >
          <AlertCircle
            className="h-4 w-4 shrink-0 text-[#FF3B30] dark:text-[#FF453A] mt-0.5"
            strokeWidth={2}
          />
          <p className="text-[12.5px] font-medium text-[#D70015] dark:text-[#FF6482] leading-snug">
            {errorMessage}
          </p>
        </div>
      )}

      {/* Framer Motion Shimmer Loading State */}
      <AnimatePresence>
        {isEstimating && (
          <motion.div
            key="ai-estimating-shimmer"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            aria-live="polite"
            className="rounded-[18px] p-[1.5px] ai-iridescent-border"
          >
            <div className="rounded-[16.5px] bg-white/92 dark:bg-[#2C2C2E]/95 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="h-4 w-4 text-[#AF52DE] dark:text-[#DA8FFF] animate-pulse"
                  strokeWidth={2.2}
                />
                <span className="text-[13.5px] font-semibold text-[#1C1C1E] dark:text-white">
                  Analyzing meal with Gemini...
                </span>
              </div>

              {[0, 1, 2].map((idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0.4 }}
                  animate={{ opacity: [0.4, 0.85, 0.4] }}
                  transition={{
                    duration: 1.15,
                    repeat: Infinity,
                    delay: idx * 0.14,
                  }}
                  className="rounded-xl bg-black/[0.045] dark:bg-white/[0.07] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="h-3.5 w-1/2 rounded-full bg-black/[0.09] dark:bg-white/15" />
                    <div className="h-3.5 w-14 rounded-full bg-black/[0.08] dark:bg-white/12" />
                  </div>
                  <div className="h-2.5 w-2/3 rounded-full bg-black/[0.06] dark:bg-white/10" />
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Interactive Review Results Card (Never Auto-Logs Blindly) */}
      <AnimatePresence>
        {result && !isEstimating && (
          <motion.section
            key="ai-review-results"
            aria-label="Review estimated nutrition"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="space-y-3"
          >
            <div className="rounded-[18px] p-[1.5px] ai-iridescent-border">
              <div className="rounded-[16.5px] bg-white/94 dark:bg-[#2C2C2E]/96 overflow-hidden">
                {/* Review Header + Confidence Badge */}
                <div className="px-4 py-3 border-b border-black/[0.05] dark:border-white/[0.08] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white">
                      Review Results
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap ${CONFIDENCE_STYLE[result.confidence].className}`}
                    >
                      {CONFIDENCE_STYLE[result.confidence].label}
                    </span>
                  </div>
                  {result.note && (
                    <p className="text-[12px] text-[#636366] dark:text-[#AEAEB2] leading-snug">
                      {result.note}
                    </p>
                  )}
                </div>

                {/* Checkable Estimated Item Rows with Quick Serving Multiplier */}
                <ul className="divide-y divide-black/[0.05] dark:divide-white/[0.08]">
                  {result.items.map((item) => {
                    const isChecked = checkedIds.has(item.id);
                    const mult = multipliers[item.id] ?? 1;
                    const scaledKcal = Math.round(item.calories * mult);
                    const scaledP = item.protein * mult;
                    const scaledC = item.carbs * mult;
                    const scaledF = item.fat * mult;

                    return (
                      <li
                        key={item.id}
                        className={`px-3.5 py-3 space-y-2.5 transition-opacity ${
                          isChecked ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            aria-label={`Include ${item.name}`}
                            onClick={() => handleToggleItem(item.id)}
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition ${
                              isChecked
                                ? 'bg-[#007AFF] dark:bg-[#0A84FF] border-transparent text-white'
                                : 'bg-transparent border-[#C7C7CC] dark:border-[#636366]'
                            }`}
                          >
                            {isChecked && (
                              <Check className="h-3.5 w-3.5" strokeWidth={3} />
                            )}
                          </button>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[14.5px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                                {item.name}
                              </p>
                              <span className="text-[14.5px] font-bold text-[#1C1C1E] dark:text-white tabular-nums whitespace-nowrap shrink-0">
                                {formatEnergyNumber(scaledKcal, energyUnit)}
                                <span className="text-[11.5px] font-normal text-[#8E8E93] dark:text-[#98989D] ml-1">
                                  {energyUnit}
                                </span>
                              </span>
                            </div>

                            <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                              {mult === 1
                                ? item.servingSize
                                : `${mult}× · ${item.servingSize}`}
                            </p>

                            <p className="text-[11.5px] font-medium text-[#636366] dark:text-[#AEAEB2] tabular-nums mt-0.5">
                              P {formatMacroGrams(scaledP)} · C{' '}
                              {formatMacroGrams(scaledC)} · F{' '}
                              {formatMacroGrams(scaledF)}
                            </p>
                          </div>
                        </div>

                        {/* Compact Serving Multiplier Pills */}
                        <div className="pl-7 grid grid-cols-4 gap-1.5">
                          {SERVING_MULTIPLIERS.map((option) => {
                            const isSelected = mult === option;
                            return (
                              <button
                                key={option}
                                type="button"
                                onClick={() =>
                                  handleSetMultiplier(item.id, option)
                                }
                                className={`min-h-7 rounded-[8px] text-[11.5px] font-semibold tabular-nums active:scale-95 transition ${
                                  isSelected
                                    ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                                    : 'bg-black/[0.05] dark:bg-white/[0.08] text-[#1C1C1E] dark:text-white'
                                }`}
                              >
                                {option}×
                              </button>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Live Combined Total Strip */}
                <div className="px-4 py-3 bg-[#F2F2F7]/80 dark:bg-[#1C1C1E]/85 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                      Selected Total ({checkedTotals.count})
                    </p>
                    <p className="text-[11.5px] font-semibold tabular-nums mt-0.5">
                      <span className="text-[#007AFF] dark:text-[#64D2FF]">
                        P {formatMacroGrams(checkedTotals.protein)}
                      </span>
                      <span className="text-[#AEAEB2] dark:text-[#636366] mx-1">
                        ·
                      </span>
                      <span className="text-[#B25000] dark:text-[#FFB340]">
                        C {formatMacroGrams(checkedTotals.carbs)}
                      </span>
                      <span className="text-[#AEAEB2] dark:text-[#636366] mx-1">
                        ·
                      </span>
                      <span className="text-[#8944AB] dark:text-[#DA8FFF]">
                        F {formatMacroGrams(checkedTotals.fat)}
                      </span>
                    </p>
                  </div>

                  <span className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white tabular-nums whitespace-nowrap shrink-0">
                    {formatEnergy(checkedTotals.calories, energyUnit)}
                  </span>
                </div>
              </div>
            </div>

            {/* Confirm Log CTA */}
            <motion.button
              type="button"
              whileTap={checkedTotals.count > 0 ? { scale: 0.98 } : undefined}
              disabled={checkedTotals.count === 0}
              onClick={handleConfirmLog}
              className="w-full min-h-12 rounded-[14px] accent-gradient-btn text-white text-[15.5px] font-semibold tracking-[-0.015em] disabled:opacity-40 disabled:pointer-events-none transition"
            >
              {checkedTotals.count === 0
                ? 'Select at least 1 item to log'
                : `Log ${checkedTotals.count} ${checkedTotals.count === 1 ? 'Item' : 'Items'} to ${mealLabel}`}
            </motion.button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
