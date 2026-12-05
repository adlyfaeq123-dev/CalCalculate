import type {
  CalorieStatus,
  CalorieSummary,
  MacroBreakdown,
  MealSection,
} from '../types/nutrition';

const APPROACHING_THRESHOLD = 0.85;

export function safeMacroValue(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : 0;
}

export function roundMacro(value: number): number {
  return Math.round(safeMacroValue(value) * 10) / 10;
}

export function formatMacroGrams(value: number): string {
  const rounded = roundMacro(value);
  return Number.isInteger(rounded) ? `${rounded}g` : `${rounded.toFixed(1)}g`;
}

export function getMacroTargets(dailyGoal: number): MacroBreakdown {
  const safeGoal = Number.isFinite(dailyGoal) ? Math.max(dailyGoal, 1) : 2000;
  return {
    protein: Math.round((safeGoal * 0.3) / 4),
    carbs: Math.round((safeGoal * 0.4) / 4),
    fat: Math.round((safeGoal * 0.3) / 9),
  };
}

export function getMealCalories(meal: MealSection): number {
  return meal.items.reduce((sum, item) => sum + safeMacroValue(item.calories), 0);
}

export function getCalorieSummaryFromMeals(
  meals: MealSection[],
  dailyGoal: number
): CalorieSummary {
  let taken = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;

  for (const meal of meals) {
    for (const item of meal.items) {
      taken += safeMacroValue(item.calories);
      protein += safeMacroValue(item.protein);
      carbs += safeMacroValue(item.carbs);
      fat += safeMacroValue(item.fat);
    }
  }

  const goal = Number.isFinite(dailyGoal) ? Math.max(dailyGoal, 1) : 2000;
  const remaining = goal - taken;
  const overBy = remaining < 0 ? Math.abs(remaining) : 0;
  const ratio = taken / goal;
  const percentage = Math.round(ratio * 100);
  const ringProgress = Math.min(Math.max(ratio * 100, 0), 100);

  let status: CalorieStatus = 'on-track';
  if (taken > goal) {
    status = 'exceeded';
  } else if (ratio >= APPROACHING_THRESHOLD) {
    status = 'approaching';
  }

  return {
    taken,
    goal,
    remaining,
    overBy,
    percentage,
    ringProgress,
    status,
    macros: {
      taken: {
        protein: Math.round(protein),
        carbs: Math.round(carbs),
        fat: Math.round(fat),
      },
      targets: getMacroTargets(goal),
    },
  };
}

export function formatCalories(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.abs(Math.round(safe)).toLocaleString('en-US');
}
