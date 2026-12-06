import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar,
  CalendarHeart,
  ChevronLeft,
  ChevronRight,
  Trash2,
} from 'lucide-react';
import type { CycleDayLog, CycleFlow } from '../../types/nutrition';
import {
  CYCLE_FLOW_OPTIONS,
  CYCLE_SYMPTOM_CHIPS,
} from '../../utils/cycleUtils';
import { formatDateHeaderMeta, shiftDateKey } from '../../utils/dateUtils';
import { hapticLight, hapticSuccess, hapticTap } from '../../utils/haptics';
import { playDelete, playMealLogged, playTap } from '../../utils/soundEffects';
import { MotionSheet } from '../ui/MotionSheet';

interface LogCycleDaySheetProps {
  isOpen: boolean;
  initialDate: string;
  todayDate: string;
  logsByDate: Record<string, CycleDayLog>;
  onSaveDay: (dateKey: string, log: CycleDayLog | null) => void;
  onClose: () => void;
}

const SPRING_TAP = { type: 'spring' as const, stiffness: 450, damping: 26 };

export function LogCycleDaySheet({
  isOpen,
  initialDate,
  todayDate,
  logsByDate,
  onSaveDay,
  onClose,
}: LogCycleDaySheetProps) {
  const [targetDate, setTargetDate] = useState<string>(initialDate);
  const [isPeriod, setIsPeriod] = useState<boolean>(true);
  const [flow, setFlow] = useState<CycleFlow>('medium');
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [note, setNote] = useState<string>('');

  const hydrateForDate = (dateKey: string) => {
    const existing = logsByDate[dateKey];
    if (existing) {
      setIsPeriod(Boolean(existing.isPeriod));
      setFlow(existing.flow ?? 'medium');
      setSymptoms(existing.symptoms ? [...existing.symptoms] : []);
      setNote(existing.note ?? '');
    } else {
      // Opening "Log Period" on an unlogged date defaults to Period Active for effortless 1-tap logging
      setIsPeriod(true);
      setFlow('medium');
      setSymptoms([]);
      setNote('');
    }
  };

  useEffect(() => {
    if (isOpen) {
      setTargetDate(initialDate);
      hydrateForDate(initialDate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialDate]);

  const handleSelectDate = (nextKey: string) => {
    setTargetDate(nextKey);
    hydrateForDate(nextKey);
  };

  const handleToggleSymptom = (chip: string) => {
    hapticLight();
    playTap();
    setSymptoms((prev) =>
      prev.includes(chip) ? prev.filter((item) => item !== chip) : [...prev, chip]
    );
  };

  const existingEntry = logsByDate[targetDate];
  const dateMeta = formatDateHeaderMeta(targetDate);
  const isToday = targetDate === todayDate;

  const handleSave = (event?: React.FormEvent) => {
    event?.preventDefault();
    const trimmedNote = note.trim();
    const hasContent = isPeriod || symptoms.length > 0 || trimmedNote.length > 0;

    if (!hasContent) {
      hapticTap();
      playDelete();
      onSaveDay(targetDate, null);
      onClose();
      return;
    }

    const mood = symptoms.includes('Low Mood')
      ? 'Low Mood'
      : symptoms.includes('Energized')
        ? 'Energized'
        : undefined;

    const nextLog: CycleDayLog = {
      isPeriod,
      ...(isPeriod ? { flow } : {}),
      ...(symptoms.length > 0 ? { symptoms } : {}),
      ...(mood ? { mood } : {}),
      ...(trimmedNote ? { note: trimmedNote } : {}),
    };

    hapticSuccess();
    playMealLogged();
    onSaveDay(targetDate, nextLog);
    onClose();
  };

  const handleClearDay = () => {
    if (!existingEntry) return;
    hapticTap();
    playDelete();
    onSaveDay(targetDate, null);
    onClose();
  };

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="log-cycle-sheet-title"
      dismissLabel="Dismiss log cycle day sheet"
      maxHeightClass="max-h-[88dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Header */}
          <div className="shrink-0 bg-[#F5EFE6]/92 dark:bg-[#13151C]/92 border-b border-[#143A2C]/[0.08] dark:border-white/[0.08]">
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-[#143A2C]/20 dark:bg-white/25" />
            </div>

            <div className="flex items-center justify-between gap-2 px-4 py-1.5 pb-2.5">
              <button
                type="button"
                onClick={() => {
                  hapticLight();
                  playTap();
                  onClose();
                }}
                className="min-h-11 min-w-14 flex items-center justify-start text-[16px] font-normal text-[#4A6358] dark:text-[#94A3B8] hover:text-[#143A2C] dark:hover:text-white active:opacity-60 transition"
              >
                Cancel
              </button>

              <h2
                id="log-cycle-sheet-title"
                className="flex-1 min-w-0 text-center text-[16px] font-semibold tracking-[-0.015em] text-[#143A2C] dark:text-white truncate"
              >
                Log Cycle Day
              </h2>

              <button
                type="button"
                onClick={() => handleSave()}
                className="min-h-11 min-w-14 flex items-center justify-end text-[16px] font-semibold text-[#DB2777] dark:text-[#F97316] active:opacity-60 transition"
              >
                Save
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <form
            onSubmit={handleSave}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe space-y-4"
          >
            {/* Date Header Switcher */}
            <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#1B1E28] border border-[#143A2C]/10 dark:border-white/[0.08] px-2 py-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => {
                  hapticLight();
                  playTap();
                  handleSelectDate(shiftDateKey(targetDate, -1));
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl accent-text hover:bg-[#143A2C]/[0.05] dark:hover:bg-white/[0.06] active:scale-[0.94] transition"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={2.2} />
              </button>

              <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5">
                <Calendar
                  className="h-4 w-4 text-[#4A6358] dark:text-[#94A3B8] shrink-0"
                  strokeWidth={2}
                />
                <span className="text-[15px] font-semibold text-[#143A2C] dark:text-white truncate">
                  {dateMeta.switcherLabel}
                </span>
                {(dateMeta.isToday || dateMeta.isYesterday) && (
                  <span className="text-[13px] text-[#4A6358] dark:text-[#94A3B8] shrink-0">
                    · {dateMeta.shortDate}
                  </span>
                )}
              </div>

              <button
                type="button"
                aria-label="Next day"
                onClick={() => {
                  hapticLight();
                  playTap();
                  handleSelectDate(shiftDateKey(targetDate, 1));
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl accent-text hover:bg-[#143A2C]/[0.05] dark:hover:bg-white/[0.06] active:scale-[0.94] transition"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={2.2} />
              </button>
            </div>

            {/* Large 1-Tap Period Active Toggle */}
            <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#1B1E28] border border-[#143A2C]/10 dark:border-white/[0.08] p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      isPeriod
                        ? 'bg-[#EC4899]/16 dark:bg-[#F97316]/22 text-[#DB2777] dark:text-[#FB923C]'
                        : 'bg-[#143A2C]/[0.06] dark:bg-white/[0.07] text-[#4A6358] dark:text-[#94A3B8]'
                    }`}
                  >
                    <CalendarHeart className="h-5 w-5" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15.5px] font-semibold text-[#143A2C] dark:text-white leading-tight truncate">
                      {isToday ? 'Period Active Today' : 'Period Active'}
                    </p>
                    <p className="text-[12px] text-[#4A6358] dark:text-[#94A3B8] mt-0.5 truncate">
                      {isPeriod
                        ? 'Select flow intensity below'
                        : 'Log symptoms or mood only'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isPeriod}
                  aria-label="Toggle period active"
                  onClick={() => {
                    hapticTap();
                    playTap();
                    setIsPeriod((prev) => !prev);
                  }}
                  className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 focus:outline-none ${
                    isPeriod
                      ? 'bg-[#EC4899] dark:bg-[#F97316]'
                      : 'bg-[#143A2C]/15 dark:bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.18)] transition-transform duration-200 ${
                      isPeriod ? 'translate-x-[20px]' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Flow Intensity 4-Pill Selector (when Period is active) */}
              <AnimatePresence initial={false}>
                {isPeriod && (
                  <motion.div
                    key="flow-intensity-row"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="overflow-hidden"
                  >
                    <div className="pt-3 border-t border-[#143A2C]/[0.08] dark:border-white/[0.08] space-y-2">
                      <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#4A6358] dark:text-[#94A3B8]">
                        Flow Intensity
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="Flow intensity"
                        className="grid grid-cols-4 gap-1.5"
                      >
                        {CYCLE_FLOW_OPTIONS.map((option) => {
                          const isSelected = flow === option.id;
                          return (
                            <motion.button
                              key={option.id}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              whileTap={{ scale: 0.94 }}
                              transition={SPRING_TAP}
                              onClick={() => {
                                hapticLight();
                                playTap();
                                setFlow(option.id);
                              }}
                              className={`min-h-9 rounded-xl px-1.5 text-[12.5px] font-semibold transition ${
                                isSelected
                                  ? 'bg-gradient-to-r from-[#EC4899] to-[#FF2D87] dark:from-[#F97316] dark:to-[#FF6B00] text-white shadow-[0_2px_10px_rgba(236,72,153,0.3)] dark:shadow-[0_2px_10px_rgba(249,115,22,0.34)]'
                                  : 'bg-[#143A2C]/[0.05] dark:bg-white/[0.06] text-[#143A2C] dark:text-white/85 hover:bg-[#143A2C]/[0.09] dark:hover:bg-white/[0.1]'
                              }`}
                            >
                              {option.label}
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Quick Symptom & Mood Chips */}
            <section aria-label="Symptoms and mood" className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#4A6358] dark:text-[#94A3B8]">
                  Symptoms &amp; Mood
                </h3>
                {symptoms.length > 0 && (
                  <span className="text-[11.5px] font-semibold accent-text tabular-nums">
                    {symptoms.length} selected
                  </span>
                )}
              </div>

              <div className="rounded-2xl bg-[#FFFDF9] dark:bg-[#1B1E28] border border-[#143A2C]/10 dark:border-white/[0.08] p-3 flex flex-wrap gap-2">
                {CYCLE_SYMPTOM_CHIPS.map((chip) => {
                  const isSelected = symptoms.includes(chip);
                  return (
                    <motion.button
                      key={chip}
                      type="button"
                      aria-pressed={isSelected}
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_TAP}
                      onClick={() => handleToggleSymptom(chip)}
                      className={`min-h-8 rounded-full px-3 py-1 text-[12.5px] font-semibold transition ${
                        isSelected
                          ? 'bg-[#143A2C] dark:bg-[#2563EB] text-white shadow-[0_2px_8px_rgba(20,58,44,0.24)] dark:shadow-[0_2px_10px_rgba(37,99,235,0.38)]'
                          : 'bg-[#143A2C]/[0.06] dark:bg-white/[0.07] text-[#143A2C] dark:text-white/85 hover:bg-[#143A2C]/[0.1] dark:hover:bg-white/[0.11]'
                      }`}
                    >
                      {chip}
                    </motion.button>
                  );
                })}
              </div>
            </section>

            {/* Optional Note */}
            <section aria-label="Optional note" className="space-y-1.5">
              <label
                htmlFor="cycle-day-note"
                className="block px-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#4A6358] dark:text-[#94A3B8]"
              >
                Note (Optional)
              </label>
              <input
                id="cycle-day-note"
                type="text"
                maxLength={180}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Sleep, energy, cravings, or personal notes..."
                className="w-full min-h-11 rounded-2xl bg-[#FFFDF9] dark:bg-[#1B1E28] border border-[#143A2C]/10 dark:border-white/[0.08] px-3.5 text-[14px] text-[#143A2C] dark:text-white placeholder:text-[#4A6358]/60 dark:placeholder:text-[#94A3B8]/60 focus:outline-none focus:ring-2 focus:ring-[#EC4899]/35 dark:focus:ring-[#3B82F6]/45 transition"
              />
            </section>

            {/* Primary Save CTA + Optional Clear Day */}
            <div className="space-y-2.5 pb-4 pt-1">
              <motion.button
                type="submit"
                whileTap={{ scale: 0.98 }}
                transition={SPRING_TAP}
                className="w-full min-h-12 rounded-[14px] cta-orange-btn text-white text-[16px] font-semibold tracking-[-0.015em] hover:brightness-105 transition"
              >
                Save Log
              </motion.button>

              {existingEntry && (
                <button
                  type="button"
                  onClick={handleClearDay}
                  className="w-full min-h-10 rounded-[12px] text-[13.5px] font-semibold text-[#DC2626] dark:text-[#F87171] hover:bg-[#DC2626]/[0.06] dark:hover:bg-[#F87171]/10 flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={2} />
                  <span>Clear Day Log</span>
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </MotionSheet>
  );
}
