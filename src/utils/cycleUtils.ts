import type {
  CycleData,
  CycleDayLog,
  CycleFlow,
  CyclePhase,
} from '../types/nutrition';
import {
  getTodayDateKey,
  isValidDateKey,
  parseLocalDateKey,
  shiftDateKey,
  toLocalDateKey,
} from './dateUtils';
import {
  MAX_CYCLE_LENGTH,
  MAX_PERIOD_LENGTH,
  MIN_CYCLE_LENGTH,
  MIN_PERIOD_LENGTH,
} from './storage';

export const CYCLE_FLOW_OPTIONS: { id: CycleFlow; label: string }[] = [
  { id: 'spotting', label: 'Spotting' },
  { id: 'light', label: 'Light' },
  { id: 'medium', label: 'Medium' },
  { id: 'heavy', label: 'Heavy' },
];

export const CYCLE_SYMPTOM_CHIPS: string[] = [
  'Cramps',
  'Fatigue',
  'Bloating',
  'Cravings',
  'Headache',
  'Backache',
  'Low Mood',
  'Energized',
];

export interface LoggedCycleSpan {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  periodLengthDays: number;
}

export interface CyclePredictionSummary {
  hasLogs: boolean;
  cycles: LoggedCycleSpan[];
  effectiveCycleLength: number;
  effectivePeriodLength: number;
  isAutoRefined: boolean;
  currentCycleDay: number | null;
  currentPeriodDay: number | null;
  isPeriodToday: boolean;
  currentPhase: CyclePhase | null;
  isLateLuteal: boolean;
  nextPeriodStartDate: string | null;
  daysUntilNextPeriod: number | null;
  fertileStartDate: string | null;
  fertileEndDate: string | null;
  ovulationDate: string | null;
  loggedPeriodDates: Set<string>;
  predictedPeriodDates: Set<string>;
  fertileWindowDates: Set<string>;
  ovulationDates: Set<string>;
  statusBadge: string;
  countdownLabel: string;
  summaryPillText: string;
  recentSymptoms: string[];
}

export function diffDaysBetweenKeys(startKey: string, endKey: string): number {
  const start = parseLocalDateKey(startKey);
  const end = parseLocalDateKey(endKey);
  const diffMs = end.getTime() - start.getTime();
  return Math.round(diffMs / 86400000);
}

/**
 * Groups consecutive logged period days (allowing a 1-day gap inside an active
 * bleeding window) into chronological cycle spans.
 */
export function groupLoggedCycles(
  logsByDate: Record<string, CycleDayLog>
): LoggedCycleSpan[] {
  const periodKeys = Object.entries(logsByDate)
    .filter(([key, log]) => isValidDateKey(key) && Boolean(log?.isPeriod))
    .map(([key]) => key)
    .sort();

  if (periodKeys.length === 0) {
    return [];
  }

  const spans: LoggedCycleSpan[] = [];
  let start = periodKeys[0];
  let end = periodKeys[0];

  for (let i = 1; i < periodKeys.length; i += 1) {
    const key = periodKeys[i];
    const gap = diffDaysBetweenKeys(end, key);
    if (gap <= 2) {
      end = key;
    } else {
      spans.push({
        startDate: start,
        endDate: end,
        periodLengthDays: diffDaysBetweenKeys(start, end) + 1,
      });
      start = key;
      end = key;
    }
  }

  spans.push({
    startDate: start,
    endDate: end,
    periodLengthDays: diffDaysBetweenKeys(start, end) + 1,
  });

  return spans;
}

export function computeCycleSummary(
  cycleData: CycleData,
  todayDateKey: string = getTodayDateKey()
): CyclePredictionSummary {
  const logsByDate = cycleData.logsByDate ?? {};
  const cycles = groupLoggedCycles(logsByDate);

  const loggedPeriodDates = new Set<string>();
  for (const [key, log] of Object.entries(logsByDate)) {
    if (isValidDateKey(key) && log?.isPeriod) {
      loggedPeriodDates.add(key);
    }
  }

  // Auto-refine average cycle length once 2+ cycles exist with realistic intervals
  const validIntervals: number[] = [];
  for (let i = 1; i < cycles.length; i += 1) {
    const interval = diffDaysBetweenKeys(
      cycles[i - 1].startDate,
      cycles[i].startDate
    );
    if (interval >= MIN_CYCLE_LENGTH && interval <= MAX_CYCLE_LENGTH) {
      validIntervals.push(interval);
    }
  }

  const isAutoRefined = validIntervals.length >= 1;
  const effectiveCycleLength = isAutoRefined
    ? Math.min(
        MAX_CYCLE_LENGTH,
        Math.max(
          MIN_CYCLE_LENGTH,
          Math.round(
            validIntervals.reduce((sum, val) => sum + val, 0) /
              validIntervals.length
          )
        )
      )
    : Math.min(
        MAX_CYCLE_LENGTH,
        Math.max(MIN_CYCLE_LENGTH, Math.round(cycleData.averageCycleLength))
      );

  const validPeriodLengths = cycles
    .map((c) => c.periodLengthDays)
    .filter((len) => len >= MIN_PERIOD_LENGTH && len <= MAX_PERIOD_LENGTH);

  const effectivePeriodLength =
    validPeriodLengths.length >= 2
      ? Math.min(
          MAX_PERIOD_LENGTH,
          Math.max(
            MIN_PERIOD_LENGTH,
            Math.round(
              validPeriodLengths.reduce((sum, val) => sum + val, 0) /
                validPeriodLengths.length
            )
          )
        )
      : Math.min(
          MAX_PERIOD_LENGTH,
          Math.max(MIN_PERIOD_LENGTH, Math.round(cycleData.averagePeriodLength))
        );

  // Collect recent symptoms from last 4 days for AI nutrition context
  const recentSymptomSet = new Set<string>();
  for (let offset = -3; offset <= 0; offset += 1) {
    const key = shiftDateKey(todayDateKey, offset);
    const log = logsByDate[key];
    if (log?.symptoms) {
      for (const s of log.symptoms) {
        recentSymptomSet.add(s);
      }
    }
  }
  const recentSymptoms = Array.from(recentSymptomSet);

  const predictedPeriodDates = new Set<string>();
  const fertileWindowDates = new Set<string>();
  const ovulationDates = new Set<string>();

  if (cycles.length === 0) {
    return {
      hasLogs: false,
      cycles: [],
      effectiveCycleLength,
      effectivePeriodLength,
      isAutoRefined: false,
      currentCycleDay: null,
      currentPeriodDay: null,
      isPeriodToday: false,
      currentPhase: null,
      isLateLuteal: false,
      nextPeriodStartDate: null,
      daysUntilNextPeriod: null,
      fertileStartDate: null,
      fertileEndDate: null,
      ovulationDate: null,
      loggedPeriodDates,
      predictedPeriodDates,
      fertileWindowDates,
      ovulationDates,
      statusBadge: 'Not Logged Yet',
      countdownLabel: 'Tap Log Period to start predictions',
      summaryPillText: 'Cycle Tracker · Tap to log period',
      recentSymptoms,
    };
  }

  // Pick the most recent cycle starting on or before today (or latest logged cycle)
  const pastOrCurrentCycles = cycles.filter(
    (span) => span.startDate <= todayDateKey
  );
  const latestCycle =
    pastOrCurrentCycles[pastOrCurrentCycles.length - 1] ??
    cycles[cycles.length - 1];

  const daysSinceStart = diffDaysBetweenKeys(
    latestCycle.startDate,
    todayDateKey
  );
  const currentCycleDay = Math.max(1, daysSinceStart + 1);
  const isPeriodToday = loggedPeriodDates.has(todayDateKey);

  let currentPeriodDay: number | null = null;
  if (isPeriodToday) {
    currentPeriodDay = Math.max(
      1,
      diffDaysBetweenKeys(latestCycle.startDate, todayDateKey) + 1
    );
  }

  // Next predicted period start date: advance in whole cycle increments until >= today
  // (unless today is within the current cycle's remaining days)
  let nextPeriodStartDate = shiftDateKey(
    latestCycle.startDate,
    effectiveCycleLength
  );
  // If user is more than 14 days past expected date without logging, keep showing overdue cleanly
  // while projecting future cycles from that anchor
  const daysUntilNextPeriod = diffDaysBetweenKeys(
    todayDateKey,
    nextPeriodStartDate
  );

  // Ovulation typically occurs ~14 days prior to the next period
  const ovulationOffset = Math.max(
    effectivePeriodLength + 1,
    effectiveCycleLength - 14
  );

  // Project fertile windows & predicted periods for current cycle + next 3 cycles
  for (let cycleIdx = 0; cycleIdx < 4; cycleIdx += 1) {
    const cycleAnchor = shiftDateKey(
      latestCycle.startDate,
      cycleIdx * effectiveCycleLength
    );
    const ovDate = shiftDateKey(cycleAnchor, ovulationOffset);
    ovulationDates.add(ovDate);

    for (let f = -4; f <= 1; f += 1) {
      const fDate = shiftDateKey(ovDate, f);
      if (!loggedPeriodDates.has(fDate)) {
        fertileWindowDates.add(fDate);
      }
    }

    if (cycleIdx >= 1) {
      for (let p = 0; p < effectivePeriodLength; p += 1) {
        const pDate = shiftDateKey(cycleAnchor, p);
        if (!loggedPeriodDates.has(pDate)) {
          predictedPeriodDates.add(pDate);
        }
      }
    }
  }

  const currentOvulationDate = shiftDateKey(
    latestCycle.startDate,
    ovulationOffset
  );
  const fertileStartDate = shiftDateKey(currentOvulationDate, -4);
  const fertileEndDate = shiftDateKey(currentOvulationDate, 1);

  // Determine current phase
  const cycleDayMod =
    ((currentCycleDay - 1) % effectiveCycleLength) + 1;
  let currentPhase: CyclePhase;
  if (isPeriodToday || currentCycleDay <= effectivePeriodLength) {
    currentPhase = 'Menstrual';
  } else if (
    cycleDayMod >= ovulationOffset - 1 &&
    cycleDayMod <= ovulationOffset + 2
  ) {
    currentPhase = 'Ovulation';
  } else if (cycleDayMod < ovulationOffset - 1) {
    currentPhase = 'Follicular';
  } else {
    currentPhase = 'Luteal';
  }

  const isLateLuteal =
    currentPhase === 'Luteal' &&
    daysUntilNextPeriod <= 5 &&
    daysUntilNextPeriod >= -3;

  // Format crisp Apple Health-style status labels
  const statusBadge = isPeriodToday
    ? `Period · Day ${currentPeriodDay ?? 1}`
    : `Cycle Day ${currentCycleDay} · ${currentPhase}`;

  let countdownLabel: string;
  if (isPeriodToday) {
    const remainingEst = Math.max(
      0,
      effectivePeriodLength - (currentPeriodDay ?? 1)
    );
    countdownLabel =
      remainingEst === 0
        ? 'Final expected period day'
        : `Est. ${remainingEst} ${remainingEst === 1 ? 'day' : 'days'} remaining`;
  } else if (daysUntilNextPeriod > 1) {
    countdownLabel = `Next period in ${daysUntilNextPeriod} days`;
  } else if (daysUntilNextPeriod === 1) {
    countdownLabel = 'Period expected tomorrow';
  } else if (daysUntilNextPeriod === 0) {
    countdownLabel = 'Period expected today';
  } else {
    const lateDays = Math.abs(daysUntilNextPeriod);
    countdownLabel = `Period expected ${lateDays} ${lateDays === 1 ? 'day' : 'days'} ago`;
  }

  let summaryPillText: string;
  if (isPeriodToday) {
    summaryPillText = `Cycle Day ${currentPeriodDay ?? 1} · Period`;
  } else if (daysUntilNextPeriod >= 0 && daysUntilNextPeriod <= 3) {
    summaryPillText =
      daysUntilNextPeriod === 0
        ? 'Period expected today'
        : daysUntilNextPeriod === 1
          ? 'Period expected tomorrow'
          : `Period expected in ${daysUntilNextPeriod} days`;
  } else {
    summaryPillText = `Cycle Day ${currentCycleDay} · ${currentPhase}`;
  }

  return {
    hasLogs: true,
    cycles,
    effectiveCycleLength,
    effectivePeriodLength,
    isAutoRefined,
    currentCycleDay,
    currentPeriodDay,
    isPeriodToday,
    currentPhase,
    isLateLuteal,
    nextPeriodStartDate,
    daysUntilNextPeriod,
    fertileStartDate,
    fertileEndDate,
    ovulationDate: currentOvulationDate,
    loggedPeriodDates,
    predictedPeriodDates,
    fertileWindowDates,
    ovulationDates,
    statusBadge,
    countdownLabel,
    summaryPillText,
    recentSymptoms,
  };
}

export interface MonthCalendarCell {
  dateKey: string | null;
  dayNumber: number | null;
}

export function getMonthCalendarCells(
  year: number,
  monthIndex: number
): MonthCalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const startWeekday = firstDay.getDay(); // 0 (Sun) - 6 (Sat)
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();

  const cells: MonthCalendarCell[] = [];
  for (let i = 0; i < startWeekday; i += 1) {
    cells.push({ dateKey: null, dayNumber: null });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, monthIndex, day, 12, 0, 0, 0);
    cells.push({
      dateKey: toLocalDateKey(date),
      dayNumber: day,
    });
  }
  return cells;
}

export function formatMonthYearLabel(year: number, monthIndex: number): string {
  const date = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatShortCycleDate(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}
