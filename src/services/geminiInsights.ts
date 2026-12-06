import {
  WEIGHT_GOAL_LABELS,
  type InsightCategory,
  type InsightTone,
  type NutritionInsight,
  type SevenDayNutritionSnapshot,
} from '../utils/aiInsightsEngine';
import { formatEnergy } from '../utils/energyUtils';

const GEMINI_API_KEY_STORAGE_KEY = 'calcounter_gemini_api_key_v1';
const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.5-flash-lite'] as const;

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
    const errorJson = (await response.json()) as GeminiErrorBody;
    if (typeof errorJson?.error?.message === 'string' && errorJson.error.message.trim()) {
      return errorJson.error.message.trim();
    }
  } catch {
    // Non-JSON error body
  }
  return response.statusText || `HTTP ${response.status}`;
}

function buildFriendlyGeminiError(
  status: number,
  googleMessage: string
): string {
  const lower = googleMessage.toLowerCase();

  if (
    status === 401 ||
    status === 403 ||
    (status === 400 &&
      (lower.includes('api key') || lower.includes('invalid') || lower.includes('permission')))
  ) {
    return 'Invalid Gemini API key. Check your key in Profile → AI Coach.';
  }

  if (status === 404) {
    return 'Gemini model not found (HTTP 404).';
  }

  if (status === 429 || lower.includes('quota') || lower.includes('rate limit')) {
    return 'Gemini rate limit reached (HTTP 429). Try again shortly.';
  }

  const concise =
    googleMessage.length > 90 ? `${googleMessage.slice(0, 87)}...` : googleMessage;
  return `Gemini error (HTTP ${status}): ${concise}`;
}

async function requestGeminiModel(
  model: string,
  cleanKey: string,
  prompt: string
): Promise<Response> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`;

  return fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: 650,
        responseMimeType: 'application/json',
      },
    }),
  });
}

/**
 * Calls the Gemini REST API (`gemini-flash-latest` with fallback to
 * `gemini-3.5-flash-lite` on HTTP 404) with an anonymized 7-day summary.
 * Logs exact Google error messages to the console and throws concise UI-ready
 * errors so callers can fall back gracefully to the On-Device Pattern Engine.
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
    throw new Error('Offline — using On-Device Pattern Engine.');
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
    } catch (networkErr) {
      console.error(`[Gemini AI] Network error calling ${model}:`, networkErr);
      throw new Error('Unable to reach Gemini right now.');
    }

    if (!response.ok) {
      const googleMessage = await readGoogleErrorMessage(response);
      console.error(
        `[Gemini AI] ${model} failed (HTTP ${response.status}): ${googleMessage}`
      );
      lastStatus = response.status;
      lastGoogleMessage = googleMessage;

      if (response.status === 404 && hasFallback) {
        console.warn(
          `[Gemini AI] Falling back from ${model} to ${GEMINI_MODELS[i + 1]} after HTTP 404.`
        );
        continue;
      }

      throw new Error(buildFriendlyGeminiError(response.status, googleMessage));
    }

    const data = (await response.json()) as {
      candidates?: {
        content?: {
          parts?: { text?: string }[];
        };
      }[];
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!rawText.trim()) {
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
