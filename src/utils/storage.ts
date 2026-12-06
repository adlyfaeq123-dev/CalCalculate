import { getFoodById } from '../data/foodDatabase';
import type {
  ActivityLevel,
  BiologicalSex,
  CalculatorProfile,
  CycleData,
  CycleDayLog,
  CycleFlow,
  DailyMeals,
  FoodCategory,
  FoodSource,
  LoggedFoodItem,
  MealsByDate,
  MealType,
  MyFCDFood,
  RecentFoodEntry,
  UserProfile,
  WaterByDate,
  WeightByDate,
  WeightGoal,
} from '../types/nutrition';
import {
  VALID_APP_ACCENTS,
  type AppAccentColor,
} from './accentTheme';
import { roundMacro, safeMacroValue } from './calories';
import { getTodayDateKey, isValidDateKey, shiftDateKey } from './dateUtils';
import { VALID_ENERGY_UNITS, type EnergyUnit } from './energyUtils';
import { DEFAULT_USER_PROFILE, normalizeUserProfile } from './profileUtils';

const MEALS_BY_DATE_STORAGE_KEY = 'calcounter_meals_by_date_v1';
const LEGACY_DAY_LOGS_STORAGE_KEY = 'calcounter_day_logs_v1';
const DAILY_GOAL_STORAGE_KEY = 'calcounter_daily_goal_v1';
const ENERGY_UNIT_STORAGE_KEY = 'energyUnit';
const WATER_BY_DATE_STORAGE_KEY = 'waterByDate';
const WATER_GOAL_STORAGE_KEY = 'waterGoal';
const WEIGHT_BY_DATE_STORAGE_KEY = 'weightByDate';
const USER_PROFILE_STORAGE_KEY = 'userProfile';
const ACCENT_COLOR_STORAGE_KEY = 'accentColor';
const CALCULATOR_PROFILE_STORAGE_KEY = 'calcounter_calculator_profile_v1';
const CUSTOM_FOODS_STORAGE_KEY = 'customFoods';
const IMPORTED_FOODS_STORAGE_KEY = 'importedFoods';
const FAVORITE_FOOD_IDS_STORAGE_KEY = 'favoriteFoodIds';
const RECENT_FOODS_STORAGE_KEY = 'recentFoods';
const SUMMARY_VIEW_MODE_STORAGE_KEY = 'summaryViewMode';
const CYCLE_DATA_STORAGE_KEY = 'cycleData';

export type SummaryViewMode = 'widget' | 'classic';

export const DEFAULT_CYCLE_LENGTH = 28;
export const MIN_CYCLE_LENGTH = 21;
export const MAX_CYCLE_LENGTH = 45;

export const DEFAULT_PERIOD_LENGTH = 5;
export const MIN_PERIOD_LENGTH = 2;
export const MAX_PERIOD_LENGTH = 10;

export const DEFAULT_CYCLE_DATA: CycleData = {
  enabled: true,
  averageCycleLength: DEFAULT_CYCLE_LENGTH,
  averagePeriodLength: DEFAULT_PERIOD_LENGTH,
  logsByDate: {},
};

const VALID_CYCLE_FLOWS: CycleFlow[] = ['spotting', 'light', 'medium', 'heavy'];

export const MAX_RECENT_FOODS = 10;

const VALID_FOOD_CATEGORIES: FoodCategory[] = [
  'Rice & Noodles',
  'Protein',
  'Bread & Kuih',
  'Beverages',
  'Fruits & Sides',
  'Custom',
  'Imported',
];

const VALID_FOOD_SOURCES: FoodSource[] = [
  'MyFCD',
  'SG HPB',
  'USDA',
  'Custom',
  'Imported',
  'AI Estimate',
];

export const DEFAULT_DAILY_GOAL = 2000;
export const MIN_DAILY_GOAL = 800;
export const MAX_DAILY_GOAL = 6000;

export const DEFAULT_WATER_GOAL = 2000;
export const MIN_WATER_GOAL = 500;
export const MAX_WATER_GOAL = 6000;
export const MAX_DAILY_WATER = 10000;

export const MIN_WEIGHT_KG = 20;
export const MAX_WEIGHT_KG = 350;

const VALID_SEXES: BiologicalSex[] = ['male', 'female'];
const VALID_ACTIVITIES: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'very',
  'extra',
];
const VALID_WEIGHT_GOALS: WeightGoal[] = ['lose', 'maintain', 'gain'];
const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

function normalizeItems(items: unknown): LoggedFoodItem[] {
  if (!Array.isArray(items)) return [];

  return items
    .filter(
      (item): item is LoggedFoodItem =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as LoggedFoodItem).id === 'string' &&
        typeof (item as LoggedFoodItem).name === 'string' &&
        typeof (item as LoggedFoodItem).calories === 'number' &&
        Number.isFinite((item as LoggedFoodItem).calories) &&
        (item as LoggedFoodItem).calories >= 0
    )
    .map((item) => {
      const servings =
        typeof item.servings === 'number' &&
        Number.isFinite(item.servings) &&
        item.servings >= 0.5
          ? Math.round(item.servings * 2) / 2
          : 1;
      const builtInFallback =
        typeof item.foodId === 'string'
          ? getFoodById(item.foodId)
          : undefined;

      const hasProtein =
        typeof item.protein === 'number' && Number.isFinite(item.protein);
      const hasCarbs =
        typeof item.carbs === 'number' && Number.isFinite(item.carbs);
      const hasFat =
        typeof item.fat === 'number' && Number.isFinite(item.fat);

      return {
        ...item,
        calories: Math.max(0, Math.round(item.calories)),
        servingSize:
          typeof item.servingSize === 'string' && item.servingSize.trim()
            ? item.servingSize
            : '1 serving',
        servings,
        protein: hasProtein
          ? roundMacro(item.protein)
          : builtInFallback
            ? roundMacro(builtInFallback.protein * servings)
            : 0,
        carbs: hasCarbs
          ? roundMacro(item.carbs)
          : builtInFallback
            ? roundMacro(builtInFallback.carbs * servings)
            : 0,
        fat: hasFat
          ? roundMacro(item.fat)
          : builtInFallback
            ? roundMacro(builtInFallback.fat * servings)
            : 0,
      };
    });
}

function normalizeDailyMeals(raw: unknown): DailyMeals {
  const source =
    typeof raw === 'object' && raw !== null
      ? (raw as Partial<Record<MealType, unknown>>)
      : {};

  return {
    breakfast: normalizeItems(source.breakfast),
    lunch: normalizeItems(source.lunch),
    dinner: normalizeItems(source.dinner),
    snacks: normalizeItems(source.snacks),
  };
}

interface LegacyDayLog {
  id?: string;
  dayOffset?: number;
  meals?: { type?: MealType; items?: unknown }[];
}

/**
 * Automatically migrates legacy single-day or offset-array meal data
 * from `calcounter_day_logs_v1` into the new YYYY-MM-DD `MealsByDate` map
 * so no previously logged meals are lost.
 */
function migrateLegacyMealData(todayKey: string): MealsByDate | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_DAY_LOGS_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as unknown;
    const migrated: MealsByDate = {};

    if (Array.isArray(parsed)) {
      for (const entry of parsed as LegacyDayLog[]) {
        if (!entry || !Array.isArray(entry.meals)) continue;

        const offset =
          typeof entry.dayOffset === 'number'
            ? entry.dayOffset
            : entry.id === 'today'
              ? 0
              : null;

        if (offset === null || offset > 0) continue;

        const dateKey = shiftDateKey(todayKey, offset);
        const daily: DailyMeals = {
          breakfast: [],
          lunch: [],
          dinner: [],
          snacks: [],
        };

        for (const meal of entry.meals) {
          if (meal.type && MEAL_TYPES.includes(meal.type)) {
            daily[meal.type] = normalizeItems(meal.items);
          }
        }

        migrated[dateKey] = daily;
      }
    } else if (typeof parsed === 'object' && parsed !== null) {
      // Single-day object fallback -> migrate directly under today's date key
      migrated[todayKey] = normalizeDailyMeals(parsed);
    }

    if (Object.keys(migrated).length === 0) {
      return null;
    }

    saveMealsByDate(migrated);
    return migrated;
  } catch {
    return null;
  }
}

export function loadStoredMealsByDate(fallback: MealsByDate): MealsByDate {
  if (typeof window === 'undefined') {
    return fallback;
  }

  const todayKey = getTodayDateKey();

  try {
    const raw = window.localStorage.getItem(MEALS_BY_DATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        const result: MealsByDate = {};
        for (const [key, value] of Object.entries(
          parsed as Record<string, unknown>
        )) {
          if (isValidDateKey(key)) {
            result[key] = normalizeDailyMeals(value);
          }
        }
        return result;
      }
    }
  } catch {
    // Fall through to legacy migration or seed fallback
  }

  const migrated = migrateLegacyMealData(todayKey);
  if (migrated) {
    return migrated;
  }

  return fallback;
}

export function saveMealsByDate(mealsByDate: MealsByDate): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      MEALS_BY_DATE_STORAGE_KEY,
      JSON.stringify(mealsByDate)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredDailyGoal(fallback = DEFAULT_DAILY_GOAL): number {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(DAILY_GOAL_STORAGE_KEY);
    if (!raw) return fallback;

    const parsed = Number.parseInt(raw, 10);
    if (
      !Number.isFinite(parsed) ||
      parsed < MIN_DAILY_GOAL ||
      parsed > MAX_DAILY_GOAL
    ) {
      return fallback;
    }

    return parsed;
  } catch {
    return fallback;
  }
}

export function saveDailyGoal(goal: number): void {
  if (typeof window === 'undefined' || !Number.isFinite(goal)) {
    return;
  }

  try {
    const clamped = Math.min(
      MAX_DAILY_GOAL,
      Math.max(MIN_DAILY_GOAL, Math.round(goal))
    );
    window.localStorage.setItem(DAILY_GOAL_STORAGE_KEY, String(clamped));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredEnergyUnit(fallback: EnergyUnit = 'kcal'): EnergyUnit {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(ENERGY_UNIT_STORAGE_KEY);
    if (raw && VALID_ENERGY_UNITS.includes(raw as EnergyUnit)) {
      return raw as EnergyUnit;
    }
  } catch {
    // Ignore storage errors
  }

  return fallback;
}

export function saveEnergyUnit(unit: EnergyUnit): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(ENERGY_UNIT_STORAGE_KEY, unit);
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredWaterByDate(): WaterByDate {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(WATER_BY_DATE_STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }

    const result: WaterByDate = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      const ml = Number(val);
      if (isValidDateKey(key) && Number.isFinite(ml) && ml >= 0) {
        result[key] = Math.min(MAX_DAILY_WATER, Math.round(ml));
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveWaterByDate(waterByDate: WaterByDate): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      WATER_BY_DATE_STORAGE_KEY,
      JSON.stringify(waterByDate)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function roundWeightKg(value: number): number {
  return Math.round(value * 10) / 10;
}

export function loadStoredWeightByDate(): WeightByDate {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const raw = window.localStorage.getItem(WEIGHT_BY_DATE_STORAGE_KEY);
    if (!raw) return {};

    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }

    const result: WeightByDate = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      const kg = Number(val);
      if (
        isValidDateKey(key) &&
        Number.isFinite(kg) &&
        kg >= MIN_WEIGHT_KG &&
        kg <= MAX_WEIGHT_KG
      ) {
        result[key] = roundWeightKg(kg);
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function saveWeightByDate(weightByDate: WeightByDate): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      WEIGHT_BY_DATE_STORAGE_KEY,
      JSON.stringify(weightByDate)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredWaterGoal(fallback = DEFAULT_WATER_GOAL): number {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(WATER_GOAL_STORAGE_KEY);
    if (!raw) return fallback;

    const parsed = Number.parseInt(raw, 10);
    if (
      !Number.isFinite(parsed) ||
      parsed < MIN_WATER_GOAL ||
      parsed > MAX_WATER_GOAL
    ) {
      return fallback;
    }

    return parsed;
  } catch {
    return fallback;
  }
}

export function saveWaterGoal(goal: number): void {
  if (typeof window === 'undefined' || !Number.isFinite(goal)) {
    return;
  }

  try {
    const clamped = Math.min(
      MAX_WATER_GOAL,
      Math.max(MIN_WATER_GOAL, Math.round(goal))
    );
    window.localStorage.setItem(WATER_GOAL_STORAGE_KEY, String(clamped));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredUserProfile(
  fallback: UserProfile = DEFAULT_USER_PROFILE
): UserProfile {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(USER_PROFILE_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as unknown;
    return normalizeUserProfile(parsed);
  } catch {
    return fallback;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      USER_PROFILE_STORAGE_KEY,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredAccentColor(
  fallback: AppAccentColor = 'blue'
): AppAccentColor {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(ACCENT_COLOR_STORAGE_KEY);
    if (raw && VALID_APP_ACCENTS.includes(raw as AppAccentColor)) {
      return raw as AppAccentColor;
    }
  } catch {
    // Ignore storage errors
  }

  return fallback;
}

export function saveAccentColor(accent: AppAccentColor): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(ACCENT_COLOR_STORAGE_KEY, accent);
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredCalculatorProfile(
  fallback: CalculatorProfile
): CalculatorProfile {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(CALCULATOR_PROFILE_STORAGE_KEY);
    if (!raw) return fallback;

    const parsed = JSON.parse(raw) as Partial<CalculatorProfile> | null;
    if (!parsed || typeof parsed !== 'object') {
      return fallback;
    }

    return {
      sex: VALID_SEXES.includes(parsed.sex as BiologicalSex)
        ? (parsed.sex as BiologicalSex)
        : fallback.sex,
      age: typeof parsed.age === 'string' ? parsed.age : fallback.age,
      weight:
        typeof parsed.weight === 'string' ? parsed.weight : fallback.weight,
      height:
        typeof parsed.height === 'string' ? parsed.height : fallback.height,
      activityLevel: VALID_ACTIVITIES.includes(
        parsed.activityLevel as ActivityLevel
      )
        ? (parsed.activityLevel as ActivityLevel)
        : fallback.activityLevel,
      weightGoal: VALID_WEIGHT_GOALS.includes(parsed.weightGoal as WeightGoal)
        ? (parsed.weightGoal as WeightGoal)
        : fallback.weightGoal,
    };
  } catch {
    return fallback;
  }
}

export function saveCalculatorProfile(profile: CalculatorProfile): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      CALCULATOR_PROFILE_STORAGE_KEY,
      JSON.stringify(profile)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredCustomFoods(): MyFCDFood[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(CUSTOM_FOODS_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (item): item is MyFCDFood =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as MyFCDFood).id === 'string' &&
          typeof (item as MyFCDFood).name === 'string' &&
          (item as MyFCDFood).name.trim().length > 0 &&
          typeof (item as MyFCDFood).calories === 'number' &&
          Number.isFinite((item as MyFCDFood).calories) &&
          (item as MyFCDFood).calories > 0
      )
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        servingSize:
          typeof item.servingSize === 'string' && item.servingSize.trim()
            ? item.servingSize.trim()
            : '1 serving',
        calories: Math.round(item.calories),
        protein: roundMacro(safeMacroValue(item.protein)),
        carbs: roundMacro(safeMacroValue(item.carbs)),
        fat: roundMacro(safeMacroValue(item.fat)),
        category: VALID_FOOD_CATEGORIES.includes(item.category)
          ? item.category
          : 'Custom',
        source: 'Custom' as const,
        isCustom: true,
      }));
  } catch {
    return [];
  }
}

export function saveCustomFoods(foods: MyFCDFood[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      CUSTOM_FOODS_STORAGE_KEY,
      JSON.stringify(foods)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredImportedFoods(): MyFCDFood[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(IMPORTED_FOODS_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter(
        (item): item is MyFCDFood =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as MyFCDFood).id === 'string' &&
          typeof (item as MyFCDFood).name === 'string' &&
          (item as MyFCDFood).name.trim().length > 0 &&
          typeof (item as MyFCDFood).calories === 'number' &&
          Number.isFinite((item as MyFCDFood).calories) &&
          (item as MyFCDFood).calories >= 0
      )
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        servingSize:
          typeof item.servingSize === 'string' && item.servingSize.trim()
            ? item.servingSize.trim()
            : '100g',
        calories: Math.round(item.calories),
        protein: roundMacro(safeMacroValue(item.protein)),
        carbs: roundMacro(safeMacroValue(item.carbs)),
        fat: roundMacro(safeMacroValue(item.fat)),
        category: VALID_FOOD_CATEGORIES.includes(item.category)
          ? item.category
          : 'Imported',
        source: VALID_FOOD_SOURCES.includes(item.source)
          ? item.source
          : 'Imported',
        isImported: true,
      }));
  } catch {
    return [];
  }
}

export function saveImportedFoods(foods: MyFCDFood[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      IMPORTED_FOODS_STORAGE_KEY,
      JSON.stringify(foods)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredFavoriteFoodIds(): string[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(FAVORITE_FOOD_IDS_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const unique = new Set<string>();
    for (const id of parsed) {
      if (typeof id === 'string' && id.trim().length > 0) {
        unique.add(id);
      }
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

export function saveFavoriteFoodIds(ids: string[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      FAVORITE_FOOD_IDS_STORAGE_KEY,
      JSON.stringify(ids)
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function loadStoredRecentFoods(): RecentFoodEntry[] {
  if (typeof window === 'undefined') {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(RECENT_FOODS_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    const seen = new Set<string>();
    const results: RecentFoodEntry[] = [];

    for (const entry of parsed as Partial<RecentFoodEntry>[]) {
      if (!entry || typeof entry !== 'object') continue;
      const foodId =
        typeof entry.foodId === 'string'
          ? entry.foodId
          : typeof entry.food?.id === 'string'
            ? entry.food.id
            : null;
      if (!foodId || seen.has(foodId)) continue;

      const builtIn = getFoodById(foodId);
      const rawFood = entry.food ?? builtIn;
      if (
        !rawFood ||
        typeof rawFood.name !== 'string' ||
        !rawFood.name.trim() ||
        typeof rawFood.calories !== 'number' ||
        !Number.isFinite(rawFood.calories) ||
        rawFood.calories < 0
      ) {
        continue;
      }

      const normalizedFood: MyFCDFood = {
        id: foodId,
        name: rawFood.name.trim(),
        servingSize:
          typeof rawFood.servingSize === 'string' && rawFood.servingSize.trim()
            ? rawFood.servingSize.trim()
            : '1 serving',
        calories: Math.round(rawFood.calories),
        protein: roundMacro(safeMacroValue(rawFood.protein)),
        carbs: roundMacro(safeMacroValue(rawFood.carbs)),
        fat: roundMacro(safeMacroValue(rawFood.fat)),
        category: VALID_FOOD_CATEGORIES.includes(rawFood.category)
          ? rawFood.category
          : 'Custom',
        source: VALID_FOOD_SOURCES.includes(rawFood.source)
          ? rawFood.source
          : builtIn?.source ?? 'Custom',
        isCustom: Boolean(rawFood.isCustom),
        isImported: Boolean(rawFood.isImported),
      };

      const lastServings =
        typeof entry.lastServings === 'number' &&
        Number.isFinite(entry.lastServings) &&
        entry.lastServings >= 0.5
          ? Math.round(entry.lastServings * 2) / 2
          : 1;

      seen.add(foodId);
      results.push({
        foodId,
        food: normalizedFood,
        lastServings,
        loggedAt:
          typeof entry.loggedAt === 'number' && Number.isFinite(entry.loggedAt)
            ? entry.loggedAt
            : Date.now(),
      });

      if (results.length >= MAX_RECENT_FOODS) break;
    }

    return results;
  } catch {
    return [];
  }
}

export function saveRecentFoods(entries: RecentFoodEntry[]): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(
      RECENT_FOODS_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_RECENT_FOODS))
    );
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function recordRecentFood(
  prev: RecentFoodEntry[],
  food: MyFCDFood,
  servings: number
): RecentFoodEntry[] {
  const normalizedServings = Math.max(0.5, Math.round(servings * 2) / 2);
  const filtered = prev.filter((item) => item.foodId !== food.id);

  return [
    {
      foodId: food.id,
      food,
      lastServings: normalizedServings,
      loggedAt: Date.now(),
    },
    ...filtered,
  ].slice(0, MAX_RECENT_FOODS);
}

export function loadStoredSummaryViewMode(
  fallback: SummaryViewMode = 'widget'
): SummaryViewMode {
  if (typeof window === 'undefined') {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(SUMMARY_VIEW_MODE_STORAGE_KEY);
    if (raw === 'widget' || raw === 'classic') {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }

  return fallback;
}

export function saveSummaryViewMode(mode: SummaryViewMode): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(SUMMARY_VIEW_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}

export function normalizeCycleData(raw: unknown): CycleData {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ...DEFAULT_CYCLE_DATA, logsByDate: {} };
  }

  const source = raw as Partial<CycleData>;
  const enabled =
    typeof source.enabled === 'boolean' ? source.enabled : true;

  const rawCycleLen = Number(source.averageCycleLength);
  const averageCycleLength = Number.isFinite(rawCycleLen)
    ? Math.min(
        MAX_CYCLE_LENGTH,
        Math.max(MIN_CYCLE_LENGTH, Math.round(rawCycleLen))
      )
    : DEFAULT_CYCLE_LENGTH;

  const rawPeriodLen = Number(source.averagePeriodLength);
  const averagePeriodLength = Number.isFinite(rawPeriodLen)
    ? Math.min(
        MAX_PERIOD_LENGTH,
        Math.max(MIN_PERIOD_LENGTH, Math.round(rawPeriodLen))
      )
    : DEFAULT_PERIOD_LENGTH;

  const logsByDate: Record<string, CycleDayLog> = {};
  if (
    typeof source.logsByDate === 'object' &&
    source.logsByDate !== null &&
    !Array.isArray(source.logsByDate)
  ) {
    for (const [dateKey, entry] of Object.entries(source.logsByDate)) {
      if (!isValidDateKey(dateKey)) continue;
      if (typeof entry !== 'object' || entry === null) continue;
      const rawLog = entry as Partial<CycleDayLog>;
      const isPeriod = Boolean(rawLog.isPeriod);
      const flow =
        isPeriod &&
        typeof rawLog.flow === 'string' &&
        VALID_CYCLE_FLOWS.includes(rawLog.flow as CycleFlow)
          ? (rawLog.flow as CycleFlow)
          : undefined;
      const symptoms = Array.isArray(rawLog.symptoms)
        ? rawLog.symptoms
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 32))
            .slice(0, 12)
        : undefined;
      const mood =
        typeof rawLog.mood === 'string' && rawLog.mood.trim()
          ? rawLog.mood.trim().slice(0, 32)
          : undefined;
      const note =
        typeof rawLog.note === 'string' && rawLog.note.trim()
          ? rawLog.note.trim().slice(0, 200)
          : undefined;

      // Only keep meaningful entries
      if (
        isPeriod ||
        (symptoms && symptoms.length > 0) ||
        mood ||
        note
      ) {
        logsByDate[dateKey] = {
          isPeriod,
          ...(flow ? { flow } : {}),
          ...(symptoms && symptoms.length > 0 ? { symptoms } : {}),
          ...(mood ? { mood } : {}),
          ...(note ? { note } : {}),
        };
      }
    }
  }

  return {
    enabled,
    averageCycleLength,
    averagePeriodLength,
    logsByDate,
  };
}

export function loadStoredCycleData(): CycleData {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_CYCLE_DATA, logsByDate: {} };
  }

  try {
    const raw = window.localStorage.getItem(CYCLE_DATA_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_CYCLE_DATA, logsByDate: {} };
    }
    return normalizeCycleData(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CYCLE_DATA, logsByDate: {} };
  }
}

export function saveCycleData(data: CycleData): void {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(CYCLE_DATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors gracefully
  }
}
