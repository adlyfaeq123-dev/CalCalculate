import type {
  FoodCategory,
  FoodSource,
  MyFCDFood,
} from '../types/nutrition';
import { roundMacro } from './calories';
import { KCAL_TO_KJ } from './energyUtils';

export type ImportSourceTag = Exclude<FoodSource, 'Custom' | 'AI Estimate'>;

export interface ParsedImportPreview {
  fileName: string;
  totalRows: number;
  validFoods: MyFCDFood[];
  skippedInvalid: number;
  skippedDuplicates: number;
  error: string | null;
}

const VALID_CATEGORIES_MAP: Record<string, FoodCategory> = {
  'rice & noodles': 'Rice & Noodles',
  'rice and noodles': 'Rice & Noodles',
  rice: 'Rice & Noodles',
  noodles: 'Rice & Noodles',
  protein: 'Protein',
  meat: 'Protein',
  seafood: 'Protein',
  'bread & kuih': 'Bread & Kuih',
  'bread and kuih': 'Bread & Kuih',
  bread: 'Bread & Kuih',
  kuih: 'Bread & Kuih',
  snacks: 'Bread & Kuih',
  beverages: 'Beverages',
  drinks: 'Beverages',
  'fruits & sides': 'Fruits & Sides',
  'fruits and sides': 'Fruits & Sides',
  fruits: 'Fruits & Sides',
  vegetables: 'Fruits & Sides',
  sides: 'Fruits & Sides',
  custom: 'Custom',
  imported: 'Imported',
};

const NAME_KEYS = [
  'name',
  'food',
  'foodname',
  'item',
  'itemname',
  'fooddescription',
  'description',
];
const SERVING_KEYS = [
  'servingsize',
  'serving',
  'portion',
  'portionsize',
  'unit',
  'measure',
];
const CALORIES_KEYS = [
  'calories',
  'kcal',
  'energy',
  'energykcal',
  'cal',
  'calorieskcal',
];
const PROTEIN_KEYS = ['protein', 'proteing', 'prot'];
const CARBS_KEYS = [
  'carbs',
  'carbohydrate',
  'carbohydrates',
  'carbsg',
  'carbohydrateg',
  'cho',
];
const FAT_KEYS = ['fat', 'totalfat', 'fatg', 'totalfatg', 'lipid'];
const CATEGORY_KEYS = ['category', 'group', 'foodgroup'];

function normalizeKey(key: string): string {
  return key
    .replace(/^\uFEFF/, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function buildDuplicateKey(name: string, servingSize: string): string {
  return `${name.trim().toLowerCase().replace(/\s+/g, ' ')}||${servingSize
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')}`;
}

function parseNumericValue(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Allow numeric strings with optional units (e.g. "250 kcal", "12.5g")
  const cleaned = trimmed
    .replace(/,/g, '')
    .replace(/\s*(kcal|cal|kj|g|gm|grams?)$/i, '')
    .trim();

  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }

  const num = Number.parseFloat(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseCaloriesKcal(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw !== 'string') return null;

  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isKj = /\bkj$/i.test(trimmed);
  const parsed = parseNumericValue(trimmed);
  if (parsed === null) return null;

  return isKj ? parsed / KCAL_TO_KJ : parsed;
}

function resolveCategory(raw: unknown): FoodCategory {
  if (typeof raw !== 'string' || !raw.trim()) {
    return 'Imported';
  }
  const normalized = raw.trim().toLowerCase();
  return VALID_CATEGORIES_MAP[normalized] ?? 'Imported';
}

function pickField(
  record: Record<string, unknown>,
  candidates: string[]
): unknown {
  for (const key of candidates) {
    if (key in record && record[key] !== undefined && record[key] !== '') {
      return record[key];
    }
  }
  return undefined;
}

/**
 * Lightweight RFC 4180 CSV parser handling quoted fields containing commas,
 * escaped quotes (""), BOMs, and CRLF/LF line endings.
 */
export function parseCsvToRecords(
  rawText: string
): Record<string, string>[] {
  const text = rawText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  const nonEmptyRows = rows.filter((row) =>
    row.some((cell) => cell.trim().length > 0)
  );
  if (nonEmptyRows.length < 2) {
    return [];
  }

  const headers = nonEmptyRows[0].map(normalizeKey);
  const records: Record<string, string>[] = [];

  for (let r = 1; r < nonEmptyRows.length; r += 1) {
    const cells = nonEmptyRows[r];
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      const headerKey = headers[c];
      if (!headerKey) continue;
      record[headerKey] = cells[c] ?? '';
    }
    records.push(record);
  }

  return records;
}

function parseJsonToRecords(rawText: string): Record<string, unknown>[] {
  const parsed = JSON.parse(rawText.replace(/^\uFEFF/, '')) as unknown;

  let items: unknown[] | null = null;
  if (Array.isArray(parsed)) {
    items = parsed;
  } else if (typeof parsed === 'object' && parsed !== null) {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.foods)) items = obj.foods;
    else if (Array.isArray(obj.items)) items = obj.items;
    else if (Array.isArray(obj.data)) items = obj.data;
  }

  if (!items) {
    throw new Error('JSON file must contain an array of food objects.');
  }

  return items
    .filter(
      (entry): entry is Record<string, unknown> =>
        typeof entry === 'object' && entry !== null && !Array.isArray(entry)
    )
    .map((entry) => {
      const normalized: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(entry)) {
        normalized[normalizeKey(k)] = v;
      }
      return normalized;
    });
}

export function parseImportedFoodFile(params: {
  content: string;
  fileName: string;
  sourceTag: ImportSourceTag;
  existingFoods: MyFCDFood[];
}): ParsedImportPreview {
  const { content, fileName, sourceTag, existingFoods } = params;
  const trimmed = content.trim();

  if (!trimmed) {
    return {
      fileName,
      totalRows: 0,
      validFoods: [],
      skippedInvalid: 0,
      skippedDuplicates: 0,
      error: 'The selected file is empty.',
    };
  }

  const lowerName = fileName.toLowerCase();
  const looksLikeJson =
    lowerName.endsWith('.json') ||
    trimmed.startsWith('[') ||
    trimmed.startsWith('{');

  let records: Record<string, unknown>[];
  try {
    records = looksLikeJson
      ? parseJsonToRecords(trimmed)
      : parseCsvToRecords(trimmed);
  } catch (err) {
    return {
      fileName,
      totalRows: 0,
      validFoods: [],
      skippedInvalid: 0,
      skippedDuplicates: 0,
      error:
        err instanceof Error
          ? err.message
          : 'Could not parse file. Check that it is valid CSV or JSON.',
    };
  }

  if (records.length === 0) {
    return {
      fileName,
      totalRows: 0,
      validFoods: [],
      skippedInvalid: 0,
      skippedDuplicates: 0,
      error: 'No data rows found. Make sure your CSV has a header row.',
    };
  }

  const existingKeys = new Set<string>(
    existingFoods.map((food) => buildDuplicateKey(food.name, food.servingSize))
  );

  const validFoods: MyFCDFood[] = [];
  let skippedInvalid = 0;
  let skippedDuplicates = 0;
  const batchTimestamp = Date.now();

  records.forEach((record, index) => {
    const rawName = pickField(record, NAME_KEYS);
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    const rawCalories = pickField(record, CALORIES_KEYS);
    const parsedCalories = parseCaloriesKcal(rawCalories);

    if (!name || parsedCalories === null || parsedCalories < 0) {
      skippedInvalid += 1;
      return;
    }

    const rawServing = pickField(record, SERVING_KEYS);
    const servingSize =
      typeof rawServing === 'string' && rawServing.trim()
        ? rawServing.trim()
        : '100g';

    const dupKey = buildDuplicateKey(name, servingSize);
    if (existingKeys.has(dupKey)) {
      skippedDuplicates += 1;
      return;
    }

    existingKeys.add(dupKey);

    const protein = parseNumericValue(pickField(record, PROTEIN_KEYS));
    const carbs = parseNumericValue(pickField(record, CARBS_KEYS));
    const fat = parseNumericValue(pickField(record, FAT_KEYS));
    const category = resolveCategory(pickField(record, CATEGORY_KEYS));

    validFoods.push({
      id: `imp-${batchTimestamp}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      servingSize,
      calories: Math.round(parsedCalories),
      protein: protein !== null && protein >= 0 ? roundMacro(protein) : 0,
      carbs: carbs !== null && carbs >= 0 ? roundMacro(carbs) : 0,
      fat: fat !== null && fat >= 0 ? roundMacro(fat) : 0,
      category,
      source: sourceTag,
      isImported: true,
    });
  });

  return {
    fileName,
    totalRows: records.length,
    validFoods,
    skippedInvalid,
    skippedDuplicates,
    error: null,
  };
}

export const SAMPLE_IMPORT_CSV = [
  'name,servingSize,calories,protein,carbs,fat,category',
  '"Rice, brown, steamed",1 bowl (160g),185,4.2,38.5,1.4,Rice & Noodles',
  'Nasi Kerabu (Ayam Percik),1 plate (360g),590,28,72,20.5,Rice & Noodles',
  'Sup Tulang (Beef Bone Soup),1 bowl (350g),310,24,8,20,Protein',
  'Kuih Seri Muka,1 piece (65g),175,2.6,31,4.5,Bread & Kuih',
  'Teh O Ais Limau (Less Sugar),1 glass (250ml),55,0.2,13.5,0,Beverages',
].join('\n');

export function downloadSampleCsv(): void {
  const blob = new Blob([SAMPLE_IMPORT_CSV], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'calcounter-sample-foods.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
