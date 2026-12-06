import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpCircle, RefreshCw, X } from 'lucide-react';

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
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed top-[max(0.85rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-2rem)] max-w-[390px]"
        >
          <div className="pointer-events-auto rounded-full bg-[#FFFDF9] dark:bg-[#111215] border border-[#143A2C]/14 dark:border-white/[0.12] shadow-md pl-3 pr-1.5 py-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#143A2C]/10 dark:bg-[#2563EB]/16 text-[#143A2C] dark:text-[#2563EB]">
                {isUpdating ? (
                  <RefreshCw
                    className="h-3.5 w-3.5 animate-spin"
                    strokeWidth={2.2}
                  />
                ) : (
                  <ArrowUpCircle className="h-4 w-4" strokeWidth={2.1} />
                )}
              </span>
              <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#143A2C] dark:text-[#F5F5F7] truncate">
                {isUpdating ? 'Updating app...' : 'Update Available'}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.14 }}
                disabled={isUpdating}
                onClick={onUpdateNow}
                className="min-h-8 px-3 rounded-full cta-orange-btn text-white text-[12px] font-semibold whitespace-nowrap disabled:opacity-50 transition-opacity"
              >
                {isUpdating ? 'Installing' : 'Update Now'}
              </motion.button>

              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss update banner"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#5C7267] dark:text-[#8E8E93] hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
