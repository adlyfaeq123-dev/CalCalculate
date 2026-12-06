import { roundMacro, safeMacroValue } from '../utils/calories';

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-flash-latest'] as const;
const MAX_IMAGE_DIMENSION = 1024;
const JPEG_QUALITY = 0.75;
const ESTIMATOR_TIMEOUT_MS = 35000;

export type EstimationConfidence = 'high' | 'medium' | 'low';

export interface EstimatedMealItem {
  id: string;
  name: string;
  servingSize: string;
  calories: number; // Always stored internally in kcal
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealEstimationResult {
  items: EstimatedMealItem[];
  confidence: EstimationConfidence;
  note: string;
}

export interface CompressedMealPhoto {
  dataUrl: string;
  base64Data: string;
  mimeType: 'image/jpeg';
  width: number;
  height: number;
  sizeKb: number;
}

interface GeminiErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

/**
 * Resizes and compresses a user-selected or snapped meal photo on an offscreen canvas
 * (max 1024px on the longest side, JPEG quality 0.75) for fast mobile uploads.
 */
export function compressMealImage(file: File): Promise<CompressedMealPhoto> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Invalid image file.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const longest = Math.max(img.width, img.height);
        const scale = longest > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / longest : 1;
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable on this device.'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        const commaIdx = dataUrl.indexOf(',');
        const base64Data = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : '';
        if (!base64Data) {
          reject(new Error('Failed to encode compressed meal photo.'));
          return;
        }

        const sizeKb = Math.max(1, Math.round((base64Data.length * 0.75) / 1024));
        resolve({
          dataUrl,
          base64Data,
          mimeType: 'image/jpeg',
          width: targetWidth,
          height: targetHeight,
          sizeKb,
        });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

function buildEstimatorPrompt(description: string, hasImage: boolean): string {
  const cleanDesc = description.trim();
  const contextLine =
    hasImage && cleanDesc
      ? `The user uploaded a meal photo AND added this description: "${cleanDesc}". Combine both for the most accurate portion and ingredient breakdown.`
      : hasImage
        ? 'Identify every visible food item, side, sauce/gravy, and beverage in this meal photo and estimate realistic portions.'
        : `Estimate the individual food items and drinks in this meal description: "${cleanDesc}".`;

  return [
    'You are an experienced Malaysian and Singaporean nutritionist familiar with MyFCD (Malaysian Food Composition Database) and SG HPB (Singapore Health Promotion Board) serving sizes and local hawker, mamak, kopitiam, and home-cooked dishes.',
    contextLine,
    'Break composite meals into clear individual items (for example, rice, main protein, vegetables/sides, and beverage) whenever helpful so the user can toggle or adjust portions.',
    'IMPORTANT: Always return "calories" strictly as an integer in kilocalories (kcal), NEVER in kJ. Return protein, carbs, and fat in grams (rounded to 1 decimal place).',
    'Return ONLY valid JSON matching this exact schema:',
    '{"items":[{"name":"string","servingSize":"string e.g. 1 plate (220g)","calories":450,"protein":28,"carbs":52,"fat":14}],"confidence":"high|medium|low","note":"Brief 1-sentence note on assumptions or hidden oil/sauce"}',
  ].join('\n');
}

function stripJsonCodeFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

function normalizeEstimationResponse(raw: unknown): MealEstimationResult {
  if (typeof raw !== 'object' || raw === null) {
    throw new Error('Could not parse nutrition estimate from Gemini.');
  }

  const obj = raw as Record<string, unknown>;
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const stamp = Date.now();
  const items: EstimatedMealItem[] = [];

  rawItems.slice(0, 12).forEach((entry, index) => {
    if (typeof entry !== 'object' || entry === null) return;
    const rec = entry as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name.trim() : '';
    if (!name) return;

    const servingSize =
      typeof rec.servingSize === 'string' && rec.servingSize.trim()
        ? rec.servingSize.trim().slice(0, 60)
        : '1 serving';

    const rawCalories = Number(rec.calories);
    const calories = Number.isFinite(rawCalories)
      ? Math.max(0, Math.round(rawCalories))
      : 0;

    items.push({
      id: `ai-est-${stamp}-${index}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.slice(0, 80),
      servingSize,
      calories,
      protein: roundMacro(safeMacroValue(Number(rec.protein))),
      carbs: roundMacro(safeMacroValue(Number(rec.carbs))),
      fat: roundMacro(safeMacroValue(Number(rec.fat))),
    });
  });

  if (items.length === 0) {
    throw new Error(
      'No food items were detected. Try a clearer photo or add a short description.'
    );
  }

  const rawConfidence =
    typeof obj.confidence === 'string' ? obj.confidence.toLowerCase().trim() : '';
  const confidence: EstimationConfidence =
    rawConfidence === 'high' || rawConfidence === 'low'
      ? rawConfidence
      : 'medium';

  const note =
    typeof obj.note === 'string' && obj.note.trim()
      ? obj.note.trim().slice(0, 220)
      : 'Estimated using standard MyFCD / SG HPB portions. Adjust servings if needed.';

  return {
    items,
    confidence,
    note,
  };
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

function buildFriendlyEstimatorError(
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
    return new Error(
      'Gemini request timed out after 35s. Please try again with a smaller photo or shorter description.'
    );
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

async function fetchWithTimeout(
  url: string,
  init: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    ESTIMATOR_TIMEOUT_MS
  );
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Estimates meal items, calories (kcal), and macros from a compressed photo,
 * natural-language description, or both using Gemini Vision/Text.
 */
export async function estimateMealWithGemini(params: {
  apiKey: string;
  description?: string;
  photo?: CompressedMealPhoto | null;
}): Promise<MealEstimationResult> {
  const cleanKey = params.apiKey.trim();
  const description = (params.description ?? '').trim();
  const photo = params.photo ?? null;

  if (!cleanKey) {
    throw new Error('Add a Gemini API key in Profile → AI Coach to use AI Quick-Log.');
  }
  if (!description && !photo) {
    throw new Error('Add a meal photo or type a meal description first.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('AI Quick-Log requires an internet connection.');
  }

  const prompt = buildEstimatorPrompt(description, Boolean(photo));
  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: prompt }];

  if (photo) {
    parts.push({
      inlineData: {
        mimeType: photo.mimeType,
        data: photo.base64Data,
      },
    });
  }

  let lastStatus = 0;
  let lastGoogleMessage = 'Unknown Gemini API error.';

  for (let i = 0; i < GEMINI_MODELS.length; i += 1) {
    const model = GEMINI_MODELS[i];
    const hasFallback = i < GEMINI_MODELS.length - 1;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`;

    let response: Response;
    try {
      response = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
          },
        }),
      });
    } catch (fetchErr) {
      console.error(`[AI Meal Estimator] Request failed calling ${model}:`, fetchErr);
      throw buildFetchFailureError(fetchErr);
    }

    if (!response.ok) {
      const googleMessage = await readGoogleErrorMessage(response);
      console.error(
        `[AI Meal Estimator] ${model} failed (HTTP ${response.status}): ${googleMessage}`
      );
      lastStatus = response.status;
      lastGoogleMessage = googleMessage;

      if (isModelNotFoundError(response.status, googleMessage) && hasFallback) {
        console.warn(
          `[AI Meal Estimator] Falling back from ${model} to ${GEMINI_MODELS[i + 1]} after HTTP ${response.status}.`
        );
        continue;
      }

      throw new Error(buildFriendlyEstimatorError(response.status, googleMessage));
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
      throw new Error('Gemini returned an empty response. Try adding more detail.');
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(stripJsonCodeFences(rawText));
    } catch {
      throw new Error('Could not parse nutrition estimate JSON. Please try again.');
    }

    return normalizeEstimationResponse(parsed);
  }

  throw new Error(
    buildFriendlyEstimatorError(lastStatus || 404, lastGoogleMessage)
  );
}
