/**
 * Lightweight, zero-dependency Web Audio API UI sound effects synthesizer.
 * Produces subtle, tactile Apple-style sounds on the fly with lazy autoplay
 * unlocking for mobile Chrome/Safari and a persisted `soundEnabled` mute guard.
 */

const SOUND_ENABLED_STORAGE_KEY = 'soundEnabled';

let cachedSoundEnabled: boolean | null = null;
let sharedAudioCtx: AudioContext | null = null;
let unlockListenersAttached = false;

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: AudioContextConstructor;
    webkitAudioContext?: AudioContextConstructor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

export function loadStoredSoundEnabled(fallback = true): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(SOUND_ENABLED_STORAGE_KEY);
    if (raw === 'true') {
      cachedSoundEnabled = true;
      return true;
    }
    if (raw === 'false') {
      cachedSoundEnabled = false;
      return false;
    }
  } catch {
    // Ignore storage access errors
  }
  cachedSoundEnabled = fallback;
  return fallback;
}

export function saveSoundEnabled(enabled: boolean): void {
  cachedSoundEnabled = enabled;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SOUND_ENABLED_STORAGE_KEY,
      enabled ? 'true' : 'false'
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function isSoundEnabled(): boolean {
  if (cachedSoundEnabled !== null) {
    return cachedSoundEnabled;
  }
  return loadStoredSoundEnabled(true);
}

function attachUnlockListeners(): void {
  if (unlockListenersAttached || typeof window === 'undefined') return;
  unlockListenersAttached = true;

  const unlock = () => {
    if (!isSoundEnabled()) return;
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return;
    try {
      if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
        sharedAudioCtx = new Ctor();
      }
      if (sharedAudioCtx.state === 'suspended') {
        void sharedAudioCtx.resume().catch(() => {});
      }
    } catch {
      // Ignore browser autoplay restrictions until next gesture
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true, once: true });
  window.addEventListener('touchstart', unlock, { passive: true, once: true });
  window.addEventListener('keydown', unlock, { passive: true, once: true });
}

attachUnlockListeners();

function getReadyAudioContext(): AudioContext | null {
  if (!isSoundEnabled()) return null;
  const Ctor = getAudioContextConstructor();
  if (!Ctor) return null;

  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Ultra-crisp, soft mechanical tick (~34ms) for tab switches, date arrows,
 * toggles, steppers, and opening sheets.
 */
export function playTap(): void {
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1120, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.028);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.0025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.034);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.038);
  } catch {
    // Fail silently if audio scheduling fails
  }
}

/**
 * Gentle rising liquid "bloop" (420Hz -> 880Hz sine sweep, ~140ms)
 * for adding +250 ml / +500 ml water.
 */
export function playWaterDrop(): void {
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // Primary liquid sine sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.115);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.155);

    // Subtle airy harmonic shimmer
    const overtone = ctx.createOscillator();
    const overtoneGain = ctx.createGain();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(840, now + 0.015);
    overtone.frequency.exponentialRampToValueAtTime(1520, now + 0.11);

    overtoneGain.gain.setValueAtTime(0.0001, now + 0.015);
    overtoneGain.gain.linearRampToValueAtTime(0.045, now + 0.028);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.125);

    overtone.connect(overtoneGain);
    overtoneGain.connect(ctx.destination);

    overtone.start(now + 0.015);
    overtone.stop(now + 0.135);
  } catch {
    // Fail silently
  }
}

/**
 * Warm, satisfying two-note ascending chime (C5 -> G5, ~210ms)
 * when logging food items, confirming AI Quick-Log, copying meals, or saving weight.
 */
export function playMealLogged(): void {
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes: { freq: number; offset: number; duration: number; peak: number }[] = [
      { freq: 523.25, offset: 0, duration: 0.125, peak: 0.14 }, // C5
      { freq: 783.99, offset: 0.062, duration: 0.165, peak: 0.17 }, // G5
    ];

    for (const note of notes) {
      const start = now + note.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(note.peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + note.duration + 0.01);
    }
  } catch {
    // Fail silently
  }
}

/**
 * Bright, celebratory major chord arpeggio (C5 -> E5 -> G5 -> C6, ~250ms)
 * when hitting 100% of daily water goal or a weight milestone.
 */
export function playGoalReached(): void {
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes: { freq: number; offset: number; duration: number; peak: number }[] = [
      { freq: 523.25, offset: 0, duration: 0.12, peak: 0.13 }, // C5
      { freq: 659.25, offset: 0.048, duration: 0.13, peak: 0.15 }, // E5
      { freq: 783.99, offset: 0.096, duration: 0.14, peak: 0.16 }, // G5
      { freq: 1046.5, offset: 0.144, duration: 0.21, peak: 0.19 }, // C6
    ];

    for (const note of notes) {
      const start = now + note.offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(note.freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(note.peak, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + note.duration + 0.015);
    }
  } catch {
    // Fail silently
  }
}

/**
 * Soft downward muted thud/pop (300Hz -> 140Hz, ~110ms)
 * when deleting a meal entry, custom food, or weight log.
 */
export function playDelete(): void {
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.095);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.17, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.12);
  } catch {
    // Fail silently
  }
}

/**
 * Subtle, low double-pulse buzz (~175ms) when a form validation or sync error occurs.
 */
export function playError(): void {
  const ctx = getReadyAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const pulses = [0, 0.095];

    for (const offset of pulses) {
      const start = now + offset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185, start);
      osc.frequency.exponentialRampToValueAtTime(155, start + 0.065);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.078);
    }
  } catch {
    // Fail silently
  }
}
