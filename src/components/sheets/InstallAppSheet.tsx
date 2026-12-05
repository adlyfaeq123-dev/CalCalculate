import { PlusSquare, Share, Smartphone } from 'lucide-react';
import { MotionSheet } from '../ui/MotionSheet';

interface InstallAppSheetProps {
  isOpen: boolean;
  isIos: boolean;
  onClose: () => void;
}

export function InstallAppSheet({
  isOpen,
  isIos,
  onClose,
}: InstallAppSheetProps) {
  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="install-app-sheet-title"
      dismissLabel="Dismiss Install App instructions"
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
            <div className="w-11 shrink-0" aria-hidden="true" />
            <h2
              id="install-app-sheet-title"
              className="flex-1 min-w-0 text-center text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white truncate"
            >
              Add to Home Screen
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
          {/* App Identity Card */}
          <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 flex items-center gap-3.5">
            <img
              src="/apple-touch-icon.png"
              alt="Calorie Counter app icon"
              className="h-12 w-12 shrink-0 rounded-[12px] shadow-[0_2px_8px_rgba(0,0,0,0.18)]"
            />
            <div className="min-w-0">
              <p className="text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white leading-tight">
                Calorie Counter
              </p>
              <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-snug">
                Launches full-screen like a native app and works completely
                offline.
              </p>
            </div>
          </div>

          {/* 2-Step iOS Safari Guide */}
          <section aria-label="iOS installation steps" className="space-y-2">
            <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
              {isIos ? '2 Simple Steps in Safari' : 'How to Install on iPhone & iPad'}
            </h3>

            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
              {/* Step 1 */}
              <div className="p-4 flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                  <Share className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                    1. Tap the Share Icon
                  </p>
                  <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D] mt-1 leading-snug">
                    Tap the <strong>Share</strong> button at the bottom of your
                    Safari toolbar.
                  </p>
                </div>
              </div>

              {/* Step 2 */}
              <div className="px-4">
                <div className="py-4 border-t border-gray-100 dark:border-[#38383A] flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#34C759]/12 dark:bg-[#30D158]/20 text-[#34C759] dark:text-[#30D158]">
                    <PlusSquare className="h-[18px] w-[18px]" strokeWidth={2} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                      2. Tap &ldquo;Add to Home Screen&rdquo;
                    </p>
                    <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D] mt-1 leading-snug">
                      Scroll down the share sheet, choose{' '}
                      <strong>Add to Home Screen</strong>, then tap{' '}
                      <strong>Add</strong> in the top-right corner.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Android / Desktop Browser Note when not on iOS */}
          {!isIos && (
            <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-3.5 flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#5856D6]/12 dark:bg-[#5E5CE6]/20 text-[#5856D6] dark:text-[#5E5CE6] mt-0.5">
                <Smartphone className="h-4 w-4" strokeWidth={2} />
              </div>
              <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] leading-relaxed">
                <strong className="text-[#1C1C1E] dark:text-white">
                  Using Chrome or Edge?
                </strong>{' '}
                Open your browser menu (<strong>⋮</strong>) or click the install
                icon in the address bar and select{' '}
                <strong>Install app</strong>.
              </p>
            </div>
          )}

          <div className="pb-4">
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[15px] font-semibold active:scale-[0.98] transition"
            >
              Got It
            </button>
          </div>
        </div>
        </>
      )}
    </MotionSheet>
  );
}
