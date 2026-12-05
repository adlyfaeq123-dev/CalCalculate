import type { DailyMeals, MealsByDate, MealType } from '../types/nutrition';
import { roundMacro, safeMacroValue } from '../utils/calories';
import {
  formatDateRangeLabel,
  getLastNDaysKeys,
  getTodayDateKey,
  parseLocalDateKey,
} from '../utils/dateUtils';

export type HealthExportRange = 'today' | '7d' | 'all';

export type HealthConnectMealType =
  | 'MEAL_TYPE_BREAKFAST'
  | 'MEAL_TYPE_LUNCH'
  | 'MEAL_TYPE_DINNER'
  | 'MEAL_TYPE_SNACK';

export interface DailyNutritionSummary {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  itemCount: number;
}

export interface AppleHealthShortcutPayload {
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface NormalizedNutritionEntry {
  timestampIso: string;
  endTimeIso: string;
  zoneOffset: string;
  date: string;
  mealType: MealType;
  healthConnectMealType: HealthConnectMealType;
  foodName: string;
  servingSize: string;
  servings: number;
  energyKcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  entryId: string;
}

/**
 * Modeled after Android Health Connect's `NutritionRecord` schema:
 * https://developer.android.com/reference/kotlin/androidx/health/connect/client/records/NutritionRecord
 */
export interface HealthConnectNutritionRecord {
  recordType: 'NutritionRecord';
  startTime: string;
  endTime: string;
  zoneOffset: string;
  mealType: HealthConnectMealType;
  name: string;
  energy: {
    inKilocalories: number;
  };
  protein: {
    inGrams: number;
  };
  totalCarbohydrate: {
    inGrams: number;
  };
  totalFat: {
    inGrams: number;
  };
  metadata: {
    clientRecordId: string;
    sourceApp: string;
    servingSize: string;
    servings: number;
  };
}

export interface HealthConnectExportBundle {
  schema: 'android.health.connect.NutritionRecord.v1';
  sourceApp: string;
  exportedAt: string;
  range: HealthExportRange;
  recordCount: number;
  dayCount: number;
  records: HealthConnectNutritionRecord[];
}

export interface ExportRangeStats {
  entryCount: number;
  dayCount: number;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  rangeLabel: string;
}

export interface HealthExportResult {
  filename: string;
  recordCount: number;
  dayCount: number;
}

export const DEFAULT_APPLE_SHORTCUT_NAME = 'Log Calorie App';
const APPLE_SHORTCUT_NAME_STORAGE_KEY = 'calcounter_apple_shortcut_name_v1';

const MEAL_ORDER: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

const MEAL_DEFAULT_TIME: Record<MealType, { hour: number; minute: number }> = {
  breakfast: { hour: 8, minute: 0 },
  lunch: { hour: 12, minute: 30 },
  dinner: { hour: 19, minute: 0 },
  snacks: { hour: 15, minute: 30 },
};

const HEALTH_CONNECT_MEAL_TYPE: Record<MealType, HealthConnectMealType> = {
  breakfast: 'MEAL_TYPE_BREAKFAST',
  lunch: 'MEAL_TYPE_LUNCH',
  dinner: 'MEAL_TYPE_DINNER',
  snacks: 'MEAL_TYPE_SNACK',
};

export function loadSavedAppleShortcutName(): string {
  try {
    const raw = window.localStorage.getItem(APPLE_SHORTCUT_NAME_STORAGE_KEY);
    if (raw && raw.trim().length > 0) {
      return raw.trim();
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_APPLE_SHORTCUT_NAME;
}

export function saveAppleShortcutName(name: string): void {
  try {
    const trimmed = name.trim();
    window.localStorage.setItem(
      APPLE_SHORTCUT_NAME_STORAGE_KEY,
      trimmed || DEFAULT_APPLE_SHORTCUT_NAME
    );
  } catch {
    // Ignore storage write errors
  }
}

function formatZoneOffset(date: Date): string {
  // JS getTimezoneOffset() is minutes behind UTC (e.g. -480 for UTC+08:00)
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const minutes = String(abs % 60).padStart(2, '0');
  return `${sign}${hours}:${minutes}`;
}

function formatLocalDateToIso(date: Date): { iso: string; zoneOffset: string } {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  const zoneOffset = formatZoneOffset(date);
  return {
    iso: `${year}-${month}-${day}T${hours}:${minutes}:${seconds}${zoneOffset}`,
    zoneOffset,
  };
}

function buildMealTimestamps(
  dateKey: string,
  mealType: MealType,
  itemIndex: number
): { startTime: string; endTime: string; zoneOffset: string } {
  const base = parseLocalDateKey(dateKey);
  const { hour, minute } = MEAL_DEFAULT_TIME[mealType];
  const start = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate(),
    hour,
    minute + itemIndex * 2,
    0,
    0
  );
  const end = new Date(start.getTime() + 15 * 60 * 1000);
  const startFormatted = formatLocalDateToIso(start);
  const endFormatted = formatLocalDateToIso(end);

  return {
    startTime: startFormatted.iso,
    endTime: endFormatted.iso,
    zoneOffset: startFormatted.zoneOffset,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerFileDownload(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Returns aggregated daily calories & macros for a single local YYYY-MM-DD date.
 */
export function getDailyNutritionSummary(
  mealsByDate: MealsByDate,
  dateKey: string
): DailyNutritionSummary {
  const dayMeals: DailyMeals | undefined = mealsByDate[dateKey];
  if (!dayMeals) {
    return {
      date: dateKey,
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      itemCount: 0,
    };
  }

  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let itemCount = 0;

  for (const mealType of MEAL_ORDER) {
    const items = dayMeals[mealType] ?? [];
    for (const item of items) {
      calories += safeMacroValue(item.calories);
      protein += safeMacroValue(item.protein);
      carbs += safeMacroValue(item.carbs);
      fat += safeMacroValue(item.fat);
      itemCount += 1;
    }
  }

  return {
    date: dateKey,
    calories: Math.round(calories),
    protein: roundMacro(protein),
    carbs: roundMacro(carbs),
    fat: roundMacro(fat),
    itemCount,
  };
}

/**
 * Builds the exact JSON payload expected by the Apple Health iOS Shortcut.
 */
export function buildAppleHealthPayload(
  mealsByDate: MealsByDate,
  dateKey: string
): AppleHealthShortcutPayload {
  const summary = getDailyNutritionSummary(mealsByDate, dateKey);
  return {
    date: summary.date,
    calories: summary.calories,
    protein: summary.protein,
    carbs: summary.carbs,
    fat: summary.fat,
  };
}

/**
 * Builds an iOS `shortcuts://run-shortcut` URL passing structured JSON text.
 */
export function buildAppleShortcutUrl(
  payload: AppleHealthShortcutPayload,
  shortcutName: string = DEFAULT_APPLE_SHORTCUT_NAME
): string {
  const cleanName = shortcutName.trim() || DEFAULT_APPLE_SHORTCUT_NAME;
  const serialized = JSON.stringify(payload);
  return `shortcuts://run-shortcut?name=${encodeURIComponent(cleanName)}&input=text&text=${encodeURIComponent(serialized)}`;
}

/**
 * Resolves chronological YYYY-MM-DD date keys for the chosen export range.
 */
export function getDateKeysForRange(
  mealsByDate: MealsByDate,
  range: HealthExportRange,
  todayDateKey: string = getTodayDateKey()
): string[] {
  if (range === 'today') {
    return [todayDateKey];
  }
  if (range === '7d') {
    return getLastNDaysKeys(todayDateKey, 7);
  }

  return Object.keys(mealsByDate)
    .filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key))
    .sort((a, b) => a.localeCompare(b));
}

function buildNormalizedEntries(
  mealsByDate: MealsByDate,
  range: HealthExportRange,
  todayDateKey: string = getTodayDateKey()
): { entries: NormalizedNutritionEntry[]; loggedDays: string[] } {
  const dateKeys = getDateKeysForRange(mealsByDate, range, todayDateKey);
  const entries: NormalizedNutritionEntry[] = [];
  const loggedDaySet = new Set<string>();

  for (const dateKey of dateKeys) {
    const dayMeals = mealsByDate[dateKey];
    if (!dayMeals) continue;

    for (const mealType of MEAL_ORDER) {
      const items = dayMeals[mealType] ?? [];
      items.forEach((item, index) => {
        const { startTime, endTime, zoneOffset } = buildMealTimestamps(
          dateKey,
          mealType,
          index
        );
        loggedDaySet.add(dateKey);
        entries.push({
          timestampIso: startTime,
          endTimeIso: endTime,
          zoneOffset,
          date: dateKey,
          mealType,
          healthConnectMealType: HEALTH_CONNECT_MEAL_TYPE[mealType],
          foodName: item.name,
          servingSize: item.servingSize,
          servings: item.servings,
          energyKcal: Math.round(safeMacroValue(item.calories)),
          proteinG: roundMacro(item.protein),
          carbsG: roundMacro(item.carbs),
          fatG: roundMacro(item.fat),
          entryId: item.id,
        });
      });
    }
  }

  return {
    entries,
    loggedDays: Array.from(loggedDaySet).sort((a, b) => a.localeCompare(b)),
  };
}

/**
 * Summarizes the records that will be included for a given export range.
 */
export function getExportRangeStats(
  mealsByDate: MealsByDate,
  range: HealthExportRange,
  todayDateKey: string = getTodayDateKey()
): ExportRangeStats {
  const { entries, loggedDays } = buildNormalizedEntries(
    mealsByDate,
    range,
    todayDateKey
  );

  let totalCalories = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;

  for (const entry of entries) {
    totalCalories += entry.energyKcal;
    totalProtein += entry.proteinG;
    totalCarbs += entry.carbsG;
    totalFat += entry.fatG;
  }

  let rangeLabel = 'Today';
  if (range === '7d') {
    const keys = getLastNDaysKeys(todayDateKey, 7);
    rangeLabel = formatDateRangeLabel(keys[0], keys[keys.length - 1]);
  } else if (range === 'all') {
    if (loggedDays.length >= 2) {
      rangeLabel = formatDateRangeLabel(
        loggedDays[0],
        loggedDays[loggedDays.length - 1]
      );
    } else if (loggedDays.length === 1) {
      rangeLabel = loggedDays[0];
    } else {
      rangeLabel = 'All logged history';
    }
  }

  return {
    entryCount: entries.length,
    dayCount: loggedDays.length,
    totalCalories: Math.round(totalCalories),
    totalProtein: roundMacro(totalProtein),
    totalCarbs: roundMacro(totalCarbs),
    totalFat: roundMacro(totalFat),
    rangeLabel,
  };
}

/**
 * Converts CalCounter meal logs into standardized Android Health Connect
 * `NutritionRecord` objects.
 */
export function buildNutritionRecords(
  mealsByDate: MealsByDate,
  range: HealthExportRange = 'today',
  todayDateKey: string = getTodayDateKey()
): HealthConnectNutritionRecord[] {
  const { entries } = buildNormalizedEntries(mealsByDate, range, todayDateKey);

  return entries.map((entry) => ({
    recordType: 'NutritionRecord',
    startTime: entry.timestampIso,
    endTime: entry.endTimeIso,
    zoneOffset: entry.zoneOffset,
    mealType: entry.healthConnectMealType,
    name: entry.foodName,
    energy: {
      inKilocalories: entry.energyKcal,
    },
    protein: {
      inGrams: entry.proteinG,
    },
    totalCarbohydrate: {
      inGrams: entry.carbsG,
    },
    totalFat: {
      inGrams: entry.fatG,
    },
    metadata: {
      clientRecordId: entry.entryId,
      sourceApp: 'CalCounter',
      servingSize: entry.servingSize,
      servings: entry.servings,
    },
  }));
}

/**
 * Generates standardized CSV content with columns:
 * `timestamp_iso,date,meal_type,food_name,energy_kcal,protein_g,carbs_g,fat_g`
 */
export function buildHealthCSVContent(
  mealsByDate: MealsByDate,
  range: HealthExportRange,
  todayDateKey: string = getTodayDateKey()
): { csv: string; recordCount: number; dayCount: number } {
  const { entries, loggedDays } = buildNormalizedEntries(
    mealsByDate,
    range,
    todayDateKey
  );

  const header = [
    'timestamp_iso',
    'date',
    'meal_type',
    'food_name',
    'energy_kcal',
    'protein_g',
    'carbs_g',
    'fat_g',
  ].join(',');

  const rows = entries.map((entry) =>
    [
      escapeCsvCell(entry.timestampIso),
      escapeCsvCell(entry.date),
      escapeCsvCell(entry.mealType),
      escapeCsvCell(entry.foodName),
      escapeCsvCell(entry.energyKcal),
      escapeCsvCell(entry.proteinG),
      escapeCsvCell(entry.carbsG),
      escapeCsvCell(entry.fatG),
    ].join(',')
  );

  return {
    csv: [header, ...rows].join('\r\n'),
    recordCount: entries.length,
    dayCount: loggedDays.length,
  };
}

/**
 * Triggers a browser download of the standardized Health CSV export.
 */
export function exportHealthCSV(
  mealsByDate: MealsByDate,
  range: HealthExportRange,
  todayDateKey: string = getTodayDateKey()
): HealthExportResult {
  const { csv, recordCount, dayCount } = buildHealthCSVContent(
    mealsByDate,
    range,
    todayDateKey
  );
  const filename = `calcounter-health-${range}-${todayDateKey}.csv`;
  triggerFileDownload(csv, filename, 'text/csv;charset=utf-8');
  return { filename, recordCount, dayCount };
}

/**
 * Triggers a browser download of Android Health Connect `NutritionRecord` JSON.
 */
export function exportHealthConnectJSON(
  mealsByDate: MealsByDate,
  range: HealthExportRange,
  todayDateKey: string = getTodayDateKey()
): HealthExportResult {
  const records = buildNutritionRecords(mealsByDate, range, todayDateKey);
  const { loggedDays } = buildNormalizedEntries(
    mealsByDate,
    range,
    todayDateKey
  );

  const bundle: HealthConnectExportBundle = {
    schema: 'android.health.connect.NutritionRecord.v1',
    sourceApp: 'CalCounter',
    exportedAt: formatLocalDateToIso(new Date()).iso,
    range,
    recordCount: records.length,
    dayCount: loggedDays.length,
    records,
  };

  const filename = `calcounter-health-connect-${range}-${todayDateKey}.json`;
  triggerFileDownload(
    JSON.stringify(bundle, null, 2),
    filename,
    'application/json;charset=utf-8'
  );

  return {
    filename,
    recordCount: records.length,
    dayCount: loggedDays.length,
  };
}

/* ============================================================================
 * Future-Proof Native Capacitor Adapter Hook
 * ----------------------------------------------------------------------------
 * Standard web browsers cannot access iOS HealthKit or Android Health Connect
 * directly. When wrapping CalCounter with Capacitor for native App Store /
 * Play Store builds, implement this interface using a native plugin such as:
 *   - `@capgo/capacitor-health` (iOS HealthKit + Android Health Connect)
 *   - `capacitor-health-connect` (Android Health Connect / Samsung Health)
 *
 * Example future implementation:
 *
 * export interface NativeHealthAdapter {
 *   isAvailable: () => Promise<boolean>;
 *   requestNutritionPermissions: () => Promise<boolean>;
 *   writeNutritionRecords: (
 *     records: HealthConnectNutritionRecord[]
 *   ) => Promise<{ writtenCount: number }>;
 * }
 *
 * export async function syncWithNativeHealthAdapter(
 *   mealsByDate: MealsByDate,
 *   range: HealthExportRange
 * ): Promise<{ supported: boolean; writtenCount: number }> {
 *   // 1. Detect Capacitor native runtime: Capacitor.isNativePlatform()
 *   // 2. Request write permissions for Nutrition (Energy, Protein, Carbs, Fat)
 *   // 3. Call `buildNutritionRecords(mealsByDate, range)` and write natively
 *   return { supported: false, writtenCount: 0 };
 * }
 * ============================================================================
 */
