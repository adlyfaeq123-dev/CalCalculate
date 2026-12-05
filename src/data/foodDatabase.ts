import myfcdFoodsRaw from './myfcdFoods.json';
import sgHpbFoodsRaw from './sgHpbFoods.json';
import usdaFoodsRaw from './usdaFoods.json';
import type {
  FoodSource,
  MyFCDCategory,
  MyFCDFood,
} from '../types/nutrition';

export const MYFCD_FOODS: MyFCDFood[] = (myfcdFoodsRaw as MyFCDFood[]).map(
  (item) => ({
    ...item,
    source: 'MyFCD',
  })
);

export const SG_HPB_FOODS: MyFCDFood[] = (sgHpbFoodsRaw as MyFCDFood[]).map(
  (item) => ({
    ...item,
    source: 'SG HPB',
  })
);

export const USDA_FOODS: MyFCDFood[] = (usdaFoodsRaw as MyFCDFood[]).map(
  (item) => ({
    ...item,
    source: 'USDA',
  })
);

export const BUILT_IN_FOODS: MyFCDFood[] = (() => {
  const seen = new Set<string>();
  const merged: MyFCDFood[] = [];

  for (const item of [...MYFCD_FOODS, ...SG_HPB_FOODS, ...USDA_FOODS]) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    merged.push(item);
  }

  return merged;
})();

const BUILT_IN_BY_ID = new Map<string, MyFCDFood>(
  BUILT_IN_FOODS.map((food) => [food.id, food])
);

export function getFoodById(foodId: string): MyFCDFood | undefined {
  return BUILT_IN_BY_ID.get(foodId);
}

export const MAX_VISIBLE_FOOD_RESULTS = 50;

/**
 * Combines Custom, Imported, MyFCD, and SG HPB datasets cleanly with zero duplicate IDs.
 * Custom foods appear first, followed by Imported foods, then MyFCD and SG HPB.
 */
export function getUnifiedFoodList(
  customFoods: MyFCDFood[],
  importedFoods: MyFCDFood[] = []
): MyFCDFood[] {
  const seen = new Set<string>();
  const unified: MyFCDFood[] = [];

  for (const food of customFoods) {
    if (seen.has(food.id)) continue;
    seen.add(food.id);
    unified.push({ ...food, source: 'Custom', isCustom: true });
  }

  for (const food of importedFoods) {
    if (seen.has(food.id)) continue;
    seen.add(food.id);
    unified.push({ ...food, isImported: true });
  }

  for (const food of BUILT_IN_FOODS) {
    if (seen.has(food.id)) continue;
    seen.add(food.id);
    unified.push(food);
  }

  return unified;
}

export type FoodCategoryFilter =
  | 'All'
  | 'Favorites'
  | 'Recent'
  | 'My Foods'
  | MyFCDCategory;
export type FoodSourceFilter = 'All' | FoodSource;

export interface FoodSearchOptions {
  query: string;
  category: FoodCategoryFilter;
  source: FoodSourceFilter;
}

function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Multi-word, order-independent forgiving search across 100+ foods
 * with lightweight relevance ranking.
 */
export function searchFoods(
  foods: MyFCDFood[],
  { query, category, source }: FoodSearchOptions
): MyFCDFood[] {
  const normalizedQuery = normalizeForSearch(query);
  const tokens = normalizedQuery ? normalizedQuery.split(' ') : [];

  const scored: { food: MyFCDFood; score: number; index: number }[] = [];

  for (let index = 0; index < foods.length; index += 1) {
    const food = foods[index];

    // Source filter
    if (source !== 'All' && food.source !== source) {
      continue;
    }

    // Category filter
    if (category === 'My Foods') {
      if (!food.isCustom && food.source !== 'Custom') continue;
    } else if (category !== 'All' && food.category !== category) {
      continue;
    }

    // Fast path when no search text
    if (tokens.length === 0) {
      scored.push({ food, score: 0, index });
      continue;
    }

    const nameNorm = normalizeForSearch(food.name);
    const haystack = `${nameNorm} ${normalizeForSearch(food.category)} ${normalizeForSearch(food.source)} ${normalizeForSearch(food.servingSize)}`;

    let allTokensMatch = true;
    let allTokensInName = true;

    for (const token of tokens) {
      if (!haystack.includes(token)) {
        allTokensMatch = false;
        break;
      }
      if (!nameNorm.includes(token)) {
        allTokensInName = false;
      }
    }

    if (!allTokensMatch) {
      continue;
    }

    // Relevance score (lower is better)
    let score = 4;
    if (nameNorm === normalizedQuery) {
      score = 0;
    } else if (nameNorm.startsWith(normalizedQuery)) {
      score = 1;
    } else if (nameNorm.includes(normalizedQuery)) {
      score = 2;
    } else if (allTokensInName) {
      score = 3;
    }

    // Slight boost for user's own custom items on ties
    if (food.isCustom) {
      score -= 0.1;
    }

    scored.push({ food, score, index });
  }

  if (tokens.length > 0) {
    scored.sort((a, b) => a.score - b.score || a.index - b.index);
  }

  return scored.map((entry) => entry.food);
}
