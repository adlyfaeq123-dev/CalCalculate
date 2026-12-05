import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Heart,
  Sparkles,
} from 'lucide-react';
import {
  buildAppleHealthPayload,
  buildAppleShortcutUrl,
  DEFAULT_APPLE_SHORTCUT_NAME,
  getDailyNutritionSummary,
  loadSavedAppleShortcutName,
  saveAppleShortcutName,
} from '../../services/healthTransfer';
import type { MealsByDate } from '../../types/nutrition';
import { formatCalories, formatMacroGrams } from '../../utils/calories';
import {
  clampToTodayDateKey,
  formatDateHeaderMeta,
  shiftDateKey,
} from '../../utils/dateUtils';
import { MotionSheet } from '../ui/MotionSheet';

interface AppleHealthSheetProps {
  isOpen: boolean;
  mealsByDate: MealsByDate;
  initialDate: string;
  todayDate: string;
  onClose: () => void;
}

export function AppleHealthSheet({
  isOpen,
  mealsByDate,
  initialDate,
  todayDate,
  onClose,
}: AppleHealthSheetProps) {
  const [targetDate, setTargetDate] = useState<string>(initialDate);
  const [shortcutName, setShortcutName] = useState<string>(() =>
    loadSavedAppleShortcutName()
  );
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTargetDate(clampToTodayDateKey(initialDate));
      setShortcutName(loadSavedAppleShortcutName());
      setCopied(false);
      setLaunchNotice(null);
    }
  }, [isOpen, initialDate]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const dateMeta = useMemo(
    () => formatDateHeaderMeta(targetDate),
    [targetDate]
  );

  const daySummary = useMemo(
    () => getDailyNutritionSummary(mealsByDate, targetDate),
    [mealsByDate, targetDate]
  );

  const payload = useMemo(
    () => buildAppleHealthPayload(mealsByDate, targetDate),
    [mealsByDate, targetDate]
  );

  const formattedPayloadJson = useMemo(
    () => JSON.stringify(payload, null, 2),
    [payload]
  );

  const shortcutUrl = useMemo(
    () => buildAppleShortcutUrl(payload, shortcutName),
    [payload, shortcutName]
  );

  const isViewingToday = targetDate >= todayDate;
  const resolvedShortcutName =
    shortcutName.trim() || DEFAULT_APPLE_SHORTCUT_NAME;

  const handleShortcutNameChange = (value: string) => {
    setShortcutName(value);
    saveAppleShortcutName(value);
  };

  const handleCopyPayload = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(formattedPayloadJson);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = formattedPayloadJson;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setLaunchNotice('Could not copy automatically. Expand the guide to copy manually.');
    }
  };

  const handleRunShortcut = () => {
    setLaunchNotice(
      `Triggered "${resolvedShortcutName}" shortcut for ${dateMeta.switcherLabel}. Make sure the shortcut is installed on your iPhone or iPad.`
    );
  };

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="apple-health-sheet-title"
      dismissLabel="Dismiss Apple Health transfer"
      maxHeightClass="max-h-[90dvh]"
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
            <div className="w-11 shrink-0" aria-hidden="true" />
            <h2
              id="apple-health-sheet-title"
              className="flex-1 min-w-0 text-center text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white truncate"
            >
              Apple Health
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-11 shrink-0 flex items-center justify-end text-[16px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
            >
              Done
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe space-y-4">
          {/* Header Banner */}
          <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF2D55]/12 dark:bg-[#FF375F]/20 text-[#FF2D55] dark:text-[#FF375F]">
              <Heart className="h-5 w-5 fill-current" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                iOS Shortcut Bridge
              </p>
              <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-snug">
                Send a day&apos;s calories &amp; macros directly to Apple Health
                in one tap.
              </p>
            </div>
          </div>

          {/* Day Selector */}
          <section aria-label="Select day to send" className="space-y-1.5">
            <div className="flex items-center justify-between px-2">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                Day to Transfer
              </h3>
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={() => setTargetDate(todayDate)}
                  className="text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
                >
                  Jump to Today
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-2 py-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous day"
                onClick={() => setTargetDate((prev) => shiftDateKey(prev, -1))}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#007AFF] dark:text-[#0A84FF] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] active:scale-[0.94] transition"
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
                <span className="text-[12px] text-[#8E8E93] dark:text-[#98989D] tabular-nums shrink-0">
                  ({targetDate})
                </span>
                <input
                  type="date"
                  value={targetDate}
                  max={todayDate}
                  aria-label="Choose date for Apple Health transfer"
                  onChange={(event) => {
                    if (event.target.value) {
                      setTargetDate(clampToTodayDateKey(event.target.value));
                    }
                  }}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </label>

              <button
                type="button"
                aria-label="Next day"
                disabled={isViewingToday}
                onClick={() =>
                  setTargetDate((prev) =>
                    clampToTodayDateKey(shiftDateKey(prev, 1))
                  )
                }
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#007AFF] dark:text-[#0A84FF] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] active:scale-[0.94] disabled:opacity-30 disabled:pointer-events-none transition"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={2.2} />
              </button>
            </div>
          </section>

          {/* Exact Nutrition Payload Preview */}
          <section aria-label="Health values preview" className="space-y-1.5">
            <div className="flex items-center justify-between px-2">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                Values to Send
              </h3>
              <span className="text-[12px] text-[#8E8E93] dark:text-[#98989D] tabular-nums">
                {daySummary.itemCount}{' '}
                {daySummary.itemCount === 1 ? 'food' : 'foods'} logged
              </span>
            </div>

            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#34C759] dark:bg-[#30D158] shrink-0" />
                  <span className="text-[15px] text-[#1C1C1E] dark:text-white truncate">
                    Dietary Energy
                  </span>
                </div>
                <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums shrink-0">
                  {formatCalories(daySummary.calories)} kcal
                </span>
              </div>

              <div className="px-4">
                <div className="py-3 border-t border-gray-100 dark:border-[#38383A] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#007AFF] dark:bg-[#0A84FF] shrink-0" />
                    <span className="text-[15px] text-[#1C1C1E] dark:text-white truncate">
                      Protein
                    </span>
                  </div>
                  <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums shrink-0">
                    {formatMacroGrams(daySummary.protein)}
                  </span>
                </div>
              </div>

              <div className="px-4">
                <div className="py-3 border-t border-gray-100 dark:border-[#38383A] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#FF9500] dark:bg-[#FF9F0A] shrink-0" />
                    <span className="text-[15px] text-[#1C1C1E] dark:text-white truncate">
                      Carbohydrates
                    </span>
                  </div>
                  <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums shrink-0">
                    {formatMacroGrams(daySummary.carbs)}
                  </span>
                </div>
              </div>

              <div className="px-4">
                <div className="py-3 border-t border-gray-100 dark:border-[#38383A] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#AF52DE] dark:bg-[#BF5AF2] shrink-0" />
                    <span className="text-[15px] text-[#1C1C1E] dark:text-white truncate">
                      Total Fat
                    </span>
                  </div>
                  <span className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums shrink-0">
                    {formatMacroGrams(daySummary.fat)}
                  </span>
                </div>
              </div>
            </div>

            {daySummary.itemCount === 0 && (
              <p className="px-2 text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                No meals logged on this day yet. Switch days above or log foods
                first.
              </p>
            )}
          </section>

          {/* Shortcut Name Setting */}
          <section aria-label="Shortcut configuration" className="space-y-1.5">
            <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
              iOS Shortcut Name
            </h3>
            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-4 py-3">
              <label className="block">
                <span className="sr-only">Apple Shortcut Name</span>
                <input
                  type="text"
                  value={shortcutName}
                  onChange={(event) =>
                    handleShortcutNameChange(event.target.value)
                  }
                  placeholder={DEFAULT_APPLE_SHORTCUT_NAME}
                  aria-label="Apple Shortcut Name"
                  className="w-full min-h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] px-3 text-[14px] text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40 transition"
                />
              </label>
            </div>
          </section>

          {/* Feedback Banner */}
          {launchNotice && (
            <div
              role="status"
              className="rounded-2xl bg-[#007AFF]/10 dark:bg-[#0A84FF]/18 border border-[#007AFF]/20 dark:border-[#0A84FF]/30 px-3.5 py-3 text-[12px] font-medium text-[#0051A8] dark:text-[#64D2FF] leading-snug"
            >
              {launchNotice}
            </div>
          )}

          {/* One-Tap Actions */}
          <div className="space-y-2.5">
            <a
              href={shortcutUrl}
              onClick={handleRunShortcut}
              className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <ExternalLink className="h-[18px] w-[18px]" strokeWidth={2.1} />
              <span>Run Apple Health Shortcut</span>
            </a>

            <button
              type="button"
              onClick={() => {
                void handleCopyPayload();
              }}
              className={`w-full min-h-11 rounded-[12px] border text-[14px] font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition ${
                copied
                  ? 'bg-[#34C759]/12 dark:bg-[#30D158]/20 border-[#34C759]/30 dark:border-[#30D158]/35 text-[#248A3D] dark:text-[#30D158]'
                  : 'bg-white dark:bg-[#2C2C2E] border-black/[0.06] dark:border-white/10 text-[#1C1C1E] dark:text-white'
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" strokeWidth={2.4} />
                  <span>Copied Health Payload (JSON)</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" strokeWidth={2} />
                  <span>Copy Health Payload (JSON)</span>
                </>
              )}
            </button>
          </div>

          {/* Collapsible 3-Step Setup Guide */}
          <section aria-label="Apple Shortcut setup guide" className="pb-4">
            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
              <button
                type="button"
                aria-expanded={isGuideOpen}
                onClick={() => setIsGuideOpen((prev) => !prev)}
                className="w-full min-h-[54px] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.04] active:scale-[0.99] transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#FF2D55]/12 dark:bg-[#FF375F]/20 text-[#FF2D55] dark:text-[#FF375F]">
                    <Sparkles className="h-4 w-4" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white truncate">
                      3-Step Apple Shortcut Setup
                    </p>
                    <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate">
                      One-time setup in iOS Shortcuts app
                    </p>
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-[#8E8E93] dark:text-[#98989D] transition-transform duration-200 ${
                    isGuideOpen ? 'rotate-180' : ''
                  }`}
                  strokeWidth={2.2}
                />
              </button>

              {isGuideOpen && (
                <div className="px-4 pb-4 pt-1 border-t border-gray-100 dark:border-[#38383A] space-y-3">
                  <ol className="space-y-3 pt-2 text-[13px] text-[#1C1C1E] dark:text-[#EBEBF5]/90 leading-relaxed">
                    <li className="flex gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[11px] font-bold text-[#007AFF] dark:text-[#0A84FF] tabular-nums mt-0.5">
                        1
                      </span>
                      <span>
                        Open the Apple <strong>Shortcuts</strong> app on your
                        iPhone or iPad, tap <strong>+</strong>, and name the
                        shortcut{' '}
                        <code className="rounded bg-[#F2F2F7] dark:bg-[#1C1C1E] px-1.5 py-0.5 text-[12px] font-mono">
                          {resolvedShortcutName}
                        </code>
                        .
                      </span>
                    </li>

                    <li className="flex gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[11px] font-bold text-[#007AFF] dark:text-[#0A84FF] tabular-nums mt-0.5">
                        2
                      </span>
                      <span>
                        Add the <strong>Get Dictionary from Input</strong>{' '}
                        action and set its source to{' '}
                        <strong>Shortcut Input</strong>.
                      </span>
                    </li>

                    <li className="flex gap-2.5">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[11px] font-bold text-[#007AFF] dark:text-[#0A84FF] tabular-nums mt-0.5">
                        3
                      </span>
                      <div className="space-y-1.5">
                        <p>
                          Add four <strong>Log Health Sample</strong> actions
                          reading from that Dictionary:
                        </p>
                        <ul className="space-y-1 text-[12px] text-[#636366] dark:text-[#AEAEB2]">
                          <li>
                            • <strong>Dietary Energy</strong> →{' '}
                            <code className="font-mono">calories</code> (kcal)
                          </li>
                          <li>
                            • <strong>Protein</strong> →{' '}
                            <code className="font-mono">protein</code> (g)
                          </li>
                          <li>
                            • <strong>Carbohydrates</strong> →{' '}
                            <code className="font-mono">carbs</code> (g)
                          </li>
                          <li>
                            • <strong>Total Fat</strong> →{' '}
                            <code className="font-mono">fat</code> (g)
                          </li>
                        </ul>
                        <p className="text-[11px] text-[#8E8E93] dark:text-[#98989D]">
                          Optional: set each sample&apos;s Date field to the{' '}
                          <code className="font-mono">date</code> key when
                          logging past days.
                        </p>
                      </div>
                    </li>
                  </ol>

                  <div className="rounded-xl bg-[#F2F2F7] dark:bg-[#1C1C1E] p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D] mb-1.5">
                      JSON Payload Preview
                    </p>
                    <pre className="text-[11px] font-mono text-[#1C1C1E] dark:text-[#EBEBF5]/90 overflow-x-auto leading-relaxed">
                      {formattedPayloadJson}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
        </>
      )}
    </MotionSheet>
  );
}
