import type { WeightByDate, WeightGoal } from '../types/nutrition';
import {
  formatDateHeaderMeta,
  getLastNDaysKeys,
  getTodayDateKey,
  isValidDateKey,
  parseLocalDateKey,
} from './dateUtils';
import { MAX_WEIGHT_KG, MIN_WEIGHT_KG, roundWeightKg } from './storage';

export type WeightRangeDays = 7 | 30;

export interface WeightPoint {
  dateKey: string;
  weightKg: number;
  shortLabel: string; // e.g. "Dec 3"
  inspectLabel: string; // e.g. "Today, Dec 5" or "Dec 3"
  dayIndex: number; // 0 .. rangeDays - 1
}

export interface LatestWeightEntry {
  dateKey: string;
  weightKg: number;
}

export interface WeightTrendSummary {
  latestOverall: LatestWeightEntry | null;
  points: WeightPoint[];
  deltaKg: number | null; // latest point in range minus earliest point in range
  spanDays: number;
  minWeightKg: number | null;
  maxWeightKg: number | null;
}

export interface AiWeightTrendMetrics {
  entryCount: number;
  spanDays: number;
  startWeightKg: number;
  latestWeightKg: number;
  deltaKg: number;
  weeklyRateKg: number;
}

export function formatWeightKg(value: number): string {
  const safe = Number.isFinite(value) ? roundWeightKg(value) : 0;
  return safe.toFixed(1);
}

export function formatSignedWeightDelta(deltaKg: number): string {
  const safe = Number.isFinite(deltaKg) ? roundWeightKg(deltaKg) : 0;
  if (Math.abs(safe) < 0.05) return '0.0 kg';
  const sign = safe > 0 ? '+' : '-';
  return `${sign}${Math.abs(safe).toFixed(1)} kg`;
}

export function getSortedWeightEntries(
  weightByDate: WeightByDate
): LatestWeightEntry[] {
  return Object.entries(weightByDate)
    .filter(
      ([key, val]) =>
        isValidDateKey(key) &&
        typeof val === 'number' &&
        Number.isFinite(val) &&
        val >= MIN_WEIGHT_KG &&
        val <= MAX_WEIGHT_KG
    )
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, val]) => ({
      dateKey,
      weightKg: roundWeightKg(val),
    }));
}

export function getLatestWeightEntry(
  weightByDate: WeightByDate
): LatestWeightEntry | null {
  const entries = getSortedWeightEntries(weightByDate);
  return entries.length > 0 ? entries[entries.length - 1] : null;
}

export function getWeightTrendSummary(
  weightByDate: WeightByDate,
  rangeDays: WeightRangeDays,
  todayDateKey: string = getTodayDateKey()
): WeightTrendSummary {
  const latestOverall = getLatestWeightEntry(weightByDate);
  const windowKeys = getLastNDaysKeys(todayDateKey, rangeDays);
  const points: WeightPoint[] = [];

  windowKeys.forEach((dateKey, dayIndex) => {
    const raw = weightByDate[dateKey];
    if (
      typeof raw !== 'number' ||
      !Number.isFinite(raw) ||
      raw < MIN_WEIGHT_KG ||
      raw > MAX_WEIGHT_KG
    ) {
      return;
    }
    const meta = formatDateHeaderMeta(dateKey);
    const inspectLabel = meta.isToday
      ? `Today · ${meta.shortDate}`
      : meta.isYesterday
        ? `Yesterday · ${meta.shortDate}`
        : meta.shortDate;

    points.push({
      dateKey,
      weightKg: roundWeightKg(raw),
      shortLabel: meta.shortDate,
      inspectLabel,
      dayIndex,
    });
  });

  if (points.length === 0) {
    return {
      latestOverall,
      points,
      deltaKg: null,
      spanDays: 0,
      minWeightKg: null,
      maxWeightKg: null,
    };
  }

  let minWeightKg = Infinity;
  let maxWeightKg = -Infinity;
  for (const pt of points) {
    if (pt.weightKg < minWeightKg) minWeightKg = pt.weightKg;
    if (pt.weightKg > maxWeightKg) maxWeightKg = pt.weightKg;
  }

  const first = points[0];
  const last = points[points.length - 1];
  const deltaKg =
    points.length >= 2 ? roundWeightKg(last.weightKg - first.weightKg) : null;
  const spanDays =
    points.length >= 2 ? Math.max(1, last.dayIndex - first.dayIndex) : 0;

  return {
    latestOverall,
    points,
    deltaKg,
    spanDays,
    minWeightKg: Number.isFinite(minWeightKg) ? minWeightKg : null,
    maxWeightKg: Number.isFinite(maxWeightKg) ? maxWeightKg : null,
  };
}

/**
 * Evaluates whether a weight change aligns with the user's weightGoal.
 */
export function getWeightDeltaTone(
  deltaKg: number | null,
  weightGoal: WeightGoal
): 'aligned' | 'opposite' | 'neutral' {
  if (deltaKg === null || !Number.isFinite(deltaKg)) return 'neutral';
  const rounded = roundWeightKg(deltaKg);

  if (weightGoal === 'maintain') {
    return Math.abs(rounded) <= 0.5 ? 'aligned' : 'opposite';
  }
  if (weightGoal === 'lose') {
    if (rounded <= -0.1) return 'aligned';
    if (rounded >= 0.2) return 'opposite';
    return 'neutral';
  }
  // gain
  if (rounded >= 0.1) return 'aligned';
  if (rounded <= -0.2) return 'opposite';
  return 'neutral';
}

/**
 * Computes a 7–14 day weight trend summary for the AI Insights engine & Gemini coach.
 * Uses the 14-day window ending today (or falls back to the last 7 days if all logs are within 7 days).
 */
export function getAiWeightTrendMetrics(
  weightByDate: WeightByDate,
  todayDateKey: string = getTodayDateKey()
): AiWeightTrendMetrics | null {
  const windowKeys = getLastNDaysKeys(todayDateKey, 14);
  const windowSet = new Set(windowKeys);
  const entries = getSortedWeightEntries(weightByDate).filter((entry) =>
    windowSet.has(entry.dateKey)
  );

  if (entries.length < 2) {
    return null;
  }

  const first = entries[0];
  const last = entries[entries.length - 1];
  const msPerDay = 24 * 60 * 60 * 1000;
  const startDate = parseLocalDateKey(first.dateKey);
  const endDate = parseLocalDateKey(last.dateKey);
  const spanDays = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / msPerDay)
  );

  const deltaKg = roundWeightKg(last.weightKg - first.weightKg);
  const weeklyRateKg = roundWeightKg((deltaKg / spanDays) * 7);

  return {
    entryCount: entries.length,
    spanDays,
    startWeightKg: first.weightKg,
    latestWeightKg: last.weightKg,
    deltaKg,
    weeklyRateKg,
  };
}

/**
 * Generates a smooth monotone-clamped cubic Bézier SVG path through points
 * so the trend curve looks Apple Health smooth without overshooting peaks/valleys.
 */
export function buildSmoothSvgPath(
  coords: { x: number; y: number }[]
): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) {
    return `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  }

  const parts: string[] = [
    `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`,
  ];

  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];

    const minY = Math.min(p1.y, p2.y);
    const maxY = Math.max(p1.y, p2.y);

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const rawCp1y = p1.y + (p2.y - p0.y) / 6;
    const cp1y = Math.min(maxY, Math.max(minY, rawCp1y));

    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const rawCp2y = p2.y - (p3.y - p1.y) / 6;
    const cp2y = Math.min(maxY, Math.max(minY, rawCp2y));

    parts.push(
      `C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`
    );
  }

  return parts.join(' ');
}
