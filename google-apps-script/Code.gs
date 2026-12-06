/**
 * CalCounter — Google Sheets Two-Way Sync Bridge (Google Apps Script)
 *
 * Setup:
 * 1. Create a new Google Sheet.
 * 2. Go to Extensions -> Apps Script and paste this entire file into Code.gs.
 * 3. (Optional) Set SYNC_PASSCODE below to protect access to your sheet.
 * 4. Click Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Copy the Web App URL (ending in /exec) into CalCounter -> Profile -> Cloud Sync.
 */

// Optional passcode: set a secret string here and enter the same passcode in CalCounter.
// Leave empty ('') if you do not want a passcode check.
const SYNC_PASSCODE = '';

const SHEET_MEALS = 'Meals';
const SHEET_WATER = 'Water';
const SHEET_WEIGHT = 'Weight';
const SHEET_CUSTOM_FOODS = 'CustomFoods';
const SHEET_SETTINGS = 'Settings';

const MEALS_HEADERS = [
  'date',
  'mealType',
  'entryId',
  'foodId',
  'name',
  'servingSize',
  'servings',
  'calories',
  'protein',
  'carbs',
  'fat',
  'source',
  'updatedAt',
];

const CUSTOM_FOODS_HEADERS = [
  'id',
  'name',
  'servingSize',
  'calories',
  'protein',
  'carbs',
  'fat',
  'category',
  'source',
];

const WATER_HEADERS = ['date', 'ml', 'updatedAt'];

const WEIGHT_HEADERS = ['date', 'weight_kg', 'updatedAt'];

const SETTINGS_HEADERS = ['key', 'value'];

const VALID_MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snacks'];

function doGet(e) {
  try {
    const providedKey = (e && e.parameter && e.parameter.secretKey) || '';
    if (!isAuthorized_(providedKey)) {
      return jsonResponse_({ ok: false, error: 'Invalid sync passcode.' });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const data = readAllState_(ss);

    return jsonResponse_({
      ok: true,
      data: data,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : 'Failed to read Google Sheet.',
    });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(10000)) {
      return jsonResponse_({
        ok: false,
        error: 'Sheet is busy syncing another request. Please retry.',
      });
    }

    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(rawBody);

    if (!isAuthorized_(body.secretKey || '')) {
      return jsonResponse_({ ok: false, error: 'Invalid sync passcode.' });
    }

    const action = body.action || 'syncAll';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const syncedAt = new Date().toISOString();

    if (action === 'ping') {
      ensureAllSheets_(ss);
      return jsonResponse_({ ok: true, syncedAt: syncedAt });
    }

    const payload = body.payload || {};

    if (action === 'syncAll' || action === 'syncMeals') {
      writeMealsSheet_(ss, payload.mealsByDate || {}, syncedAt);
      writeWaterSheet_(ss, payload.waterByDate || {}, syncedAt);
      writeWeightSheet_(ss, payload.weightByDate || {}, syncedAt);
    }

    if (action === 'syncAll' || action === 'syncCustomFoods') {
      writeCustomFoodsSheet_(ss, payload.customFoods || []);
    }

    if (action === 'syncAll' || action === 'syncSettings') {
      writeSettingsSheet_(ss, {
        dailyGoal: payload.dailyGoal,
        waterGoal: payload.waterGoal,
        energyUnit: payload.energyUnit,
        accentColor: payload.accentColor,
        soundEnabled: payload.soundEnabled,
        cycleData: payload.cycleData,
        userProfile: payload.userProfile,
        calculatorProfile: payload.calculatorProfile,
        favoriteFoodIds: payload.favoriteFoodIds,
        recentFoods: payload.recentFoods,
        lastSyncedAt: syncedAt,
      });
    }

    return jsonResponse_({
      ok: true,
      syncedAt: syncedAt,
    });
  } catch (err) {
    return jsonResponse_({
      ok: false,
      error: err && err.message ? err.message : 'Failed to write to Google Sheet.',
    });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

function isAuthorized_(providedKey) {
  if (!SYNC_PASSCODE) return true;
  return String(providedKey || '') === String(SYNC_PASSCODE);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function ensureAllSheets_(ss) {
  ensureSheet_(ss, SHEET_MEALS, MEALS_HEADERS);
  ensureSheet_(ss, SHEET_WATER, WATER_HEADERS);
  ensureSheet_(ss, SHEET_WEIGHT, WEIGHT_HEADERS);
  ensureSheet_(ss, SHEET_CUSTOM_FOODS, CUSTOM_FOODS_HEADERS);
  ensureSheet_(ss, SHEET_SETTINGS, SETTINGS_HEADERS);
}

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function writeRowsBatch_(sheet, headers, rows, textColumns) {
  const allRows = [headers].concat(rows);
  sheet.clearContents();

  const range = sheet.getRange(1, 1, allRows.length, headers.length);
  if (textColumns && textColumns.length > 0) {
    for (let i = 0; i < textColumns.length; i++) {
      const col = textColumns[i];
      sheet.getRange(2, col, Math.max(rows.length, 1), 1).setNumberFormat('@');
    }
  }
  range.setValues(allRows);
  sheet.setFrozenRows(1);
}

function writeMealsSheet_(ss, mealsByDate, syncedAt) {
  const sheet = ensureSheet_(ss, SHEET_MEALS, MEALS_HEADERS);
  const rows = [];
  const dates = Object.keys(mealsByDate || {}).sort();

  for (let d = 0; d < dates.length; d++) {
    const dateKey = dates[d];
    const dayMeals = mealsByDate[dateKey] || {};

    for (let m = 0; m < VALID_MEAL_TYPES.length; m++) {
      const mealType = VALID_MEAL_TYPES[m];
      const items = Array.isArray(dayMeals[mealType]) ? dayMeals[mealType] : [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        rows.push([
          String(dateKey),
          mealType,
          String(item.id || ''),
          String(item.foodId || ''),
          String(item.name || ''),
          String(item.servingSize || '1 serving'),
          Number(item.servings || 1),
          Number(item.calories || 0),
          Number(item.protein || 0),
          Number(item.carbs || 0),
          Number(item.fat || 0),
          String(item.source || ''),
          syncedAt,
        ]);
      }
    }
  }

  // Format column 1 (date) as plain text so Google Sheets preserves YYYY-MM-DD
  writeRowsBatch_(sheet, MEALS_HEADERS, rows, [1]);
}

function writeWaterSheet_(ss, waterByDate, syncedAt) {
  const sheet = ensureSheet_(ss, SHEET_WATER, WATER_HEADERS);
  const rows = [];
  const dates = Object.keys(waterByDate || {}).sort();

  for (let d = 0; d < dates.length; d++) {
    const dateKey = dates[d];
    const ml = Math.max(0, Math.round(Number(waterByDate[dateKey]) || 0));
    if (ml > 0) {
      rows.push([String(dateKey), ml, syncedAt]);
    }
  }

  writeRowsBatch_(sheet, WATER_HEADERS, rows, [1]);
}

function writeWeightSheet_(ss, weightByDate, syncedAt) {
  const sheet = ensureSheet_(ss, SHEET_WEIGHT, WEIGHT_HEADERS);
  const rows = [];
  const dates = Object.keys(weightByDate || {}).sort();

  for (let d = 0; d < dates.length; d++) {
    const dateKey = dates[d];
    const kg = Math.round((Number(weightByDate[dateKey]) || 0) * 10) / 10;
    if (kg >= 20 && kg <= 350) {
      rows.push([String(dateKey), kg, syncedAt]);
    }
  }

  writeRowsBatch_(sheet, WEIGHT_HEADERS, rows, [1]);
}

function writeCustomFoodsSheet_(ss, customFoods) {
  const sheet = ensureSheet_(ss, SHEET_CUSTOM_FOODS, CUSTOM_FOODS_HEADERS);
  const list = Array.isArray(customFoods) ? customFoods : [];
  const rows = list.map(function (food) {
    return [
      String(food.id || ''),
      String(food.name || ''),
      String(food.servingSize || '1 serving'),
      Number(food.calories || 0),
      Number(food.protein || 0),
      Number(food.carbs || 0),
      Number(food.fat || 0),
      String(food.category || 'Custom'),
      String(food.source || 'Custom'),
    ];
  });

  writeRowsBatch_(sheet, CUSTOM_FOODS_HEADERS, rows, []);
}

function writeSettingsSheet_(ss, settings) {
  const sheet = ensureSheet_(ss, SHEET_SETTINGS, SETTINGS_HEADERS);
  const rows = [
    ['dailyGoal', JSON.stringify(settings.dailyGoal !== undefined ? settings.dailyGoal : 2000)],
    ['waterGoal', JSON.stringify(settings.waterGoal !== undefined ? settings.waterGoal : 2000)],
    ['energyUnit', JSON.stringify(settings.energyUnit === 'kJ' ? 'kJ' : 'kcal')],
    ['accentColor', JSON.stringify(settings.accentColor || 'blue')],
    ['soundEnabled', JSON.stringify(settings.soundEnabled !== false)],
    ['cycleData', JSON.stringify(settings.cycleData || null)],
    ['userProfile', JSON.stringify(settings.userProfile || null)],
    ['calculatorProfile', JSON.stringify(settings.calculatorProfile || null)],
    ['favoriteFoodIds', JSON.stringify(settings.favoriteFoodIds || [])],
    ['recentFoods', JSON.stringify(settings.recentFoods || [])],
    ['lastSyncedAt', String(settings.lastSyncedAt || new Date().toISOString())],
  ];

  writeRowsBatch_(sheet, SETTINGS_HEADERS, rows, [1, 2]);
}

function formatDateCell_(cellValue, tz) {
  if (cellValue instanceof Date) {
    return Utilities.formatDate(cellValue, tz, 'yyyy-MM-dd');
  }
  return String(cellValue || '').trim();
}

function readAllState_(ss) {
  ensureAllSheets_(ss);
  const tz = ss.getSpreadsheetTimeZone();

  // 1. Read Meals
  const mealsSheet = ss.getSheetByName(SHEET_MEALS);
  const mealsValues = mealsSheet.getDataRange().getValues();
  const mealsByDate = {};

  for (let r = 1; r < mealsValues.length; r++) {
    const row = mealsValues[r];
    const dateKey = formatDateCell_(row[0], tz);
    const mealType = String(row[1] || '').trim();
    const name = String(row[4] || '').trim();

    if (!dateKey || VALID_MEAL_TYPES.indexOf(mealType) === -1 || !name) {
      continue;
    }

    if (!mealsByDate[dateKey]) {
      mealsByDate[dateKey] = {
        breakfast: [],
        lunch: [],
        dinner: [],
        snacks: [],
      };
    }

    mealsByDate[dateKey][mealType].push({
      id: String(row[2] || 'sheet-' + r),
      foodId: String(row[3] || ''),
      name: name,
      servingSize: String(row[5] || '1 serving'),
      servings: Number(row[6]) || 1,
      calories: Number(row[7]) || 0,
      protein: Number(row[8]) || 0,
      carbs: Number(row[9]) || 0,
      fat: Number(row[10]) || 0,
      source: String(row[11] || '') || undefined,
      category: 'Custom',
    });
  }

  // 1b. Read Water
  const waterSheet = ss.getSheetByName(SHEET_WATER);
  const waterValues = waterSheet ? waterSheet.getDataRange().getValues() : [];
  const waterByDate = {};

  for (let r = 1; r < waterValues.length; r++) {
    const row = waterValues[r];
    const dateKey = formatDateCell_(row[0], tz);
    const ml = Math.max(0, Math.round(Number(row[1]) || 0));
    if (dateKey && ml > 0) {
      waterByDate[dateKey] = ml;
    }
  }

  // 1c. Read Weight
  const weightSheet = ss.getSheetByName(SHEET_WEIGHT);
  const weightValues = weightSheet ? weightSheet.getDataRange().getValues() : [];
  const weightByDate = {};

  for (let r = 1; r < weightValues.length; r++) {
    const row = weightValues[r];
    const dateKey = formatDateCell_(row[0], tz);
    const kg = Math.round((Number(row[1]) || 0) * 10) / 10;
    if (dateKey && kg >= 20 && kg <= 350) {
      weightByDate[dateKey] = kg;
    }
  }

  // 2. Read CustomFoods
  const customSheet = ss.getSheetByName(SHEET_CUSTOM_FOODS);
  const customValues = customSheet.getDataRange().getValues();
  const customFoods = [];

  for (let r = 1; r < customValues.length; r++) {
    const row = customValues[r];
    const id = String(row[0] || '').trim();
    const name = String(row[1] || '').trim();
    if (!id || !name) continue;

    customFoods.push({
      id: id,
      name: name,
      servingSize: String(row[2] || '1 serving'),
      calories: Number(row[3]) || 0,
      protein: Number(row[4]) || 0,
      carbs: Number(row[5]) || 0,
      fat: Number(row[6]) || 0,
      category: String(row[7] || 'Custom'),
      source: String(row[8] || 'Custom'),
      isCustom: true,
    });
  }

  // 3. Read Settings
  const settingsSheet = ss.getSheetByName(SHEET_SETTINGS);
  const settingsValues = settingsSheet.getDataRange().getValues();
  const settingsMap = {};

  for (let r = 1; r < settingsValues.length; r++) {
    const key = String(settingsValues[r][0] || '').trim();
    const val = settingsValues[r][1];
    if (key) {
      settingsMap[key] = val;
    }
  }

  return {
    mealsByDate: mealsByDate,
    waterByDate: waterByDate,
    weightByDate: weightByDate,
    customFoods: customFoods,
    dailyGoal: safeJsonParse_(settingsMap.dailyGoal, null),
    waterGoal: safeJsonParse_(settingsMap.waterGoal, null),
    energyUnit: safeJsonParse_(settingsMap.energyUnit, null),
    accentColor: safeJsonParse_(settingsMap.accentColor, null),
    soundEnabled: safeJsonParse_(settingsMap.soundEnabled, null),
    cycleData: safeJsonParse_(settingsMap.cycleData, null),
    userProfile: safeJsonParse_(settingsMap.userProfile, null),
    calculatorProfile: safeJsonParse_(settingsMap.calculatorProfile, null),
    favoriteFoodIds: safeJsonParse_(settingsMap.favoriteFoodIds, []),
    recentFoods: safeJsonParse_(settingsMap.recentFoods, []),
    lastSyncedAt: settingsMap.lastSyncedAt ? String(settingsMap.lastSyncedAt) : null,
  };
}

function safeJsonParse_(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}
