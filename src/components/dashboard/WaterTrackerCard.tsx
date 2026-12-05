import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Droplets, Minus, Pencil, Plus } from 'lucide-react';
import { hapticSuccess, hapticTap } from '../../utils/haptics';
import { MAX_WATER_GOAL, MIN_WATER_GOAL } from '../../utils/storage';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface WaterTrackerCardProps {
  currentMl: number;
  goalMl: number;
  onAdjustWater: (deltaMl: number) => void;
  onChangeGoal: (nextGoalMl: number) => void;
}

interface FloatingBadge {
  id: number;
  amount: 250 | 500;
}

const WATER_GOAL_STEP = 250;
const WATER_GOAL_PRESETS = [1500, 2000, 2500, 3000];

export function WaterTrackerCard({
  currentMl,
  goalMl,
  onAdjustWater,
  onChangeGoal,
}: WaterTrackerCardProps) {
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(String(goalMl));
  const [shimmerKey, setShimmerKey] = useState(0);
  const [celebrating, setCelebrating] = useState(false);
  const [floatingBadges, setFloatingBadges] = useState<FloatingBadge[]>([]);
  const badgeCounterRef = useRef(0);
  const celebrateTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isEditingGoal) {
      setGoalInput(String(goalMl));
    }
  }, [goalMl, isEditingGoal]);

  useEffect(() => {
    return () => {
      if (celebrateTimerRef.current) {
        window.clearTimeout(celebrateTimerRef.current);
      }
    };
  }, []);

  const safeCurrentMl =
    Number.isFinite(currentMl) && currentMl >= 0 ? Math.round(currentMl) : 0;
  const safeGoal = Number.isFinite(goalMl)
    ? Math.max(Math.round(goalMl), MIN_WATER_GOAL)
    : 2000;
  const progressPercent = Math.min(
    Math.max((safeCurrentMl / safeGoal) * 100, 0),
    100
  );
  const isGoalReached = safeCurrentMl >= safeGoal;
  const canUndo = safeCurrentMl > 0;

  const parsedGoal =
    goalInput.trim() === '' ? NaN : Number.parseInt(goalInput, 10);
  const isGoalValid =
    Number.isFinite(parsedGoal) &&
    parsedGoal >= MIN_WATER_GOAL &&
    parsedGoal <= MAX_WATER_GOAL;

  const handleOpenEditor = () => {
    hapticTap();
    setGoalInput(String(goalMl));
    setIsEditingGoal((prev) => !prev);
  };

  const handleStepGoal = (delta: number) => {
    hapticTap();
    const base = Number.isFinite(parsedGoal) ? parsedGoal : goalMl;
    const next = Math.min(
      MAX_WATER_GOAL,
      Math.max(MIN_WATER_GOAL, base + delta)
    );
    setGoalInput(String(next));
  };

  const handleSaveGoal = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isGoalValid) return;
    hapticTap();
    onChangeGoal(parsedGoal);
    setIsEditingGoal(false);
  };

  const handleWaterButtonClick = (delta: -250 | 250 | 500) => {
    const nextMl = Math.max(0, currentMl + delta);
    const crossedGoal = !isGoalReached && nextMl >= safeGoal;

    onAdjustWater(delta);

    if (crossedGoal) {
      hapticSuccess();
      setCelebrating(true);
      if (celebrateTimerRef.current) {
        window.clearTimeout(celebrateTimerRef.current);
      }
      celebrateTimerRef.current = window.setTimeout(() => {
        setCelebrating(false);
      }, 900);
    } else {
      hapticTap();
    }

    if (delta === 250 || delta === 500) {
      setShimmerKey((k) => k + 1);
      badgeCounterRef.current += 1;
      const id = badgeCounterRef.current;
      setFloatingBadges((prev) => [...prev.slice(-3), { id, amount: delta }]);
      window.setTimeout(() => {
        setFloatingBadges((prev) => prev.filter((b) => b.id !== id));
      }, 650);
    }
  };

  return (
    <motion.section
      aria-label="Daily water intake"
      animate={
        celebrating
          ? {
              scale: [1, 1.015, 1],
              boxShadow: [
                '0 0 0 0 rgba(52,199,89,0)',
                '0 0 0 6px rgba(52,199,89,0.22)',
                '0 0 0 0 rgba(52,199,89,0)',
              ],
            }
          : {}
      }
      transition={{ duration: 0.55, ease: 'easeOut' }}
      className="glass-card rounded-2xl p-4 overflow-hidden transition-colors duration-200"
    >
      {/* Glossy Top Specular Highlight + Cool Aqua/Cyan Glass Tint */}
      <div aria-hidden="true" className="glass-sheen" />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br transition-opacity duration-500 ${
          isGoalReached
            ? 'from-[#34C759]/[0.11] via-transparent to-[#32ADE6]/[0.07] dark:from-[#30D158]/[0.13] dark:to-[#64D2FF]/[0.08]'
            : 'from-[#32ADE6]/[0.11] via-transparent to-[#007AFF]/[0.06] dark:from-[#64D2FF]/[0.13] dark:to-[#0A84FF]/[0.08]'
        }`}
      />

      <div className="relative z-10 space-y-3">
        {/* Top Row: Morphing Droplet/Checkmark + Label | Rolling Total / Tappable Goal */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="relative flex h-5 w-5 shrink-0 items-center justify-center">
              <AnimatePresence mode="wait" initial={false}>
                {isGoalReached ? (
                  <motion.span
                    key="water-goal-check"
                    aria-label="Daily water goal reached"
                    initial={{ scale: 0.5, rotate: -30, opacity: 0 }}
                    animate={{ scale: 1, rotate: 0, opacity: 1 }}
                    exit={{ scale: 0.5, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                    className="inline-flex h-[19px] w-[19px] items-center justify-center rounded-full bg-[#34C759]/18 dark:bg-[#30D158]/24 text-[#248A3D] dark:text-[#30D158]"
                  >
                    <Check className="h-3 w-3" strokeWidth={2.8} />
                  </motion.span>
                ) : (
                  <motion.span
                    key="water-droplets"
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.7, opacity: 0 }}
                    transition={{ duration: 0.16 }}
                    className="inline-flex items-center justify-center"
                  >
                    <Droplets
                      className="h-[17px] w-[17px] text-[#32ADE6] dark:text-[#64D2FF]"
                      strokeWidth={2}
                    />
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <span
              className={`text-[15px] font-semibold tracking-[-0.015em] whitespace-nowrap transition-colors duration-300 ${
                isGoalReached
                  ? 'text-[#248A3D] dark:text-[#30D158]'
                  : 'text-[#1C1C1E] dark:text-white'
              }`}
            >
              Water
            </span>
          </div>

          <div className="flex items-baseline gap-1 shrink-0">
            <AnimatedNumber
              value={currentMl}
              className="font-display text-[17px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white whitespace-nowrap"
            />
            <button
              type="button"
              onClick={handleOpenEditor}
              aria-expanded={isEditingGoal}
              aria-label={`Edit daily water goal, currently ${goalMl.toLocaleString('en-US')} ml`}
              className="inline-flex items-center gap-1 min-h-8 px-1.5 -mr-1.5 rounded-lg text-[13px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums whitespace-nowrap hover:bg-black/[0.04] dark:hover:bg-white/[0.08] active:scale-95 transition"
            >
              <span>/ {goalMl.toLocaleString('en-US')} ml</span>
              <Pencil
                className="h-[11px] w-[11px] shrink-0 text-[#007AFF] dark:text-[#0A84FF]"
                strokeWidth={2.1}
              />
            </button>
          </div>
        </div>

        {/* Compact Inline Water Goal Editor */}
        <AnimatePresence initial={false}>
          {isEditingGoal && (
            <motion.form
              key="water-goal-editor"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              onSubmit={handleSaveGoal}
              className="overflow-hidden"
            >
              <div className="rounded-[14px] bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.04] dark:border-white/[0.08] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                    Daily Water Goal
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        hapticTap();
                        setIsEditingGoal(false);
                      }}
                      className="min-h-8 px-2.5 rounded-lg text-[12px] font-semibold text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white active:scale-95 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!isGoalValid}
                      className="min-h-8 px-3 rounded-lg bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[12px] font-semibold active:scale-95 disabled:opacity-35 transition"
                    >
                      Save
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepGoal(-WATER_GOAL_STEP)}
                    disabled={
                      Number.isFinite(parsedGoal) && parsedGoal <= MIN_WATER_GOAL
                    }
                    aria-label="Decrease water goal by 250 ml"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white dark:bg-[#3A3A3C] text-[#007AFF] dark:text-[#0A84FF] active:scale-95 disabled:opacity-35 transition"
                  >
                    <Minus className="h-4 w-4" strokeWidth={2.2} />
                  </button>

                  <div className="flex items-baseline justify-center gap-1 flex-1 min-w-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={goalInput}
                      onChange={(event) =>
                        setGoalInput(
                          event.target.value.replace(/\D/g, '').slice(0, 4)
                        )
                      }
                      aria-label="Daily water goal in ml"
                      aria-invalid={!isGoalValid}
                      className={`w-20 min-h-9 rounded-lg bg-white dark:bg-[#1C1C1E] px-2 text-center text-[16px] font-bold tabular-nums focus:outline-none focus:ring-2 transition ${
                        isGoalValid
                          ? 'text-[#1C1C1E] dark:text-white focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40'
                          : 'text-[#FF3B30] dark:text-[#FF453A] focus:ring-[#FF3B30]/30'
                      }`}
                    />
                    <span className="text-[13px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                      ml
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleStepGoal(WATER_GOAL_STEP)}
                    disabled={
                      Number.isFinite(parsedGoal) && parsedGoal >= MAX_WATER_GOAL
                    }
                    aria-label="Increase water goal by 250 ml"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white dark:bg-[#3A3A3C] text-[#007AFF] dark:text-[#0A84FF] active:scale-95 disabled:opacity-35 transition"
                  >
                    <Plus className="h-4 w-4" strokeWidth={2.2} />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {WATER_GOAL_PRESETS.map((preset) => {
                    const isSelected = parsedGoal === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setGoalInput(String(preset));
                        }}
                        className={`min-h-8 rounded-lg text-[12px] font-semibold tabular-nums active:scale-95 transition ${
                          isSelected
                            ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                            : 'bg-white dark:bg-[#1C1C1E] text-[#1C1C1E] dark:text-white'
                        }`}
                      >
                        {preset.toLocaleString('en-US')}
                      </button>
                    );
                  })}
                </div>

                {!isGoalValid && (
                  <p
                    role="alert"
                    className="text-center text-[11px] font-medium text-[#FF3B30] dark:text-[#FF453A]"
                  >
                    Enter a goal between {MIN_WATER_GOAL.toLocaleString('en-US')}{' '}
                    and {MAX_WATER_GOAL.toLocaleString('en-US')} ml.
                  </p>
                )}
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        {/* Fluid Spring Water Progress Bar with Glossy Shimmer Sweep */}
        <div
          role="progressbar"
          aria-label={`Water intake: ${currentMl.toLocaleString('en-US')} of ${goalMl.toLocaleString('en-US')} ml`}
          aria-valuenow={currentMl}
          aria-valuemin={0}
          aria-valuemax={safeGoal}
          className="h-2.5 w-full rounded-full bg-black/[0.06] dark:bg-white/10 overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ width: `${progressPercent}%` }}
            transition={{ type: 'spring', stiffness: 280, damping: 28 }}
            className={`relative h-full rounded-full overflow-hidden transition-colors duration-300 ${
              isGoalReached
                ? 'bg-gradient-to-r from-[#34C759] to-[#32ADE6] dark:from-[#30D158] dark:to-[#64D2FF] shadow-[0_0_10px_rgba(48,209,88,0.42)]'
                : 'bg-gradient-to-r from-[#32ADE6] to-[#007AFF] dark:from-[#64D2FF] dark:to-[#0A84FF] shadow-[0_0_10px_rgba(50,173,230,0.45)]'
            }`}
          >
            {shimmerKey > 0 && progressPercent > 0 && (
              <span
                key={shimmerKey}
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/65 to-transparent animate-water-shimmer"
              />
            )}
          </motion.div>
        </div>

        {/* Thumb-Friendly Quick Action Controls with Rising Floating Badges */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <motion.button
            type="button"
            whileTap={canUndo ? { scale: 0.93 } : undefined}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
            onClick={() => handleWaterButtonClick(-250)}
            disabled={!canUndo}
            aria-label="Subtract 250 ml of water"
            className="min-h-9 px-3 rounded-full bg-black/[0.05] dark:bg-white/[0.08] text-[13px] font-semibold text-[#8E8E93] dark:text-[#98989D] tabular-nums whitespace-nowrap hover:text-[#1C1C1E] dark:hover:text-white disabled:opacity-35 disabled:pointer-events-none transition-colors"
          >
            -250 ml
          </motion.button>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <AnimatePresence>
                {floatingBadges
                  .filter((b) => b.amount === 250)
                  .map((badge) => (
                    <motion.span
                      key={badge.id}
                      aria-hidden="true"
                      initial={{ opacity: 0.95, y: 0, scale: 0.9 }}
                      animate={{ opacity: 0, y: -26, scale: 1.05 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-[11px] font-bold text-[#0077A3] dark:text-[#64D2FF] tabular-nums whitespace-nowrap"
                    >
                      +250 ml
                    </motion.span>
                  ))}
              </AnimatePresence>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                onClick={() => handleWaterButtonClick(250)}
                aria-label="Add 250 ml glass of water"
                className="min-h-9 px-3 rounded-full bg-[#32ADE6]/14 dark:bg-[#64D2FF]/18 border border-[#32ADE6]/20 dark:border-[#64D2FF]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.5)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] text-[#0077A3] dark:text-[#64D2FF] text-[13px] font-semibold tabular-nums whitespace-nowrap hover:bg-[#32ADE6]/20 dark:hover:bg-[#64D2FF]/26 transition-colors"
              >
                +250 ml
              </motion.button>
            </div>

            <div className="relative">
              <AnimatePresence>
                {floatingBadges
                  .filter((b) => b.amount === 500)
                  .map((badge) => (
                    <motion.span
                      key={badge.id}
                      aria-hidden="true"
                      initial={{ opacity: 0.95, y: 0, scale: 0.9 }}
                      animate={{ opacity: 0, y: -26, scale: 1.05 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.55, ease: 'easeOut' }}
                      className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 text-[11px] font-bold text-[#00668C] dark:text-[#64D2FF] tabular-nums whitespace-nowrap"
                    >
                      +500 ml
                    </motion.span>
                  ))}
              </AnimatePresence>
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 450, damping: 26 }}
                onClick={() => handleWaterButtonClick(500)}
                aria-label="Add 500 ml bottle of water"
                className="min-h-9 px-3.5 rounded-full bg-gradient-to-r from-[#32ADE6] to-[#007AFF] dark:from-[#32ADE6] dark:to-[#0A84FF] shadow-[0_3px_12px_rgba(0,122,255,0.32),inset_0_1px_0_rgba(255,255,255,0.4)] text-white text-[13px] font-semibold tabular-nums whitespace-nowrap hover:brightness-105 transition"
              >
                +500 ml
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
}
