import { useId } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Check } from 'lucide-react';

interface WaterBottleVisualProps {
  percent: number; // 0 to 100
  isGoalReached: boolean;
  bubbleBurstKey: number;
  floatingBadges: { id: number; amount: 250 | 500 }[];
  onQuickTap: () => void;
  size?: 'default' | 'compact';
}

const BOTTLE_INNER_TOP = 24;
const BOTTLE_INNER_BOTTOM = 114;
const BOTTLE_INNER_HEIGHT = BOTTLE_INNER_BOTTOM - BOTTLE_INNER_TOP; // 90px

const MICRO_BUBBLES = [
  { cx: 22, r: 2.1, delay: 0, dx: -2 },
  { cx: 31, r: 2.6, delay: 0.08, dx: 2.5 },
  { cx: 40, r: 1.9, delay: 0.14, dx: -1.5 },
  { cx: 48, r: 2.3, delay: 0.05, dx: 2 },
  { cx: 35, r: 1.7, delay: 0.18, dx: -1 },
];

export function WaterBottleVisual({
  percent,
  isGoalReached,
  bubbleBurstKey,
  floatingBadges,
  onQuickTap,
  size = 'default',
}: WaterBottleVisualProps) {
  const clipId = useId();
  const liquidGradId = useId();
  const glassSheenId = useId();
  const prefersReducedMotion = useReducedMotion();
  const isCompact = size === 'compact';
  const svgWidth = isCompact ? 56 : 68;
  const svgHeight = isCompact ? 96 : 118;

  const clamped = Math.min(Math.max(Number.isFinite(percent) ? percent : 0, 0), 100);
  const fillState: 'low' | 'mid' | 'full' = isGoalReached
    ? 'full'
    : clamped >= 50
      ? 'mid'
      : 'low';

  const gradColors =
    fillState === 'full'
      ? { top: 'var(--water-full-top)', bottom: 'var(--water-full-bottom)' }
      : fillState === 'mid'
        ? { top: 'var(--water-mid-top)', bottom: 'var(--water-mid-bottom)' }
        : { top: 'var(--water-low-top)', bottom: 'var(--water-low-bottom)' };

  // When 0%, push liquid cleanly below the clip bottom; at 100%, lift slightly above top so wave fills completely
  const targetSurfaceY =
    clamped <= 0
      ? BOTTLE_INNER_BOTTOM + 8
      : clamped >= 100
        ? BOTTLE_INNER_TOP - 6
        : BOTTLE_INNER_BOTTOM - (clamped / 100) * BOTTLE_INNER_HEIGHT;

  const showBubbles = bubbleBurstKey > 0 && clamped >= 50 && !prefersReducedMotion;

  return (
    <div className="relative flex flex-col items-center justify-center shrink-0">
      {/* Rising +250 ml / +500 ml Floating Badges above Bottle */}
      <AnimatePresence>
        {floatingBadges.map((badge) => (
          <motion.span
            key={badge.id}
            aria-hidden="true"
            initial={{ opacity: 0.95, y: 2, scale: 0.88 }}
            animate={{ opacity: 0, y: -24, scale: 1.06 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.62, ease: 'easeOut' }}
            className={`pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-20 text-[11px] font-bold tabular-nums whitespace-nowrap ${
              isGoalReached
                ? 'text-[#EC4899] dark:text-[#FB923C]'
                : 'text-[#143A2C] dark:text-[#60A5FA]'
            }`}
          >
            +{badge.amount} ml
          </motion.span>
        ))}
      </AnimatePresence>

      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        transition={{ type: 'spring', stiffness: 460, damping: 24 }}
        onClick={onQuickTap}
        aria-label={`Water bottle ${Math.round(clamped)}% full. Tap to add 250 ml`}
        title="Tap bottle to add +250 ml"
        className="relative flex items-center justify-center rounded-2xl p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#32ADE6]/50"
      >
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox="0 0 70 122"
          className="overflow-visible select-none"
          style={
            isGoalReached
              ? {
                  filter: 'drop-shadow(0 2px 12px var(--water-glow-full))',
                }
              : clamped >= 50
                ? {
                    filter: 'drop-shadow(0 3px 10px var(--water-glow-mid))',
                  }
                : {
                    filter: 'drop-shadow(0 2px 8px var(--water-glow-low))',
                  }
          }
        >
          <defs>
            {/* Interior Liquid Clip Silhouette */}
            <clipPath id={clipId}>
              <path d="M 26 23 L 44 23 L 44 29 C 44 33, 56 36, 56 46 L 56 102 C 56 110, 50 115, 42 115 L 28 115 C 20 115, 14 110, 14 102 L 14 46 C 14 36, 26 33, 26 29 Z" />
            </clipPath>

            {/* Dynamic Liquid Fill Gradient */}
            <linearGradient id={liquidGradId} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={gradColors.top} />
              <stop offset="100%" stopColor={gradColors.bottom} />
            </linearGradient>

            {/* Left Frosted Glass Specular Reflection */}
            <linearGradient id={glassSheenId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.04" />
            </linearGradient>
          </defs>

          {/* Minimalist Bottle Cap */}
          <rect
            x="23"
            y="6"
            width="24"
            height="10"
            rx="3.5"
            className="fill-[#1B4332]/20 dark:fill-[#3B82F6]/28 stroke-[#143A2C]/55 dark:stroke-[#60A5FA]/55"
            strokeWidth="1.4"
          />
          {/* Cap Rim Collar */}
          <rect
            x="24.5"
            y="16.5"
            width="21"
            height="4"
            rx="1.5"
            className="fill-black/[0.08] dark:fill-white/15"
          />

          {/* Frosted Glass Bottle Interior Backing */}
          <path
            d="M 26 21 L 44 21 L 44 29 C 44 34, 57 37, 57 46 L 57 102 C 57 110.5, 50.5 116, 42 116 L 28 116 C 19.5 116, 13 110.5, 13 102 L 13 46 C 13 37, 26 34, 26 29 Z"
            className="fill-black/[0.045] dark:fill-white/[0.06]"
          />

          {/* Clipped Animated Liquid + Surface Waves + Micro-Bubbles */}
          <g clipPath={`url(#${clipId})`}>
            <motion.g
              initial={false}
              animate={{ y: targetSurfaceY }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.15 }
                  : { type: 'spring', stiffness: 155, damping: 20, mass: 0.9 }
              }
            >
              {/* Back Secondary Translucent Wave */}
              <motion.path
                d="M -60 2 Q -45 -3, -30 2 T 0 2 T 30 2 T 60 2 T 90 2 T 120 2 L 120 120 L -60 120 Z"
                fill={gradColors.top}
                fillOpacity={0.42}
                animate={
                  prefersReducedMotion || clamped <= 0 || clamped >= 100
                    ? { x: 0 }
                    : { x: [0, 30] }
                }
                transition={{
                  duration: 3.4,
                  repeat: Infinity,
                  ease: 'linear',
                }}
              />

              {/* Primary Liquid Body + Front Animated Wave */}
              <motion.path
                d="M -60 3 Q -45 8, -30 3 T 0 3 T 30 3 T 60 3 T 90 3 T 120 3 L 120 122 L -60 122 Z"
                fill={`url(#${liquidGradId})`}
                animate={
                  prefersReducedMotion || clamped <= 0 || clamped >= 100
                    ? { x: 0 }
                    : { x: [0, -30] }
                }
                transition={{
                  duration: 2.6,
                  repeat: Infinity,
                  ease: 'linear',
                }}
              />
            </motion.g>

            {/* Rising Micro-Bubbles on +250/+500 ml tap (50%–100%) */}
            {showBubbles &&
              MICRO_BUBBLES.map((bubble, idx) => (
                <motion.circle
                  key={`${bubbleBurstKey}-${idx}`}
                  cx={bubble.cx}
                  r={bubble.r}
                  fill="#FFFFFF"
                  initial={{
                    cy: BOTTLE_INNER_BOTTOM - 4,
                    opacity: 0.75,
                    x: 0,
                  }}
                  animate={{
                    cy: Math.max(BOTTLE_INNER_TOP + 6, targetSurfaceY + 6),
                    opacity: [0.8, 0.65, 0],
                    x: [0, bubble.dx, 0],
                  }}
                  transition={{
                    duration: 0.85,
                    delay: bubble.delay,
                    ease: 'easeOut',
                  }}
                />
              ))}
          </g>

          {/* Glossy Left Vertical Glass Reflection */}
          <path
            d="M 19 48 C 19 44, 21 41, 23.5 39 L 23.5 103 C 20.5 103, 19 101, 19 98 Z"
            fill={`url(#${glassSheenId})`}
          />

          {/* Minimalist Measurement Tick Marks (25%, 50%, 75%) */}
          {[46.5, 69, 91.5].map((yPos, idx) => (
            <line
              key={yPos}
              x1={idx === 1 ? 45 : 48}
              y1={yPos}
              x2="53.5"
              y2={yPos}
              stroke="currentColor"
              strokeWidth="1.25"
              strokeLinecap="round"
              className="text-black/22 dark:text-white/30"
            />
          ))}

          {/* Crisp Frosted Bottle Glass Outline */}
          <path
            d="M 26 21 L 44 21 L 44 29 C 44 34, 57 37, 57 46 L 57 102 C 57 110.5, 50.5 116, 42 116 L 28 116 C 19.5 116, 13 110.5, 13 102 L 13 46 C 13 37, 26 34, 26 29 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            className={
              isGoalReached
                ? 'text-[#143A2C]/85 dark:text-[#60A5FA]/90 transition-colors duration-300'
                : 'text-[#143A2C]/30 dark:text-white/25 transition-colors duration-300'
            }
          />
        </svg>

        {/* Celebratory Checkmark Badge Perched on Bottle at 100% */}
        <AnimatePresence>
          {isGoalReached && (
            <motion.span
              key="bottle-goal-check"
              initial={{ scale: 0, rotate: -25, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 460, damping: 22 }}
              className={`pointer-events-none absolute -top-0.5 -right-0.5 flex items-center justify-center rounded-full bg-gradient-to-br from-[#EC4899] to-[#FF2D87] dark:from-[#F97316] dark:to-[#FF6B00] text-white shadow-[0_3px_12px_rgba(236,72,153,0.45)] dark:shadow-[0_3px_12px_rgba(249,115,22,0.55)] ring-2 ring-[#FFFDF9] dark:ring-[#13151C] ${
                isCompact ? 'h-5 w-5' : 'h-6 w-6'
              }`}
            >
              <Check
                className={isCompact ? 'h-3 w-3' : 'h-3.5 w-3.5'}
                strokeWidth={3}
              />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>
    </div>
  );
}
