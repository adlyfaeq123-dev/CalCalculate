/**
 * Safe mobile haptic feedback helper using the Vibration API.
 * Silently no-ops on desktop browsers, iOS Safari, or devices without vibration support.
 */

function canVibrate(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  );
}

/** Crisp light tap for buttons, steppers, and toggles */
export function hapticTap(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(10);
  } catch {
    // Ignore unsupported vibration errors
  }
}

/** Subtle ultra-light tick for date switches or tab selection */
export function hapticLight(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate(6);
  } catch {
    // Ignore unsupported vibration errors
  }
}

/** Celebratory double-pulse for logging a meal or hitting the daily water goal */
export function hapticSuccess(): void {
  if (!canVibrate()) return;
  try {
    navigator.vibrate([15, 40, 15]);
  } catch {
    // Ignore unsupported vibration errors
  }
}
