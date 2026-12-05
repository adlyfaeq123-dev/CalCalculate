import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Code2, Copy } from 'lucide-react';
import APPS_SCRIPT_CODE from '../../../google-apps-script/Code.gs?raw';
import { MotionSheet } from '../ui/MotionSheet';

interface SyncSetupGuideSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

const SETUP_STEPS = [
  {
    title: 'Create a Google Sheet',
    detail:
      'Open Google Sheets and create a new blank spreadsheet (for example, "CalCounter Sync").',
  },
  {
    title: 'Open Apps Script',
    detail: 'In the spreadsheet menu, click Extensions → Apps Script.',
  },
  {
    title: 'Paste Code & Optional Passcode',
    detail:
      'Replace everything in Code.gs with the script below. Optionally set SYNC_PASSCODE to lock access to your devices.',
  },
  {
    title: 'Deploy as Web App',
    detail:
      'Click Deploy → New deployment → Web app. Set "Execute as" to Me and "Who has access" to Anyone, then authorize.',
  },
  {
    title: 'Paste Web App URL',
    detail:
      'Copy the generated URL ending in /exec and paste it into CalCounter → Profile → Cloud Sync.',
  },
];

export function SyncSetupGuideSheet({
  isOpen,
  onClose,
}: SyncSetupGuideSheetProps) {
  const [copied, setCopied] = useState(false);
  const [showCodePreview, setShowCodePreview] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCopied(false);
      setShowCodePreview(false);
    }
  }, [isOpen]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_CODE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = APPS_SCRIPT_CODE;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2400);
      } finally {
        document.body.removeChild(textarea);
      }
    }
  };

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="sync-setup-guide-title"
      dismissLabel="Dismiss setup guide"
      maxHeightClass="max-h-[90dvh]"
      zIndexClass="z-[60]"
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
            <div className="min-w-14" aria-hidden="true" />
            <h2
              id="sync-setup-guide-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white whitespace-nowrap"
            >
              Google Sheets Setup
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-14 flex items-center justify-end text-[16px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
            >
              Done
            </button>
          </div>
        </div>

        {/* Scrollable Steps & Code Preview */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-5 space-y-4">
          <p className="px-1 text-[13px] leading-relaxed text-[#8E8E93] dark:text-[#98989D]">
            Sync your meals, custom foods, goals, and favorites to your own
            private Google Sheet for free—no backend server required. The script
            automatically creates{' '}
            <span className="font-semibold text-[#1C1C1E] dark:text-white">
              Meals
            </span>
            ,{' '}
            <span className="font-semibold text-[#1C1C1E] dark:text-white">
              CustomFoods
            </span>
            , and{' '}
            <span className="font-semibold text-[#1C1C1E] dark:text-white">
              Settings
            </span>{' '}
            tabs.
          </p>

          {/* 5-Step Inset Grouped Card */}
          <ol className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
            {SETUP_STEPS.map((step, idx) => (
              <li key={step.title} className="px-4">
                <div
                  className={`flex items-start gap-3 py-3.5 ${
                    idx > 0
                      ? 'border-t border-gray-100 dark:border-[#38383A]'
                      : ''
                  }`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[12px] font-bold text-[#007AFF] dark:text-[#0A84FF] tabular-nums mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E] dark:text-white leading-tight">
                      {step.title}
                    </p>
                    <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D] leading-snug mt-1">
                      {step.detail}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          {/* Optional Collapsible Script Preview */}
          <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowCodePreview((prev) => !prev)}
              aria-expanded={showCodePreview}
              className="w-full min-h-[50px] flex items-center justify-between gap-2 px-4 py-3 text-left active:bg-black/[0.03] dark:active:bg-white/[0.06] transition"
            >
              <div className="flex items-center gap-2.5">
                <Code2
                  className="h-4 w-4 text-[#007AFF] dark:text-[#0A84FF]"
                  strokeWidth={2}
                />
                <span className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white">
                  Preview Code.gs
                </span>
              </div>
              {showCodePreview ? (
                <ChevronUp className="h-4 w-4 text-[#8E8E93] dark:text-[#98989D]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[#8E8E93] dark:text-[#98989D]" />
              )}
            </button>

            {showCodePreview && (
              <div className="border-t border-gray-100 dark:border-[#38383A] bg-[#F7F7FA] dark:bg-[#141416] p-3">
                <pre className="max-h-56 overflow-auto text-[11px] leading-relaxed text-[#1C1C1E] dark:text-[#E5E5EA] font-mono whitespace-pre">
                  {APPS_SCRIPT_CODE}
                </pre>
              </div>
            )}
          </div>
        </div>

        {/* Docked One-Tap Copy CTA */}
        <div className="shrink-0 bg-[#F2F2F7]/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border-t border-black/[0.06] dark:border-white/10 px-4 pt-3 pb-safe">
          <button
            type="button"
            onClick={handleCopyCode}
            className={`w-full min-h-12 rounded-[14px] text-white text-[16px] font-semibold tracking-[-0.015em] flex items-center justify-center gap-2 active:scale-[0.98] transition ${
              copied
                ? 'bg-[#34C759] dark:bg-[#30D158]'
                : 'bg-[#007AFF] dark:bg-[#0A84FF] active:bg-[#0071EB] dark:active:bg-[#1A8FFF]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-5 w-5" strokeWidth={2.4} />
                <span>Copied Apps Script Code</span>
              </>
            ) : (
              <>
                <Copy className="h-[18px] w-[18px]" strokeWidth={2} />
                <span>Copy Apps Script Code</span>
              </>
            )}
          </button>
        </div>
        </>
      )}
    </MotionSheet>
  );
}
