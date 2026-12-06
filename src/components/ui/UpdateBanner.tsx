import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Sparkles, X } from 'lucide-react';

interface UpdateBannerProps {
  visible: boolean;
  isUpdating: boolean;
  onUpdateNow: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({
  visible,
  isUpdating,
  onUpdateNow,
  onDismiss,
}: UpdateBannerProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="pwa-update-banner"
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: -28, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          className="pointer-events-none fixed top-[max(0.85rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-2rem)] max-w-[390px]"
        >
          <div className="pointer-events-auto rounded-full p-[1px] ai-iridescent-border shadow-[0_10px_32px_rgba(0,0,0,0.16)] dark:shadow-[0_12px_36px_rgba(0,0,0,0.65)]">
            <div className="rounded-full bg-[#FFFDF9]/94 dark:bg-[#13151C]/94 backdrop-blur-2xl pl-3 pr-1.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1B4332]/12 dark:bg-[#3B82F6]/22 text-[#143A2C] dark:text-[#60A5FA]">
                  {isUpdating ? (
                    <RefreshCw
                      className="h-3.5 w-3.5 animate-spin"
                      strokeWidth={2.3}
                    />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} />
                  )}
                </span>
                <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#143A2C] dark:text-white truncate">
                  {isUpdating ? 'Updating app...' : 'Update Available'}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  disabled={isUpdating}
                  onClick={onUpdateNow}
                  className="min-h-8 px-3 rounded-full cta-orange-btn text-white text-[12px] font-semibold whitespace-nowrap disabled:opacity-50 hover:brightness-105 transition"
                >
                  {isUpdating ? 'Installing' : 'Update Now'}
                </motion.button>

                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Dismiss update banner"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[#8E8E93] dark:text-[#98989D] hover:bg-black/[0.06] dark:hover:bg-white/10 active:scale-90 transition"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.3} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
