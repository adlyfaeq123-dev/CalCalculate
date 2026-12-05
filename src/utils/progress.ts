import type { DailyMeals, MealsByDate, MealType } from '../types/nutrition';
import { safeMacroValue } from './calories';
import {
  formatDateHeaderMeta,
  formatDateRangeLabel,
  formatInspectDateLabel,
  getLastNDaysKeys,
  getWeekdayInitial,
  getWeekdayShort,
  shiftDateKey,
} from './dateUtils';

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
const MAX_STREAK_LOOKBACK_DAYS = 365;

export interface DailyProgressPoint {
  dateKey: string;
  weekdayInitial: string;
  weekdayShort: string;
  listLabel: string;
  inspectLabel: string;
  isToday: boolean;
  calories: number;
  itemCount: number;
  hasLogs: boolean;
  remaining: number;
  overBy: number;
  withinGoal: boolean;
}

export interface WeeklyProgressSummary {
  rangeLabel: string;
  points: DailyProgressPoint[]; // Chronological (oldest -> Today) for the bar chart
  breakdownPoints: DailyProgressPoint[]; // Most recent first (Today -> oldest) for the list
  sevenDayAverage: number; // Average across days with logged calories > 0
  totalWeeklyCalories: number;
  daysLoggedCount: number;
  goalStreak: number;
}

function getDailyTotals(daily?: DailyMeals): {
  calories: number;
  itemCount: number;
} {
  if (!daily) {
    return { calories: 0, itemCount: 0 };
  }

  let calories = 0;
  let itemCount = 0;

  for (const mealType of MEAL_TYPES) {
    const items = daily[mealType] ?? [];
    itemCount += items.length;
    for (const item of items) {
      calories += safeMacroValue(item.calories);
    }
  }

  return { calories, itemCount };
}

/**
 * Consecutive days ending today (or yesterday if today has no logs yet)
 * where the user logged food and stayed within their daily calorie goal.
 */
export function calculateGoalStreak(
  mealsByDate: MealsByDate,
  dailyGoal: number,
  todayKey: string
): number {
  const todayTotals = getDailyTotals(mealsByDate[todayKey]);

  let cursorKey: string;
  if (todayTotals.itemCount > 0) {
    if (todayTotals.calories > dailyGoal) {
      return 0;
    }
    cursorKey = todayKey;
  } else {
    cursorKey = shiftDateKey(todayKey, -1);
  }

  let streak = 0;
  for (let i = 0; i < MAX_STREAK_LOOKBACK_DAYS; i += 1) {
    const totals = getDailyTotals(mealsByDate[cursorKey]);
    if (totals.itemCount === 0 || totals.calories > dailyGoal) {
      break;
    }
    streak += 1;
    cursorKey = shiftDateKey(cursorKey, -1);
  }

  return streak;
}

export function buildWeeklyProgressSummary(
  mealsByDate: MealsByDate,
  dailyGoal: number,
  todayKey: string
): WeeklyProgressSummary {
  const safeGoal =
    Number.isFinite(dailyGoal) && dailyGoal > 0 ? Math.round(dailyGoal) : 2000;
  const keys = getLastNDaysKeys(todayKey, 7);
  const rangeLabel = formatDateRangeLabel(keys[0], keys[keys.length - 1]);

  const points: DailyProgressPoint[] = keys.map((dateKey) => {
    const { calories, itemCount } = getDailyTotals(mealsByDate[dateKey]);
    const hasLogs = itemCount > 0;
    const remaining = safeGoal - calories;
    const overBy = remaining < 0 ? Math.abs(remaining) : 0;
    const meta = formatDateHeaderMeta(dateKey);

    return {
      dateKey,
      weekdayInitial: getWeekdayInitial(dateKey),
      weekdayShort: getWeekdayShort(dateKey),
      listLabel: meta.switcherLabel,
      inspectLabel: formatInspectDateLabel(dateKey),
      isToday: meta.isToday,
      calories,
      itemCount,
      hasLogs,
      remaining,
      overBy,
      withinGoal: hasLogs && calories <= safeGoal,
    };
  });

  const daysWithCalories = points.filter((point) => point.calories > 0);
  const totalWeeklyCalories = points.reduce(
    (sum, point) => sum + point.calories,
    0
  );
  const sevenDayAverage =
    daysWithCalories.length > 0
      ? Math.round(totalWeeklyCalories / daysWithCalories.length)
      : 0;
  const daysLoggedCount = points.filter((point) => point.hasLogs).length;
  const goalStreak = calculateGoalStreak(mealsByDate, safeGoal, todayKey);

  return {
    rangeLabel,
    points,
    breakdownPoints: [...points].reverse(),
    sevenDayAverage,
    totalWeeklyCalories,
    daysLoggedCount,
    goalStreak,
  };
}
