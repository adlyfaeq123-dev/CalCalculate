import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { hapticTap } from '../../utils/haptics';
import { MotionSheet } from '../ui/MotionSheet';

interface AiCoachSheetProps {
  isOpen: boolean;
  apiKey: string;
  onSaveApiKey: (nextKey: string) => void;
  onClose: () => void;
}

export function AiCoachSheet({
  isOpen,
  apiKey,
  onSaveApiKey,
  onClose,
}: AiCoachSheetProps) {
  const [inputValue, setInputValue] = useState(apiKey);
  const [showKey, setShowKey] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setInputValue(apiKey);
      setShowKey(false);
      setSavedFeedback(null);
    }
  }, [isOpen, apiKey]);

  const trimmed = inputValue.trim();
  const isConnected = apiKey.trim().length > 0;
  const hasChanges = trimmed !== apiKey.trim();

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    hapticTap();
    onSaveApiKey(trimmed);
    setSavedFeedback(
      trimmed
        ? 'Gemini API key saved locally. Tap Refresh AI Analysis on Progress to try it.'
        : 'API key cleared. Using On-Device Pattern Engine.'
    );
  };

  const handleClear = () => {
    hapticTap();
    setInputValue('');
    onSaveApiKey('');
    setSavedFeedback('API key removed. Switched back to On-Device Pattern Engine.');
  };

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="ai-coach-sheet-title"
      dismissLabel="Dismiss AI Coach settings"
      maxHeightClass="max-h-[88dvh]"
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
                id="ai-coach-sheet-title"
                className="flex-1 min-w-0 text-center text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white truncate"
              >
                AI Coach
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

          {/* Scrollable Body */}
          <form
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe space-y-4"
          >
            {/* Status Banner */}
            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#007AFF]/15 via-[#AF52DE]/18 to-[#34C759]/15 dark:from-[#0A84FF]/22 dark:via-[#BF5AF2]/24 dark:to-[#30D158]/22 text-[#AF52DE] dark:text-[#BF5AF2]">
                <Sparkles className="h-5 w-5" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                  {isConnected ? 'Gemini AI Enabled' : 'On-Device Pattern Engine'}
                </p>
                <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-snug">
                  {isConnected
                    ? 'Live Gemini advice when online, with automatic offline fallback.'
                    : 'Works 100% offline locally. Add a Gemini key below for live AI coaching.'}
                </p>
              </div>
            </div>

            {savedFeedback && (
              <div
                role="status"
                className="rounded-2xl bg-[#34C759]/12 dark:bg-[#30D158]/18 border border-[#34C759]/25 dark:border-[#30D158]/30 px-3.5 py-3 flex items-start gap-2"
              >
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[#34C759] dark:text-[#30D158] mt-0.5"
                  strokeWidth={2.2}
                />
                <p className="text-[12px] font-medium text-[#248A3D] dark:text-[#30D158] leading-snug">
                  {savedFeedback}
                </p>
              </div>
            )}

            {/* Gemini API Key Input Card */}
            <section aria-label="Gemini API key" className="space-y-1.5">
              <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                Gemini API Key (Optional)
              </h3>
              <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                  <KeyRound className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                  <span>Google AI Studio API Key</span>
                </div>
                <div className="relative flex items-center">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={inputValue}
                    onChange={(event) => {
                      setInputValue(event.target.value);
                      setSavedFeedback(null);
                    }}
                    placeholder="AIza..."
                    aria-label="Gemini API Key"
                    className="w-full min-h-10 rounded-[10px] bg-[#F2F2F7] dark:bg-[#1C1C1E] pl-3 pr-10 text-[13px] font-mono text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    className="absolute right-0.5 flex h-9 w-9 items-center justify-center rounded-lg text-[#8E8E93] dark:text-[#98989D] active:opacity-60 transition"
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" strokeWidth={2} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={2} />
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Privacy Note */}
            <div className="rounded-2xl bg-[#007AFF]/[0.07] dark:bg-[#0A84FF]/[0.12] border border-[#007AFF]/15 dark:border-[#0A84FF]/25 p-3.5 flex items-start gap-2.5">
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#0A84FF] mt-0.5"
                strokeWidth={2}
              />
              <p className="text-[12px] text-[#1C1C1E]/85 dark:text-[#EBEBF5]/85 leading-relaxed">
                Your API key stays strictly in this browser&apos;s{' '}
                <code className="font-mono text-[11px]">localStorage</code> and
                is never uploaded to Google Sheets. Only a compact, anonymized
                7-day macro summary is sent when you tap{' '}
                <strong>Refresh AI Analysis</strong>.
              </p>
            </div>

            {/* Actions */}
            <div className="space-y-2 pb-4">
              <button
                type="submit"
                disabled={!hasChanges}
                className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15px] font-semibold active:scale-[0.98] disabled:opacity-35 disabled:pointer-events-none transition"
              >
                Save API Key
              </button>

              {isConnected && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="w-full min-h-11 rounded-[12px] text-[14px] font-semibold text-[#FF3B30] dark:text-[#FF453A] hover:bg-[#FF3B30]/[0.06] dark:hover:bg-[#FF453A]/10 flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={2} />
                  <span>Remove API Key (Use On-Device Only)</span>
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </MotionSheet>
  );
}
