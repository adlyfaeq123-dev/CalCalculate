import myfcdFoodsRaw from './myfcdFoods.json';
import type {
  DailyMeals,
  LoggedFoodItem,
  MealsByDate,
  MealSection,
  MealType,
  MyFCDCategory,
  MyFCDFood,
} from '../types/nutrition';
import { roundMacro, safeMacroValue } from '../utils/calories';
import { getTodayDateKey, shiftDateKey } from '../utils/dateUtils';

export const MYFCD_FOODS: MyFCDFood[] = myfcdFoodsRaw as MyFCDFood[];

export const MYFCD_CATEGORIES: MyFCDCategory[] = [
  'Rice & Noodles',
  'Protein',
  'Bread & Kuih',
  'Beverages',
  'Fruits & Sides',
];

export const MEAL_DEFINITIONS: {
  type: MealType;
  label: string;
  recommendedRange: string;
}[] = [
  { type: 'breakfast', label: 'Breakfast', recommendedRange: '400–550 kcal' },
  { type: 'lunch', label: 'Lunch', recommendedRange: '550–700 kcal' },
  { type: 'dinner', label: 'Dinner', recommendedRange: '550–700 kcal' },
  { type: 'snacks', label: 'Snacks', recommendedRange: '150–250 kcal' },
];

export function createEmptyDailyMeals(): DailyMeals {
  return {
    breakfast: [],
    lunch: [],
    dinner: [],
    snacks: [],
  };
}

export function buildMealSections(meals?: DailyMeals): MealSection[] {
  return MEAL_DEFINITIONS.map((def) => ({
    type: def.type,
    label: def.label,
    recommendedRange: def.recommendedRange,
    items: meals?.[def.type] ?? [],
  }));
}

const FOOD_BY_ID = new Map<string, MyFCDFood>(
  MYFCD_FOODS.map((food) => [food.id, food])
);

export function getMyFCDFoodById(foodId: string): MyFCDFood | undefined {
  return FOOD_BY_ID.get(foodId);
}

export function createLoggedFoodItem(
  food: MyFCDFood,
  servings = 1,
  customId?: string
): LoggedFoodItem {
  const safeServings =
    Number.isFinite(servings) && servings > 0 ? servings : 1;
  const normalizedServings = Math.max(0.5, Math.round(safeServings * 2) / 2);
  const safeCalories = safeMacroValue(food.calories);
  const id =
    customId ??
    `log-${food.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  return {
    id,
    foodId: food.id,
    name: food.name,
    servingSize: food.servingSize || '1 serving',
    servings: normalizedServings,
    calories: Math.round(safeCalories * normalizedServings),
    protein: roundMacro(safeMacroValue(food.protein) * normalizedServings),
    carbs: roundMacro(safeMacroValue(food.carbs) * normalizedServings),
    fat: roundMacro(safeMacroValue(food.fat) * normalizedServings),
    category: food.category,
    source: food.source,
  };
}

function logMyFCD(logId: string, foodId: string, servings = 1): LoggedFoodItem {
  const food = FOOD_BY_ID.get(foodId);
  if (!food) {
    throw new Error(`Unknown MyFCD food id: ${foodId}`);
  }

  return createLoggedFoodItem(food, servings, logId);
}

export function createInitialMealsByDate(
  todayKey = getTodayDateKey()
): MealsByDate {
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const twoDaysAgoKey = shiftDateKey(todayKey, -2);

  return {
    // Today: 1,651 kcal (83% of 2,000 — On Track, Apple Green)
    [todayKey]: {
      breakfast: [
        logMyFCD('t-b1', 'myfcd-015'), // Roti Canai (301)
        logMyFCD('t-b2', 'myfcd-013'), // Telur Rebus (78)
        logMyFCD('t-b3', 'myfcd-021'), // Teh Tarik (140)
      ],
      lunch: [
        logMyFCD('t-l1', 'myfcd-001'), // Nasi Putih (195)
        logMyFCD('t-l2', 'myfcd-008'), // Ayam Goreng (255)
        logMyFCD('t-l3', 'myfcd-029'), // Kangkung Goreng (95)
        logMyFCD('t-l4', 'myfcd-022'), // Kopi O Kosong (5)
      ],
      dinner: [
        logMyFCD('t-d1', 'myfcd-006'), // Bihun Sup Ayam (365)
      ],
      snacks: [
        logMyFCD('t-s1', 'myfcd-017'), // Karipap (128)
        logMyFCD('t-s2', 'myfcd-026'), // Pisang (89)
      ],
    },
    // Yesterday: 1,834 kcal (92% of 2,000 — Near Limit, Apple Orange)
    [yesterdayKey]: {
      breakfast: [
        logMyFCD('d1-b1', 'myfcd-002'), // Nasi Lemak (389)
        logMyFCD('d1-b2', 'myfcd-021'), // Teh Tarik (140)
      ],
      lunch: [
        logMyFCD('d1-l1', 'myfcd-003'), // Nasi Ayam (600)
        logMyFCD('d1-l2', 'myfcd-024'), // Air Limau Ais (62)
      ],
      dinner: [
        logMyFCD('d1-d1', 'myfcd-001'), // Nasi Putih (195)
        logMyFCD('d1-d2', 'myfcd-012'), // Ikan Kembung Bakar (152)
        logMyFCD('d1-d3', 'myfcd-029'), // Kangkung Goreng (95)
      ],
      snacks: [
        logMyFCD('d1-s1', 'myfcd-018'), // Kuih Lapis (145)
        logMyFCD('d1-s2', 'myfcd-027'), // Betik (56)
      ],
    },
    // 2 Days Ago: 2,197 kcal (110% of 2,000 — Over Limit, Apple Red)
    [twoDaysAgoKey]: {
      breakfast: [
        logMyFCD('d2-b1', 'myfcd-002'), // Nasi Lemak (389)
        logMyFCD('d2-b2', 'myfcd-023'), // Milo Ais (178)
      ],
      lunch: [
        logMyFCD('d2-l1', 'myfcd-004'), // Mee Goreng (660)
        logMyFCD('d2-l2', 'myfcd-021'), // Teh Tarik (140)
      ],
      dinner: [
        logMyFCD('d2-d1', 'myfcd-001'), // Nasi Putih (195)
        logMyFCD('d2-d2', 'myfcd-010'), // Ayam Masak Merah (240)
        logMyFCD('d2-d3', 'myfcd-030'), // Tahu Sumbat (165)
      ],
      snacks: [
        logMyFCD('d2-s1', 'myfcd-019'), // Pisang Goreng (230)
      ],
    },
  };
}
