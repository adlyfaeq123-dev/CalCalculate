import { getFoodById } from '../data/foodDatabase';
import type {
  ActivityLevel,
  BiologicalSex,
  CalculatorProfile,
  CycleData,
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
} from '../utils/accentTheme';
import { DEFAULT_CALCULATOR_PROFILE } from '../utils/bmr';
import { roundMacro, safeMacroValue } from '../utils/calories';
import { isValidDateKey } from '../utils/dateUtils';
import { VALID_ENERGY_UNITS, type EnergyUnit } from '../utils/energyUtils';
import { isPersonalizedName, normalizeUserProfile } from '../utils/profileUtils';
import {
  MAX_DAILY_GOAL,
  MAX_DAILY_WATER,
  MAX_RECENT_FOODS,
  MAX_WATER_GOAL,
  MAX_WEIGHT_KG,
  MIN_DAILY_GOAL,
  MIN_WATER_GOAL,
  MIN_WEIGHT_KG,
  normalizeCycleData,
  roundWeightKg,
} from '../utils/storage';

const SYNC_CONFIG_STORAGE_KEY = 'calcounter_cloud_sync_v1';

export type CloudSyncStatus =
  | 'not-connected'
  | 'synced'
  | 'syncing'
  | 'pending'
  | 'error';

export interface CloudSyncConfig {
  scriptUrl: string;
  secretKey: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

export interface CloudSyncPayload {
  mealsByDate: MealsByDate;
  waterByDate: WaterByDate;
  weightByDate: WeightByDate;
  customFoods: MyFCDFood[];
  dailyGoal: number;
  waterGoal: number;
  energyUnit: EnergyUnit;
  accentColor: AppAccentColor;
  soundEnabled: boolean;
  cycleData: CycleData;
  userProfile: UserProfile;
  calculatorProfile: CalculatorProfile;
  favoriteFoodIds: string[];
  recentFoods: RecentFoodEntry[];
}

export interface PulledCloudState {
  mealsByDate: MealsByDate;
  waterByDate: WaterByDate;
  weightByDate: WeightByDate;
  customFoods: MyFCDFood[];
  dailyGoal: number | null;
  waterGoal: number | null;
  energyUnit: EnergyUnit | null;
  accentColor: AppAccentColor | null;
  soundEnabled: boolean | null;
  cycleData: CycleData | null;
  userProfile: UserProfile | null;
  calculatorProfile: CalculatorProfile | null;
  favoriteFoodIds: string[];
  recentFoods: RecentFoodEntry[];
  lastSyncedAt: string | null;
}

export const DEFAULT_SYNC_CONFIG: CloudSyncConfig = {
  scriptUrl: '',
  secretKey: '',
  autoSync: true,
  lastSyncedAt: null,
};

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

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];
const VALID_SEXES: BiologicalSex[] = ['male', 'female'];
const VALID_ACTIVITIES: ActivityLevel[] = [
  'sedentary',
  'light',
  'moderate',
  'very',
  'extra',
];
const VALID_WEIGHT_GOALS: WeightGoal[] = ['lose', 'maintain', 'gain'];
const SYNC_FETCH_TIMEOUT_MS = 15000;

function normalizePulledCalculatorProfile(
  raw: unknown
): CalculatorProfile | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return null;
  }
  const source = raw as Partial<CalculatorProfile>;
  return {
    sex: VALID_SEXES.includes(source.sex as BiologicalSex)
      ? (source.sex as BiologicalSex)
      : DEFAULT_CALCULATOR_PROFILE.sex,
    age:
      typeof source.age === 'string'
        ? source.age.slice(0, 3)
        : typeof source.age === 'number' && Number.isFinite(source.age)
          ? String(Math.round(source.age))
          : DEFAULT_CALCULATOR_PROFILE.age,
    weight:
      typeof source.weight === 'string'
        ? source.weight.slice(0, 5)
        : typeof source.weight === 'number' && Number.isFinite(source.weight)
          ? String(source.weight)
          : DEFAULT_CALCULATOR_PROFILE.weight,
    height:
      typeof source.height === 'string'
        ? source.height.slice(0, 5)
        : typeof source.height === 'number' && Number.isFinite(source.height)
          ? String(source.height)
          : DEFAULT_CALCULATOR_PROFILE.height,
    activityLevel: VALID_ACTIVITIES.includes(
      source.activityLevel as ActivityLevel
    )
      ? (source.activityLevel as ActivityLevel)
      : DEFAULT_CALCULATOR_PROFILE.activityLevel,
    weightGoal: VALID_WEIGHT_GOALS.includes(source.weightGoal as WeightGoal)
      ? (source.weightGoal as WeightGoal)
      : DEFAULT_CALCULATOR_PROFILE.weightGoal,
  };
}

/**
 * Returns true if the remote Google Sheet already contains user data
 * so a fresh device can prompt before overwriting it.
 */
export function hasCloudData(pulled: PulledCloudState): boolean {
  if (pulled.lastSyncedAt) return true;
  if (pulled.customFoods.length > 0) return true;
  if (Object.keys(pulled.waterByDate).length > 0) return true;
  if (Object.keys(pulled.weightByDate).length > 0) return true;
  if (
    pulled.cycleData &&
    Object.keys(pulled.cycleData.logsByDate).length > 0
  ) {
    return true;
  }
  if (pulled.userProfile && isPersonalizedName(pulled.userProfile.displayName)) {
    return true;
  }
  for (const day of Object.values(pulled.mealsByDate)) {
    if (
      day.breakfast.length > 0 ||
      day.lunch.length > 0 ||
      day.dinner.length > 0 ||
      day.snacks.length > 0
    ) {
      return true;
    }
  }
  return false;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    SYNC_FETCH_TIMEOUT_MS
  );
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function isValidAppsScriptUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function loadSyncConfig(): CloudSyncConfig {
  if (typeof window === 'undefined') return DEFAULT_SYNC_CONFIG;
  try {
    const raw = window.localStorage.getItem(SYNC_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_SYNC_CONFIG;

    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig> | null;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SYNC_CONFIG;

    return {
      scriptUrl:
        typeof parsed.scriptUrl === 'string' ? parsed.scriptUrl.trim() : '',
      secretKey: typeof parsed.secretKey === 'string' ? parsed.secretKey : '',
      autoSync: typeof parsed.autoSync === 'boolean' ? parsed.autoSync : true,
      lastSyncedAt:
        typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return DEFAULT_SYNC_CONFIG;
  }
}

export function saveSyncConfig(config: CloudSyncConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      SYNC_CONFIG_STORAGE_KEY,
      JSON.stringify(config)
    );
  } catch {
    // Ignore storage errors
  }
}

export function formatRelativeSyncTime(isoString: string | null): string {
  if (!isoString) return 'Never';
  const time = Date.parse(isoString);
  if (!Number.isFinite(time)) return 'Recently';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSeconds < 45) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(time));
}

function normalizePulledMeals(raw: unknown): MealsByDate {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {};
  }

  const result: MealsByDate = {};
  for (const [dateKey, dayVal] of Object.entries(
    raw as Record<string, unknown>
  )) {
    if (!isValidDateKey(dateKey) || typeof dayVal !== 'object' || !dayVal) {
      continue;
    }

    const daily: DailyMeals = {
      breakfast: [],
      lunch: [],
      dinner: [],
      snacks: [],
    };

    const sourceDay = dayVal as Partial<Record<MealType, unknown>>;
    for (const mealType of MEAL_TYPES) {
      const items = sourceDay[mealType];
      if (!Array.isArray(items)) continue;

      daily[mealType] = items
        .filter(
          (item): item is LoggedFoodItem =>
            typeof item === 'object' &&
            item !== null &&
            typeof (item as LoggedFoodItem).name === 'string' &&
            (item as LoggedFoodItem).name.trim().length > 0
        )
        .map((item, idx) => {
          const servings =
            typeof item.servings === 'number' &&
            Number.isFinite(item.servings) &&
            item.servings >= 0.5
              ? Math.round(item.servings * 2) / 2
              : 1;
          const builtIn =
            typeof item.foodId === 'string'
              ? getFoodById(item.foodId)
              : undefined;

          return {
            id:
              typeof item.id === 'string' && item.id
                ? item.id
                : `cloud-${dateKey}-${mealType}-${idx}`,
            foodId: typeof item.foodId === 'string' ? item.foodId : '',
            name: item.name.trim(),
            servingSize:
              typeof item.servingSize === 'string' && item.servingSize.trim()
                ? item.servingSize.trim()
                : '1 serving',
            servings,
            calories: Math.max(
              0,
              Math.round(
                Number.isFinite(Number(item.calories))
                  ? Number(item.calories)
                  : 0
              )
            ),
            protein: roundMacro(safeMacroValue(item.protein)),
            carbs: roundMacro(safeMacroValue(item.carbs)),
            fat: roundMacro(safeMacroValue(item.fat)),
            category: builtIn?.category ??
              (VALID_FOOD_CATEGORIES.includes(item.category)
                ? item.category
                : 'Custom'),
            source:
              item.source && VALID_FOOD_SOURCES.includes(item.source)
                ? item.source
                : builtIn?.source,
          };
        });
    }

    result[dateKey] = daily;
  }

  return result;
}

function normalizePulledWater(raw: unknown): WaterByDate {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {};
  }

  const result: WaterByDate = {};
  for (const [dateKey, val] of Object.entries(raw as Record<string, unknown>)) {
    const ml = Number(val);
    if (isValidDateKey(dateKey) && Number.isFinite(ml) && ml >= 0) {
      result[dateKey] = Math.min(MAX_DAILY_WATER, Math.round(ml));
    }
  }
  return result;
}

function normalizePulledWeight(raw: unknown): WeightByDate {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return {};
  }

  const result: WeightByDate = {};
  for (const [dateKey, val] of Object.entries(raw as Record<string, unknown>)) {
    const kg = Number(val);
    if (
      isValidDateKey(dateKey) &&
      Number.isFinite(kg) &&
      kg >= MIN_WEIGHT_KG &&
      kg <= MAX_WEIGHT_KG
    ) {
      result[dateKey] = roundWeightKg(kg);
    }
  }
  return result;
}

function normalizePulledCustomFoods(raw: unknown): MyFCDFood[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is MyFCDFood =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as MyFCDFood).id === 'string' &&
        typeof (item as MyFCDFood).name === 'string' &&
        (item as MyFCDFood).name.trim().length > 0
    )
    .map((item) => ({
      id: item.id,
      name: item.name.trim(),
      servingSize:
        typeof item.servingSize === 'string' && item.servingSize.trim()
          ? item.servingSize.trim()
          : '1 serving',
      calories: Math.max(
        0,
        Math.round(
          Number.isFinite(Number(item.calories)) ? Number(item.calories) : 0
        )
      ),
      protein: roundMacro(safeMacroValue(item.protein)),
      carbs: roundMacro(safeMacroValue(item.carbs)),
      fat: roundMacro(safeMacroValue(item.fat)),
      category: VALID_FOOD_CATEGORIES.includes(item.category)
        ? item.category
        : 'Custom',
      source: 'Custom',
      isCustom: true,
    }));
}

function normalizePulledRecents(raw: unknown): RecentFoodEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is RecentFoodEntry =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as RecentFoodEntry).foodId === 'string' &&
        typeof (entry as RecentFoodEntry).food === 'object' &&
        (entry as RecentFoodEntry).food !== null &&
        typeof (entry as RecentFoodEntry).food.name === 'string' &&
        (entry as RecentFoodEntry).food.name.trim().length > 0
    )
    .slice(0, MAX_RECENT_FOODS)
    .map((entry) => ({
      foodId: entry.foodId,
      food: {
        ...entry.food,
        name: entry.food.name.trim(),
        servingSize:
          typeof entry.food.servingSize === 'string' &&
          entry.food.servingSize.trim()
            ? entry.food.servingSize.trim()
            : '1 serving',
        calories: Math.max(
          0,
          Math.round(
            Number.isFinite(Number(entry.food.calories))
              ? Number(entry.food.calories)
              : 0
          )
        ),
        protein: roundMacro(safeMacroValue(entry.food.protein)),
        carbs: roundMacro(safeMacroValue(entry.food.carbs)),
        fat: roundMacro(safeMacroValue(entry.food.fat)),
        category: VALID_FOOD_CATEGORIES.includes(entry.food.category)
          ? entry.food.category
          : 'Custom',
        source: VALID_FOOD_SOURCES.includes(entry.food.source)
          ? entry.food.source
          : 'Custom',
      },
      lastServings:
        typeof entry.lastServings === 'number' &&
        Number.isFinite(entry.lastServings) &&
        entry.lastServings >= 0.5
          ? Math.round(entry.lastServings * 2) / 2
          : 1,
      loggedAt:
        typeof entry.loggedAt === 'number' && Number.isFinite(entry.loggedAt)
          ? entry.loggedAt
          : Date.now(),
    }));
}

export class SyncNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SyncNetworkError';
  }
}

/**
 * Pushes full local state to the user's Google Apps Script Web App.
 * Uses `text/plain;charset=utf-8` so browsers never fail on CORS preflight.
 */
export async function pushToCloud(
  config: CloudSyncConfig,
  payload: CloudSyncPayload
): Promise<{ syncedAt: string }> {
  const url = config.scriptUrl.trim();
  if (!isValidAppsScriptUrl(url)) {
    throw new Error('Enter a valid HTTPS Google Apps Script Web App URL.');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new SyncNetworkError('You appear to be offline.');
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'syncAll',
        secretKey: config.secretKey,
        payload,
      }),
      redirect: 'follow',
    });
  } catch {
    throw new SyncNetworkError(
      'Unable to reach Google Sheets. Will retry when online.'
    );
  }

  if (!response.ok) {
    throw new Error(`Sync failed (HTTP ${response.status}).`);
  }

  let json: { ok?: boolean; syncedAt?: string; error?: string };
  try {
    json = (await response.json()) as {
      ok?: boolean;
      syncedAt?: string;
      error?: string;
    };
  } catch {
    throw new Error(
      'Unexpected response from Apps Script. Confirm Web App access is set to "Anyone".'
    );
  }

  if (!json.ok) {
    throw new Error(json.error || 'Google Sheets sync rejected the request.');
  }

  return {
    syncedAt: json.syncedAt || new Date().toISOString(),
  };
}

/**
 * Fetches latest state from Google Sheets (Meals, CustomFoods, Settings tabs).
 */
export async function pullFromCloud(
  config: CloudSyncConfig
): Promise<PulledCloudState> {
  const baseUrl = config.scriptUrl.trim();
  if (!isValidAppsScriptUrl(baseUrl)) {
    throw new Error('Enter a valid HTTPS Google Apps Script Web App URL.');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new SyncNetworkError('You appear to be offline.');
  }

  const targetUrl = new URL(baseUrl);
  if (config.secretKey) {
    targetUrl.searchParams.set('secretKey', config.secretKey);
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(targetUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
    });
  } catch {
    throw new SyncNetworkError('Unable to reach Google Sheets while offline.');
  }

  if (!response.ok) {
    throw new Error(`Pull failed (HTTP ${response.status}).`);
  }

  let json: {
    ok?: boolean;
    error?: string;
    data?: Record<string, unknown>;
  };
  try {
    json = (await response.json()) as {
      ok?: boolean;
      error?: string;
      data?: Record<string, unknown>;
    };
  } catch {
    throw new Error(
      'Unexpected response from Apps Script. Check your deployment URL and access settings.'
    );
  }

  if (!json.ok || !json.data) {
    throw new Error(json.error || 'Could not load data from Google Sheets.');
  }

  const data = json.data;
  const rawGoal = Number(data.dailyGoal);
  const dailyGoal =
    Number.isFinite(rawGoal) &&
    rawGoal >= MIN_DAILY_GOAL &&
    rawGoal <= MAX_DAILY_GOAL
      ? Math.round(rawGoal)
      : null;

  const favoriteFoodIds = Array.isArray(data.favoriteFoodIds)
    ? data.favoriteFoodIds.filter((id): id is string => typeof id === 'string')
    : [];

  const rawWaterGoal = Number(data.waterGoal);
  const waterGoal =
    Number.isFinite(rawWaterGoal) &&
    rawWaterGoal >= MIN_WATER_GOAL &&
    rawWaterGoal <= MAX_WATER_GOAL
      ? Math.round(rawWaterGoal)
      : null;

  const energyUnit =
    typeof data.energyUnit === 'string' &&
    VALID_ENERGY_UNITS.includes(data.energyUnit as EnergyUnit)
      ? (data.energyUnit as EnergyUnit)
      : null;

  const accentColor =
    typeof data.accentColor === 'string' &&
    VALID_APP_ACCENTS.includes(data.accentColor as AppAccentColor)
      ? (data.accentColor as AppAccentColor)
      : null;

  const soundEnabled =
    typeof data.soundEnabled === 'boolean'
      ? data.soundEnabled
      : data.soundEnabled === 'true'
        ? true
        : data.soundEnabled === 'false'
          ? false
          : null;

  const cycleData =
    typeof data.cycleData === 'object' &&
    data.cycleData !== null &&
    !Array.isArray(data.cycleData)
      ? normalizeCycleData(data.cycleData)
      : null;

  return {
    mealsByDate: normalizePulledMeals(data.mealsByDate),
    waterByDate: normalizePulledWater(data.waterByDate),
    weightByDate: normalizePulledWeight(data.weightByDate),
    customFoods: normalizePulledCustomFoods(data.customFoods),
    dailyGoal,
    waterGoal,
    energyUnit,
    accentColor,
    soundEnabled,
    cycleData,
    userProfile:
      typeof data.userProfile === 'object' && data.userProfile !== null
        ? normalizeUserProfile(data.userProfile)
        : null,
    calculatorProfile: normalizePulledCalculatorProfile(data.calculatorProfile),
    favoriteFoodIds,
    recentFoods: normalizePulledRecents(data.recentFoods),
    lastSyncedAt:
      typeof data.lastSyncedAt === 'string' && data.lastSyncedAt.trim()
        ? data.lastSyncedAt.trim()
        : null,
  };
}
