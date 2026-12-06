import {
  WEIGHT_GOAL_LABELS,
  type InsightCategory,
  type InsightTone,
  type NutritionInsight,
  type SevenDayNutritionSnapshot,
} from '../utils/aiInsightsEngine';
import { formatEnergy } from '../utils/energyUtils';

const GEMINI_API_KEY_STORAGE_KEY = 'calcounter_gemini_api_key_v1';
const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-flash-latest'] as const;
const INSIGHTS_TIMEOUT_MS = 35000;

const VALID_CATEGORIES: InsightCategory[] = [
  'calories',
  'protein',
  'balance',
  'timing',
  'hydration',
  'weight',
];

const VALID_TONES: InsightTone[] = ['positive', 'opportunity', 'pattern'];

interface GeminiErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export function loadStoredGeminiApiKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(apiKey: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = apiKey.trim();
    if (!trimmed) {
      window.localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    } else {
      window.localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage errors
  }
}

function buildGeminiPrompt(snapshot: SevenDayNutritionSnapshot): string {
  const unit = snapshot.energyUnit;
  const compactSummary = {
    ...(snapshot.displayName ? { userName: snapshot.displayName } : {}),
    ...(snapshot.tagline ? { personalGoalNote: snapshot.tagline } : {}),
    objective: WEIGHT_GOAL_LABELS[snapshot.weightGoal],
    preferredEnergyUnit: unit,
    daysLoggedLast7Days: snapshot.daysLogged,
    dailyEnergyGoal: formatEnergy(snapshot.dailyGoalKcal, unit),
    averageDailyEnergy: formatEnergy(snapshot.avgCaloriesKcal, unit),
    lowestDayEnergy: formatEnergy(snapshot.minDayKcal, unit),
    highestDayEnergy: formatEnergy(snapshot.maxDayKcal, unit),
    macrosAverageGrams: {
      protein: snapshot.avgProteinG,
      carbs: snapshot.avgCarbsG,
      fat: snapshot.avgFatG,
    },
    macrosTargetGrams: {
      protein: snapshot.targetProteinG,
      carbs: snapshot.targetCarbsG,
      fat: snapshot.targetFatG,
    },
    mealEnergySharePercent: snapshot.mealSharePct,
    breakfastSkippedDays: snapshot.breakfastSkippedDays,
    sweetenedDrinksLogged: snapshot.sugaryDrinkCount,
    sweetenedDrinksEnergy: formatEnergy(snapshot.sugaryDrinkKcal, unit),
    waterAverageMl: snapshot.avgWaterMl,
    waterGoalMl: snapshot.waterGoalMl,
    frequentFoods: snapshot.topFoods,
    ...(snapshot.weightTrend
      ? {
          bodyWeightTrendLast14Days: {
            startWeightKg: snapshot.weightTrend.startWeightKg,
            latestWeightKg: snapshot.weightTrend.latestWeightKg,
            changeKg: snapshot.weightTrend.deltaKg,
            spanDays: snapshot.weightTrend.spanDays,
            weeklyRateKg: snapshot.weightTrend.weeklyRateKg,
            entriesCount: snapshot.weightTrend.entryCount,
          },
        }
      : {}),
    ...(snapshot.cycleContext
      ? {
          cyclePhaseContext: {
            phase: snapshot.cycleContext.phase,
            cycleDay: snapshot.cycleContext.cycleDay,
            isLateLuteal: snapshot.cycleContext.isLateLuteal,
            daysUntilNextPeriod: snapshot.cycleContext.daysUntilNextPeriod,
            recentSymptoms: snapshot.cycleContext.recentSymptoms,
          },
        }
      : {}),
  };

  return [
    'You are a concise, supportive Apple Health-style nutrition coach analyzing a 7-day nutrition summary and body weight trend.',
    snapshot.displayName
      ? `Address the user warmly by name (${snapshot.displayName}) naturally where appropriate${snapshot.tagline ? ` and keep their personal goal note ("${snapshot.tagline}") in mind` : ''}.`
      : 'Keep the tone concise, personal, and encouraging.',
    `All energy numbers and suggested daily energy adjustments MUST be written strictly in ${unit}.`,
    'If bodyWeightTrendLast14Days is present, factor the scale trend into your calorie adjustment advice for their objective.',
    'If cyclePhaseContext is present and the user is in the Menstrual or Late Luteal phase, gently account for normal temporary water retention (do not flag small scale increases negatively) and offer practical hydration, iron-rich food, or craving-management tips.',
    'Return ONLY valid JSON matching this exact shape:',
    '{"insights":[{"category":"calories|protein|balance|timing|hydration|weight","tone":"positive|opportunity|pattern","title":"Short 3-5 word headline","body":"1-2 concise, practical sentences referencing their real numbers and suggesting realistic local Malaysian/Singaporean food swaps when helpful.","metricTag":"Short badge e.g. 1,650 kcal avg"}]}',
    'Generate 3 or 4 high-impact insights tailored specifically to their objective. Never give medical diagnoses.',
    `Data: ${JSON.stringify(compactSummary)}`,
  ].join('\n');
}

function normalizeGeminiInsights(raw: unknown): NutritionInsight[] {
  const candidateList =
    typeof raw === 'object' &&
    raw !== null &&
    Array.isArray((raw as { insights?: unknown }).insights)
      ? (raw as { insights: unknown[] }).insights
      : Array.isArray(raw)
        ? raw
        : [];

  const normalized: NutritionInsight[] = [];

  candidateList.slice(0, 4).forEach((entry, index) => {
    if (typeof entry !== 'object' || entry === null) return;
    const item = entry as Record<string, unknown>;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    const body = typeof item.body === 'string' ? item.body.trim() : '';
    if (!title || !body) return;

    const category = VALID_CATEGORIES.includes(item.category as InsightCategory)
      ? (item.category as InsightCategory)
      : 'balance';
    const tone = VALID_TONES.includes(item.tone as InsightTone)
      ? (item.tone as InsightTone)
      : 'pattern';
    const metricTag =
      typeof item.metricTag === 'string' && item.metricTag.trim()
        ? item.metricTag.trim().slice(0, 22)
        : undefined;

    normalized.push({
      id: `gemini-${Date.now()}-${index}`,
      category,
      tone,
      title,
      body,
      metricTag,
    });
  });

  return normalized;
}

function stripJsonCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

async function readGoogleErrorMessage(response: Response): Promise<string> {
  try {
    const rawText = await response.text();
    if (rawText.trim()) {
      try {
        const errorJson = JSON.parse(rawText) as GeminiErrorBody;
        if (
          typeof errorJson?.error?.message === 'string' &&
          errorJson.error.message.trim()
        ) {
          return errorJson.error.message.trim();
        }
      } catch {
        return rawText.trim();
      }
    }
  } catch {
    // Ignore body read failures
  }
  return response.statusText || `HTTP ${response.status}`;
}

function isModelNotFoundError(status: number, googleMessage: string): boolean {
  if (status === 404) return true;
  if (status !== 400) return false;
  const lower = googleMessage.toLowerCase();
  if (lower.includes('api key')) return false;
  return (
    lower.includes('model') &&
    (lower.includes('not found') ||
      lower.includes('not supported') ||
      lower.includes('unavailable') ||
      lower.includes('invalid'))
  );
}

function buildFriendlyGeminiError(
  status: number,
  googleMessage: string
): string {
  const lower = googleMessage.toLowerCase();
  const concise =
    googleMessage.length > 160
      ? `${googleMessage.slice(0, 157)}...`
      : googleMessage;

  if (status === 429 || lower.includes('quota') || lower.includes('rate limit')) {
    return 'Gemini Error 429: Rate limit exceeded — wait 1 min';
  }

  if (status === 404) {
    return concise && concise !== 'Not Found'
      ? `Gemini Error 404: ${concise}`
      : 'Gemini Error 404: Model unavailable';
  }

  return `Gemini Error ${status}: ${concise || 'Request failed'}`;
}

function buildFetchFailureError(err: unknown): Error {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return new Error('Offline. Check your internet connection and retry.');
  }

  if (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  ) {
    return new Error('Gemini request timed out after 35s. Please try again.');
  }

  if (err instanceof TypeError) {
    return new Error(
      'Network error reaching Gemini. Check your internet connection and retry.'
    );
  }

  if (err instanceof Error && err.message.trim()) {
    return new Error(`Gemini request failed: ${err.message.trim()}`);
  }

  return new Error('Gemini request failed unexpectedly. Please try again.');
}

async function requestGeminiModel(
  model: string,
  cleanKey: string,
  prompt: string
): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey.trim())}`;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    INSIGHTS_TIMEOUT_MS
  );

  try {
    return await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.45,
          maxOutputTokens: 1500,
          responseMimeType: 'application/json',
        },
      }),
    });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Calls the Gemini REST API (`gemini-3.8-flash` with fallback to
 * `gemini-flash-latest` on HTTP 404 or HTTP 400 model-not-found) with an
 * anonymized 7-day summary. Logs exact Google error messages to the console
 * and throws clear UI-ready errors so callers can fall back gracefully.
 */
export async function fetchGeminiNutritionInsights(
  apiKey: string,
  snapshot: SevenDayNutritionSnapshot
): Promise<NutritionInsight[]> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('No Gemini API key configured.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Offline. Check your internet connection and retry.');
  }

  const prompt = buildGeminiPrompt(snapshot);
  let lastStatus = 0;
  let lastGoogleMessage = 'Unknown Gemini API error.';

  for (let i = 0; i < GEMINI_MODELS.length; i += 1) {
    const model = GEMINI_MODELS[i];
    const hasFallback = i < GEMINI_MODELS.length - 1;

    let response: Response;
    try {
      response = await requestGeminiModel(model, cleanKey, prompt);
    } catch (fetchErr) {
      console.error(`[Gemini AI] Request failed calling ${model}:`, fetchErr);
      throw buildFetchFailureError(fetchErr);
    }

    if (!response.ok) {
      const googleMessage = await readGoogleErrorMessage(response);
      console.error(
        `[Gemini AI] ${model} failed (HTTP ${response.status}): ${googleMessage}`
      );
      lastStatus = response.status;
      lastGoogleMessage = googleMessage;

      if (isModelNotFoundError(response.status, googleMessage) && hasFallback) {
        console.warn(
          `[Gemini AI] Falling back from ${model} to ${GEMINI_MODELS[i + 1]} after HTTP ${response.status}.`
        );
        continue;
      }

      throw new Error(buildFriendlyGeminiError(response.status, googleMessage));
    }

    const data = (await response.json()) as {
      candidates?: {
        content?: {
          parts?: { text?: string; thought?: boolean }[];
        };
      }[];
    };

    const responseParts = data.candidates?.[0]?.content?.parts ?? [];
    const rawText =
      responseParts
        .filter((part) => !part.thought && typeof part.text === 'string')
        .map((part) => part.text ?? '')
        .join('')
        .trim() ||
      responseParts.find((part) => typeof part.text === 'string')?.text?.trim() ||
      '';
    if (!rawText) {
      throw new Error('Empty response from Gemini.');
    }

    const parsed = JSON.parse(stripJsonCodeFences(rawText)) as unknown;
    const insights = normalizeGeminiInsights(parsed);
    if (insights.length === 0) {
      throw new Error('Could not parse insights from Gemini response.');
    }

    return insights;
  }

  throw new Error(buildFriendlyGeminiError(lastStatus || 404, lastGoogleMessage));
}
