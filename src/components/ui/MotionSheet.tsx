import { useEffect, type ReactNode } from 'react';
import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
  type PanInfo,
} from 'framer-motion';

interface MotionSheetProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabelledBy: string;
  dismissLabel: string;
  maxHeightClass?: string;
  zIndexClass?: string;
  /** Render prop receiving a pointerDown handler to attach to the sheet's header/grabber for drag-to-dismiss */
  children: (startDrag: (event: React.PointerEvent) => void) => ReactNode;
}

export function MotionSheet({
  isOpen,
  onClose,
  ariaLabelledBy,
  dismissLabel,
  maxHeightClass = 'max-h-[90dvh]',
  zIndexClass = 'z-50',
  children,
}: MotionSheetProps) {
  const dragControls = useDragControls();
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 100 || info.velocity.y > 500) {
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className={`fixed inset-0 ${zIndexClass} flex items-end justify-center`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={ariaLabelledBy}
        >
          {/* Blurred Dimmed Backdrop */}
          <motion.button
            type="button"
            aria-label={dismissLabel}
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReducedMotion ? 0.08 : 0.2 }}
            className="fixed inset-0 bg-black/35 dark:bg-black/65 backdrop-blur-sm"
          />

          {/* Spring Slide-Up Matte Glass Sheet with Drag-to-Dismiss */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: '100%' }}
            transition={
              prefersReducedMotion
                ? { duration: 0.12 }
                : { type: 'spring', stiffness: 380, damping: 34, mass: 0.9 }
            }
            drag={prefersReducedMotion ? false : 'y'}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0 }}
            dragElastic={{ top: 0.04, bottom: 0.35 }}
            onDragEnd={handleDragEnd}
            className={`relative z-10 flex flex-col w-full max-w-md ${maxHeightClass} rounded-t-[28px] bg-[#F5EFE6]/96 dark:bg-[#13151C]/96 backdrop-blur-2xl border-t border-[#143A2C]/10 dark:border-white/[0.08] shadow-[0_-12px_40px_rgba(20,58,44,0.12)] dark:shadow-[0_-16px_48px_rgba(0,0,0,0.65)] overflow-hidden transition-colors duration-200`}
          >
            {children((event) => dragControls.start(event))}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
