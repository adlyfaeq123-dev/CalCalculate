import { useEffect, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'framer-motion';

interface AnimatedNumberProps {
  value: number;
  format?: (val: number) => string;
  duration?: number;
  className?: string;
}

const defaultFormat = (val: number) => Math.round(val).toLocaleString('en-US');

/**
 * Smooth rolling numeric counter using framer-motion's animate().
 * Automatically respects prefers-reduced-motion and renders crisp tabular-nums.
 */
export function AnimatedNumber({
  value,
  format = defaultFormat,
  duration = 0.34,
  className = '',
}: AnimatedNumberProps) {
  const prefersReducedMotion = useReducedMotion();
  const safeInitial = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(safeInitial);
  const currentRef = useRef<number>(safeInitial);

  useEffect(() => {
    const target = Number.isFinite(value) ? value : 0;

    if (prefersReducedMotion || currentRef.current === target) {
      currentRef.current = target;
      setDisplayValue(target);
      return;
    }

    const controls = animate(currentRef.current, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => {
        currentRef.current = latest;
        setDisplayValue(latest);
      },
      onComplete: () => {
        currentRef.current = target;
        setDisplayValue(target);
      },
    });

    return () => controls.stop();
  }, [value, duration, prefersReducedMotion]);

  return <span className={`tabular-nums ${className}`}>{format(displayValue)}</span>;
}
