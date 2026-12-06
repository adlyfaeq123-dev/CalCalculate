import type {
  CyclePhase,
  MealsByDate,
  MealType,
  WaterByDate,
  WeightByDate,
  WeightGoal,
} from '../types/nutrition';
import { getMacroTargets, safeMacroValue } from './calories';
import {
  getLastNDaysKeys,
  getTodayDateKey,
  parseLocalDateKey,
} from './dateUtils';
import {
  formatEnergy,
  formatSignedEnergyDelta,
  type EnergyUnit,
} from './energyUtils';
import {
  formatSignedWeightDelta,
  getAiWeightTrendMetrics,
  type AiWeightTrendMetrics,
} from './weightUtils';

export type InsightTone = 'positive' | 'opportunity' | 'pattern';

export type InsightCategory =
  | 'calories'
  | 'protein'
  | 'balance'
  | 'timing'
  | 'hydration'
  | 'weight';

export interface NutritionInsight {
  id: string;
  category: InsightCategory;
  tone: InsightTone;
  title: string;
  body: string;
  metricTag?: string;
}

export interface AiCycleContext {
  phase: CyclePhase;
  cycleDay: number;
  isLateLuteal: boolean;
  daysUntilNextPeriod: number | null;
  recentSymptoms: string[];
}

export interface SevenDayNutritionSnapshot {
  displayName?: string;
  tagline?: string;
  weightGoal: WeightGoal;
  energyUnit: EnergyUnit;
  dailyGoalKcal: number;
  waterGoalMl: number;
  daysLogged: number;
  avgCaloriesKcal: number;
  minDayKcal: number;
  maxDayKcal: number;
  avgProteinG: number;
  avgCarbsG: number;
  avgFatG: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  avgWaterMl: number;
  mealSharePct: Record<MealType, number>;
  breakfastSkippedDays: number;
  sugaryDrinkCount: number;
  sugaryDrinkKcal: number;
  topFoods: string[];
  weightTrend?: AiWeightTrendMetrics;
  cycleContext?: AiCycleContext;
}

export interface InsightsReport {
  source: 'local' | 'gemini';
  generatedAt: number;
  hasEnoughData: boolean;
  daysLogged: number;
  dailyTip: NutritionInsight | null;
  insights: NutritionInsight[];
  snapshot: SevenDayNutritionSnapshot;
}

const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snacks'];

const SUGARY_DRINK_REGEX =
  /(teh tarik|milo|bandung|sirap|bubble|boba|milk tea|kopi ais|teh ais|latte|mocha|cappuccino|soda|cola|sprite|100\s*plus|juice|limau ais|barley|soya|chocolate)/i;
const SUGAR_FREE_REGEX = /(kosong|zero|diet|sugar[\s-]*free|unsweetened|plain)/i;
const FRIED_OR_HEAVY_REGEX =
  /(goreng|karipap|roti canai|fries|nugget|fried|kuih|donut|cake|pastry|murtabak|keropok|prata)/i;

export const WEIGHT_GOAL_LABELS: Record<WeightGoal, string> = {
  lose: 'Lose Weight',
  maintain: 'Maintain',
  gain: 'Gain Weight',
};

export function getNextWeightGoal(current: WeightGoal): WeightGoal {
  if (current === 'lose') return 'maintain';
  if (current === 'maintain') return 'gain';
  return 'lose';
}

interface AnalyzeInput {
  mealsByDate: MealsByDate;
  waterByDate: WaterByDate;
  weightByDate?: WeightByDate;
  cycleContext?: AiCycleContext;
  dailyGoal: number;
  waterGoal: number;
  weightGoal: WeightGoal;
  energyUnit: EnergyUnit;
  displayName?: string;
  tagline?: string;
  todayDateKey?: string;
}

/**
 * Analyzes the last 7 days of meal and hydration logs (plus 7–14 day body weight trend
 * and optional cycle phase context) locally and returns 3–4 objective-aware insights.
 */
export function analyzeNutritionPatterns({
  mealsByDate,
  waterByDate,
  weightByDate,
  cycleContext,
  dailyGoal,
  waterGoal,
  weightGoal,
  energyUnit,
  displayName,
  tagline,
  todayDateKey = getTodayDateKey(),
}: AnalyzeInput): InsightsReport {
  const dateKeys = getLastNDaysKeys(todayDateKey, 7);
  const macroTargets = getMacroTargets(dailyGoal);

  let daysLogged = 0;
  let totalKcal = 0;
  let totalProtein = 0;
  let totalCarbs = 0;
  let totalFat = 0;
  let minDayKcal = Infinity;
  let maxDayKcal = 0;

  let weekdayKcalSum = 0;
  let weekdayCount = 0;
  let weekendKcalSum = 0;
  let weekendCount = 0;

  let overGoalDays = 0;
  let severeUnderDays = 0;
  let underSurplusDays = 0;
  let breakfastSkippedDays = 0;

  const mealKcalTotals: Record<MealType, number> = {
    breakfast: 0,
    lunch: 0,
    dinner: 0,
    snacks: 0,
  };

  let sugaryDrinkCount = 0;
  let sugaryDrinkKcal = 0;
  const sugaryDrinkNames = new Set<string>();

  let friedItemCount = 0;
  const foodFrequency = new Map<string, number>();

  let waterSumOnActiveDays = 0;
  let waterTrackedDays = 0;

  for (const key of dateKeys) {
    const dayWater = waterByDate[key] ?? 0;
    if (dayWater > 0) {
      waterSumOnActiveDays += dayWater;
      waterTrackedDays += 1;
    }

    const dayMeals = mealsByDate[key];
    if (!dayMeals) continue;

    let dayKcal = 0;
    let dayProtein = 0;
    let dayCarbs = 0;
    let dayFat = 0;
    let dayItemCount = 0;

    for (const mealType of MEAL_TYPES) {
      const items = dayMeals[mealType] ?? [];
      for (const item of items) {
        const itemKcal = Math.max(0, safeMacroValue(item.calories));
        dayKcal += itemKcal;
        dayProtein += safeMacroValue(item.protein);
        dayCarbs += safeMacroValue(item.carbs);
        dayFat += safeMacroValue(item.fat);
        mealKcalTotals[mealType] += itemKcal;
        dayItemCount += 1;

        const cleanName = item.name.trim();
        if (cleanName) {
          foodFrequency.set(cleanName, (foodFrequency.get(cleanName) ?? 0) + 1);
        }

        if (
          SUGARY_DRINK_REGEX.test(cleanName) &&
          !SUGAR_FREE_REGEX.test(cleanName) &&
          itemKcal >= 45
        ) {
          sugaryDrinkCount += 1;
          sugaryDrinkKcal += itemKcal;
          sugaryDrinkNames.add(cleanName);
        }

        if (FRIED_OR_HEAVY_REGEX.test(cleanName)) {
          friedItemCount += 1;
        }
      }
    }

    if (dayItemCount === 0) continue;

    daysLogged += 1;
    totalKcal += dayKcal;
    totalProtein += dayProtein;
    totalCarbs += dayCarbs;
    totalFat += dayFat;
    minDayKcal = Math.min(minDayKcal, dayKcal);
    maxDayKcal = Math.max(maxDayKcal, dayKcal);

    if (dayKcal > dailyGoal * 1.05) {
      overGoalDays += 1;
    }
    if (dayKcal < dailyGoal - 400) {
      severeUnderDays += 1;
    }
    if (dayKcal < dailyGoal - 150) {
      underSurplusDays += 1;
    }
    if ((dayMeals.breakfast?.length ?? 0) === 0) {
      breakfastSkippedDays += 1;
    }

    const dow = parseLocalDateKey(key).getDay(); // 0 Sun, 6 Sat
    if (dow === 0 || dow === 6) {
      weekendKcalSum += dayKcal;
      weekendCount += 1;
    } else {
      weekdayKcalSum += dayKcal;
      weekdayCount += 1;
    }
  }

  const avgKcal = daysLogged > 0 ? Math.round(totalKcal / daysLogged) : 0;
  const avgProtein = daysLogged > 0 ? Math.round(totalProtein / daysLogged) : 0;
  const avgCarbs = daysLogged > 0 ? Math.round(totalCarbs / daysLogged) : 0;
  const avgFat = daysLogged > 0 ? Math.round(totalFat / daysLogged) : 0;

  // Water average over logged days (if user logged meals without water, count them so low hydration surfaces)
  const waterDenominator = Math.max(daysLogged, waterTrackedDays, 1);
  const avgWaterMl = Math.round(waterSumOnActiveDays / waterDenominator);

  const safeTotalKcal = Math.max(totalKcal, 1);
  const mealSharePct: Record<MealType, number> = {
    breakfast: Math.round((mealKcalTotals.breakfast / safeTotalKcal) * 100),
    lunch: Math.round((mealKcalTotals.lunch / safeTotalKcal) * 100),
    dinner: Math.round((mealKcalTotals.dinner / safeTotalKcal) * 100),
    snacks: Math.round((mealKcalTotals.snacks / safeTotalKcal) * 100),
  };

  const topFoods = Array.from(foodFrequency.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name]) => name);

  const cleanName =
    displayName &&
    displayName.trim().length > 0 &&
    displayName.trim().toLowerCase() !== 'user'
      ? displayName.trim()
      : undefined;
  const cleanTagline =
    tagline && tagline.trim().length > 0 ? tagline.trim() : undefined;

  const weightTrend = weightByDate
    ? getAiWeightTrendMetrics(weightByDate, todayDateKey)
    : null;

  const snapshot: SevenDayNutritionSnapshot = {
    ...(cleanName ? { displayName: cleanName } : {}),
    ...(cleanTagline ? { tagline: cleanTagline } : {}),
    weightGoal,
    energyUnit,
    dailyGoalKcal: dailyGoal,
    waterGoalMl: waterGoal,
    daysLogged,
    avgCaloriesKcal: avgKcal,
    minDayKcal: Number.isFinite(minDayKcal) ? Math.round(minDayKcal) : 0,
    maxDayKcal: Math.round(maxDayKcal),
    avgProteinG: avgProtein,
    avgCarbsG: avgCarbs,
    avgFatG: avgFat,
    targetProteinG: macroTargets.protein,
    targetCarbsG: macroTargets.carbs,
    targetFatG: macroTargets.fat,
    avgWaterMl,
    mealSharePct,
    breakfastSkippedDays,
    sugaryDrinkCount,
    sugaryDrinkKcal: Math.round(sugaryDrinkKcal),
    topFoods,
    ...(weightTrend ? { weightTrend } : {}),
    ...(cycleContext ? { cycleContext } : {}),
  };

  // Empty / New User State: fewer than 2 logged days
  if (daysLogged < 2) {
    return {
      source: 'local',
      generatedAt: Date.now(),
      hasEnoughData: false,
      daysLogged,
      dailyTip: null,
      insights: [],
      snapshot,
    };
  }

  // 1. Objective-Aware Calorie Alignment
  const calorieInsight = buildCalorieInsight({
    weightGoal,
    avgKcal,
    dailyGoal,
    daysLogged,
    overGoalDays,
    severeUnderDays,
    underSurplusDays,
    minDayKcal: snapshot.minDayKcal,
    maxDayKcal: snapshot.maxDayKcal,
    weekdayAvg: weekdayCount > 0 ? Math.round(weekdayKcalSum / weekdayCount) : 0,
    weekendAvg: weekendCount > 0 ? Math.round(weekendKcalSum / weekendCount) : 0,
    hasWeekendComparison: weekdayCount > 0 && weekendCount > 0,
    energyUnit,
  });

  // 2. Macro Balance: Protein Check
  const proteinRatio = macroTargets.protein > 0 ? avgProtein / macroTargets.protein : 1;
  let proteinInsight: NutritionInsight;
  if (proteinRatio < 0.85) {
    const gap = Math.max(1, macroTargets.protein - avgProtein);
    if (weightGoal === 'lose') {
      proteinInsight = {
        id: 'local-protein-low-lose',
        category: 'protein',
        tone: 'opportunity',
        title: 'Boost Protein to Protect Muscle',
        body: `You average ${avgProtein}g protein/day (${gap}g below your ${macroTargets.protein}g target). Add Telur Rebus, Ayam Bakar, or Steamed Chicken Breast to stay fuller in a deficit.`,
        metricTag: `${avgProtein}g / ${macroTargets.protein}g`,
      };
    } else if (weightGoal === 'gain') {
      proteinInsight = {
        id: 'local-protein-low-gain',
        category: 'protein',
        tone: 'opportunity',
        title: 'Raise Protein for Lean Gain',
        body: `Protein averages ${avgProtein}g/day vs your ${macroTargets.protein}g target. Pairing meals with Steamed Chicken Breast, Soft-Boiled Eggs, or Ikan Kembung Bakar supports lean mass.`,
        metricTag: `${avgProtein}g / ${macroTargets.protein}g`,
      };
    } else {
      proteinInsight = {
        id: 'local-protein-low-maintain',
        category: 'protein',
        tone: 'opportunity',
        title: 'Slightly Below Protein Target',
        body: `Averaging ${avgProtein}g protein/day (${macroTargets.protein}g target). Adding Telur Rebus or a lean chicken side helps keep energy and appetite steady.`,
        metricTag: `${avgProtein}g / ${macroTargets.protein}g`,
      };
    }
  } else {
    proteinInsight = {
      id: 'local-protein-strong',
      category: 'protein',
      tone: 'positive',
      title: 'Strong Protein Consistency',
      body: `You are averaging ${avgProtein}g protein/day (${Math.round(proteinRatio * 100)}% of target), which supports recovery, fullness, and your ${WEIGHT_GOAL_LABELS[weightGoal].toLowerCase()} goal.`,
      metricTag: `${avgProtein}g / day`,
    };
  }

  // 3. Secondary Candidate Insights (Quality / Timing / Hydration)
  const secondaryCandidates: { priority: number; insight: NutritionInsight }[] = [];

  // 3a. Sugary Drinks or Fat-Heavy Quality Check
  const fatCaloriePct =
    avgKcal > 0 ? Math.round(((avgFat * 9) / avgKcal) * 100) : 0;

  if (sugaryDrinkCount >= 2) {
    const sampleDrinks = Array.from(sugaryDrinkNames).slice(0, 2).join(' & ');
    secondaryCandidates.push({
      priority: weightGoal === 'lose' ? 95 : 82,
      insight: {
        id: 'local-sugary-drinks',
        category: 'balance',
        tone: 'opportunity',
        title: 'Easy Swap on Sweetened Drinks',
        body: `${sugaryDrinkCount} sweetened drinks (${sampleDrinks || 'sweet beverages'}) added ${formatEnergy(sugaryDrinkKcal, energyUnit)} this week. Switching to Kopi O Kosong, Air Kosong, or Coke Zero trims effortless energy.`,
        metricTag: `${formatEnergy(sugaryDrinkKcal, energyUnit)}`,
      },
    });
  } else if (fatCaloriePct > 36 || friedItemCount >= 3) {
    secondaryCandidates.push({
      priority: 74,
      insight: {
        id: 'local-fat-balance',
        category: 'balance',
        tone: 'pattern',
        title: 'High Fat-Dense Meal Share',
        body: `Fats contribute ~${fatCaloriePct}% of your daily intake across fried dishes or kuih. Balancing with Bihun Sup Ayam, Ayam Bakar, or Yong Tau Foo lightens energy density.`,
        metricTag: `${fatCaloriePct}% from fat`,
      },
    });
  }

  // 3b. Meal Timing: Snack-heavy or Skipped Breakfast
  if (mealSharePct.snacks >= 35) {
    secondaryCandidates.push({
      priority: 86,
      insight: {
        id: 'local-snack-heavy',
        category: 'timing',
        tone: 'pattern',
        title: 'Snack-Heavy Calorie Pattern',
        body: `Snacks make up ${mealSharePct.snacks}% of your logged intake. Moving part of that energy into protein-rich lunch or dinner meals helps stabilize hunger.`,
        metricTag: `${mealSharePct.snacks}% snacks`,
      },
    });
  } else if (
    breakfastSkippedDays >= 2 &&
    breakfastSkippedDays / daysLogged >= 0.5
  ) {
    secondaryCandidates.push({
      priority: 78,
      insight: {
        id: 'local-skipped-breakfast',
        category: 'timing',
        tone: 'pattern',
        title: 'Breakfast Often Skipped',
        body: `You skipped breakfast on ${breakfastSkippedDays} of ${daysLogged} logged days. A light starter like Soft-Boiled Eggs or fruit can help prevent late-day spikes.`,
        metricTag: `${breakfastSkippedDays}/${daysLogged} skipped`,
      },
    });
  }

  // 3c. Hydration Pattern
  const hydrationRatio = waterGoal > 0 ? avgWaterMl / waterGoal : 1;
  if (hydrationRatio < 0.75) {
    secondaryCandidates.push({
      priority: 80,
      insight: {
        id: 'local-hydration-low',
        category: 'hydration',
        tone: 'opportunity',
        title: 'Hydration Trailing Goal',
        body: `Your 7-day water average is ${avgWaterMl.toLocaleString('en-US')} ml vs your ${waterGoal.toLocaleString('en-US')} ml target. Try logging one 500 ml bottle before lunch and another mid-afternoon.`,
        metricTag: `${avgWaterMl.toLocaleString('en-US')} ml avg`,
      },
    });
  } else if (waterTrackedDays > 0 && hydrationRatio >= 0.9) {
    secondaryCandidates.push({
      priority: 60,
      insight: {
        id: 'local-hydration-good',
        category: 'hydration',
        tone: 'positive',
        title: 'Hydration On Track',
        body: `You are averaging ${avgWaterMl.toLocaleString('en-US')} ml of water per day—right near your ${waterGoal.toLocaleString('en-US')} ml target, which supports focus and appetite control.`,
        metricTag: `${avgWaterMl.toLocaleString('en-US')} ml avg`,
      },
    });
  }

  // 3d. Body Weight Trend Analysis (7–14 day window)
  if (weightTrend) {
    const weightCandidate = buildWeightTrendInsight({
      weightTrend,
      weightGoal,
      avgKcal,
      dailyGoal,
      energyUnit,
      cycleContext,
    });
    if (weightCandidate) {
      secondaryCandidates.push(weightCandidate);
    }
  }

  // Optional supportive nutrition tip for Menstrual or Late Luteal cycle phases
  if (cycleContext) {
    const cycleCandidate = buildCycleNutritionInsight(cycleContext);
    if (cycleCandidate) {
      secondaryCandidates.push(cycleCandidate);
    }
  }

  // Sort secondary candidates by priority and take up to 2 (for 3–4 total cards)
  secondaryCandidates.sort((a, b) => b.priority - a.priority);
  const selectedSecondary = secondaryCandidates
    .slice(0, 2)
    .map((item) => item.insight);

  const insights: NutritionInsight[] = [
    calorieInsight,
    proteinInsight,
    ...selectedSecondary,
  ];

  // Pick single most actionable tip for Summary's Daily Insight pill
  const dailyTip =
    insights.find((item) => item.tone === 'opportunity') ??
    insights.find((item) => item.tone === 'pattern') ??
    insights[0] ??
    null;

  return {
    source: 'local',
    generatedAt: Date.now(),
    hasEnoughData: true,
    daysLogged,
    dailyTip,
    insights,
    snapshot,
  };
}

function buildCalorieInsight(params: {
  weightGoal: WeightGoal;
  avgKcal: number;
  dailyGoal: number;
  daysLogged: number;
  overGoalDays: number;
  severeUnderDays: number;
  underSurplusDays: number;
  minDayKcal: number;
  maxDayKcal: number;
  weekdayAvg: number;
  weekendAvg: number;
  hasWeekendComparison: boolean;
  energyUnit: EnergyUnit;
}): NutritionInsight {
  const {
    weightGoal,
    avgKcal,
    dailyGoal,
    daysLogged,
    overGoalDays,
    severeUnderDays,
    underSurplusDays,
    minDayKcal,
    maxDayKcal,
    weekdayAvg,
    weekendAvg,
    hasWeekendComparison,
    energyUnit,
  } = params;

  const diff = avgKcal - dailyGoal;

  if (weightGoal === 'lose') {
    if (avgKcal < dailyGoal - 400 || severeUnderDays >= 2) {
      const underBy = Math.max(0, dailyGoal - avgKcal);
      return {
        id: 'local-cal-lose-steep',
        category: 'calories',
        tone: 'opportunity',
        title: 'Deficit May Be Too Steep',
        body: `Your average is ${formatEnergy(underBy, energyUnit)} below your ${formatEnergy(dailyGoal, energyUnit)} goal, which can trigger fatigue or rebound cravings. Aim closer to your daily target.`,
        metricTag: `${formatEnergy(avgKcal, energyUnit)} avg`,
      };
    }

    if (
      hasWeekendComparison &&
      weekendAvg > weekdayAvg + 250 &&
      weekendAvg > dailyGoal
    ) {
      return {
        id: 'local-cal-lose-weekend',
        category: 'calories',
        tone: 'pattern',
        title: 'Weekend Intake Spike',
        body: `Weekends average ${formatEnergy(weekendAvg - weekdayAvg, energyUnit)} more than weekdays (${formatEnergy(weekendAvg, energyUnit)} vs ${formatEnergy(weekdayAvg, energyUnit)}). Pre-planning one light meal keeps your deficit steady.`,
        metricTag: `+${formatEnergy(weekendAvg - weekdayAvg, energyUnit)} wknd`,
      };
    }

    if (diff > 100 || overGoalDays >= Math.ceil(daysLogged / 2)) {
      return {
        id: 'local-cal-lose-over',
        category: 'calories',
        tone: 'opportunity',
        title: 'Slightly Above Deficit Target',
        body: `You exceeded your ${formatEnergy(dailyGoal, energyUnit)} goal on ${overGoalDays} of ${daysLogged} logged days (avg ${formatEnergy(avgKcal, energyUnit)}). Trimming one snack or sweet drink restores your deficit.`,
        metricTag: `${overGoalDays}/${daysLogged} over`,
      };
    }

    return {
      id: 'local-cal-lose-ontrack',
      category: 'calories',
      tone: 'positive',
      title: 'Steady Calorie Deficit',
      body: `Averaging ${formatEnergy(avgKcal, energyUnit)}/day against your ${formatEnergy(dailyGoal, energyUnit)} goal across ${daysLogged} days—a sustainable fat-loss pace.`,
      metricTag: `${formatEnergy(avgKcal, energyUnit)} avg`,
    };
  }

  if (weightGoal === 'gain') {
    if (avgKcal < dailyGoal - 120 || underSurplusDays >= Math.ceil(daysLogged / 2)) {
      const shortBy = Math.max(0, dailyGoal - avgKcal);
      return {
        id: 'local-cal-gain-under',
        category: 'calories',
        tone: 'opportunity',
        title: 'Surplus Falling Short',
        body: `You averaged ${formatEnergy(shortBy, energyUnit)} below your ${formatEnergy(dailyGoal, energyUnit)} gain target (${underSurplusDays} under-target days). Adding a hearty snack or extra rice portion helps hit surplus.`,
        metricTag: `-${formatEnergy(shortBy, energyUnit)} avg`,
      };
    }

    return {
      id: 'local-cal-gain-ontrack',
      category: 'calories',
      tone: 'positive',
      title: 'Consistent Surplus Pace',
      body: `Averaging ${formatEnergy(avgKcal, energyUnit)}/day keeps you right on your ${formatEnergy(dailyGoal, energyUnit)} target for steady weight gain.`,
      metricTag: `${formatEnergy(avgKcal, energyUnit)} avg`,
    };
  }

  // Maintain
  const spread = Math.max(0, maxDayKcal - minDayKcal);
  if (spread >= 550) {
    return {
      id: 'local-cal-maintain-swing',
      category: 'calories',
      tone: 'pattern',
      title: 'Wide Day-to-Day Swings',
      body: `Intake varied by ${formatEnergy(spread, energyUnit)} between your lowest (${formatEnergy(minDayKcal, energyUnit)}) and highest (${formatEnergy(maxDayKcal, energyUnit)}) days. More even portions smooth out energy levels.`,
      metricTag: `${formatEnergy(spread, energyUnit)} range`,
    };
  }

  if (Math.abs(diff) <= 150) {
    return {
      id: 'local-cal-maintain-ontrack',
      category: 'calories',
      tone: 'positive',
      title: 'Consistent Maintenance',
      body: `Your 7-day average of ${formatEnergy(avgKcal, energyUnit)} stays tightly aligned with your ${formatEnergy(dailyGoal, energyUnit)} maintenance goal.`,
      metricTag: `${formatEnergy(avgKcal, energyUnit)} avg`,
    };
  }

  return {
    id: 'local-cal-maintain-drift',
    category: 'calories',
    tone: 'opportunity',
    title:
      diff > 0 ? 'Trending Above Maintenance' : 'Trending Below Maintenance',
    body: `Your 7-day average (${formatEnergy(avgKcal, energyUnit)}) is ${formatEnergy(Math.abs(diff), energyUnit)} ${diff > 0 ? 'above' : 'below'} your ${formatEnergy(dailyGoal, energyUnit)} goal. Adjust one daily portion to stay balanced.`,
    metricTag: `${diff > 0 ? '+' : '-'}${formatEnergy(Math.abs(diff), energyUnit)}`,
  };
}

function buildWeightTrendInsight(params: {
  weightTrend: AiWeightTrendMetrics;
  weightGoal: WeightGoal;
  avgKcal: number;
  dailyGoal: number;
  energyUnit: EnergyUnit;
  cycleContext?: AiCycleContext;
}): { priority: number; insight: NutritionInsight } | null {
  const { weightTrend, weightGoal, avgKcal, dailyGoal, energyUnit, cycleContext } =
    params;
  const { deltaKg, weeklyRateKg, spanDays, latestWeightKg } = weightTrend;
  const deltaTag = formatSignedWeightDelta(deltaKg);
  const hittingCalorieGoal = avgKcal <= dailyGoal * 1.05;
  const isRetentionPhase = Boolean(
    cycleContext &&
      (cycleContext.phase === 'Menstrual' || cycleContext.isLateLuteal)
  );

  // During Menstrual or Late Luteal phases, gently reassure on normal temporary water retention
  if (
    isRetentionPhase &&
    (weightGoal === 'lose' || weightGoal === 'maintain') &&
    deltaKg > -0.1 &&
    deltaKg <= 1.5
  ) {
    const phaseName =
      cycleContext?.phase === 'Menstrual' ? 'Menstrual' : 'Late Luteal';
    return {
      priority: 95,
      insight: {
        id: 'local-weight-cycle-retention',
        category: 'weight',
        tone: 'pattern',
        title: 'Normal Cycle Water Retention',
        body: `Your scale is ${deltaKg > 0.1 ? `up ${deltaTag}` : 'holding steady'} during your ${phaseName} phase (Day ${cycleContext?.cycleDay}). Temporary 0.5–1.5 kg fluid shifts are completely normal—stay steady with your ${formatEnergy(dailyGoal, energyUnit)} target and hydration.`,
        metricTag: `${phaseName} · ${deltaTag}`,
      },
    };
  }

  if (weightGoal === 'lose') {
    if (spanDays >= 3 && weeklyRateKg < -1.0) {
      const bump = formatSignedEnergyDelta(150, energyUnit);
      return {
        priority: 98,
        insight: {
          id: 'local-weight-lose-fast',
          category: 'weight',
          tone: 'opportunity',
          title: 'Weight Dropping Very Quickly',
          body: `Scale weight is trending at ${formatSignedWeightDelta(weeklyRateKg)}/wk (${deltaTag} over ${spanDays}d). Your deficit may be too aggressive—consider easing up by ${bump} to protect energy and muscle.`,
          metricTag: `${formatSignedWeightDelta(weeklyRateKg)}/wk`,
        },
      };
    }

    if (spanDays >= 6 && deltaKg >= -0.1 && hittingCalorieGoal) {
      const trim = formatSignedEnergyDelta(-150, energyUnit);
      return {
        priority: 96,
        insight: {
          id: 'local-weight-lose-plateau',
          category: 'weight',
          tone: 'opportunity',
          title: 'Weight Plateau Detected',
          body: `Weight is ${deltaKg > 0.1 ? `up ${deltaTag}` : 'holding flat'} over ${spanDays} days despite staying near your ${formatEnergy(dailyGoal, energyUnit)} target. Consider tightening your daily goal by ${trim}.`,
          metricTag: `${deltaTag} · ${spanDays}d`,
        },
      };
    }

    if (deltaKg <= -0.2) {
      return {
        priority: 88,
        insight: {
          id: 'local-weight-lose-ontrack',
          category: 'weight',
          tone: 'positive',
          title: 'Weight Moving Down Steadily',
          body: `You are down ${formatSignedWeightDelta(deltaKg)} over ${spanDays} days (now ${latestWeightKg.toFixed(1)} kg)—right in a healthy, sustainable fat-loss pace.`,
          metricTag: deltaTag,
        },
      };
    }

    return null;
  }

  if (weightGoal === 'gain') {
    if (spanDays >= 6 && deltaKg <= 0.1) {
      const boost = formatSignedEnergyDelta(150, energyUnit);
      return {
        priority: 96,
        insight: {
          id: 'local-weight-gain-flat',
          category: 'weight',
          tone: 'opportunity',
          title: 'Scale Weight Holding Flat',
          body: `Weight has changed ${deltaTag} over ${spanDays} days (now ${latestWeightKg.toFixed(1)} kg). Consider increasing your daily target by ${boost} to support steady lean gain.`,
          metricTag: `${deltaTag} · ${spanDays}d`,
        },
      };
    }

    if (deltaKg >= 0.2) {
      return {
        priority: 88,
        insight: {
          id: 'local-weight-gain-ontrack',
          category: 'weight',
          tone: 'positive',
          title: 'Steady Weight Gain Trend',
          body: `You are up ${deltaTag} over ${spanDays} days (now ${latestWeightKg.toFixed(1)} kg), aligning well with your lean gain target.`,
          metricTag: deltaTag,
        },
      };
    }

    return null;
  }

  // Maintain
  if (Math.abs(deltaKg) <= 0.5) {
    return {
      priority: 86,
      insight: {
        id: 'local-weight-maintain-steady',
        category: 'weight',
        tone: 'positive',
        title: 'Weight Holding Steady',
        body: `Your scale weight stayed within ±0.5 kg (${deltaTag} over ${spanDays} days, currently ${latestWeightKg.toFixed(1)} kg)—great maintenance stability.`,
        metricTag: deltaTag,
      },
    };
  }

  const nudge = formatSignedEnergyDelta(deltaKg > 0 ? -150 : 150, energyUnit);
  return {
    priority: 92,
    insight: {
      id: 'local-weight-maintain-drift',
      category: 'weight',
      tone: 'pattern',
      title: deltaKg > 0 ? 'Upward Weight Drift' : 'Downward Weight Drift',
      body: `Weight shifted ${deltaTag} over ${spanDays} days (now ${latestWeightKg.toFixed(1)} kg). A gentle ${nudge} daily adjustment helps stabilize maintenance.`,
      metricTag: `${deltaTag} · ${spanDays}d`,
    },
  };
}

function buildCycleNutritionInsight(
  cycleContext: AiCycleContext
): { priority: number; insight: NutritionInsight } | null {
  if (cycleContext.phase === 'Menstrual') {
    const hasFatigueOrCramps = cycleContext.recentSymptoms.some(
      (s) => s === 'Fatigue' || s === 'Cramps'
    );
    return {
      priority: 91,
      insight: {
        id: 'local-cycle-menstrual-tip',
        category: 'hydration',
        tone: 'pattern',
        title: hasFatigueOrCramps
          ? 'Iron & Hydration Support'
          : 'Nourish Your Menstrual Phase',
        body: 'Pair iron-rich foods (spinach, lean beef, eggs, or tofu) with vitamin C and warm water to replenish energy and ease bloating during your period.',
        metricTag: `Cycle Day ${cycleContext.cycleDay}`,
      },
    };
  }

  if (cycleContext.isLateLuteal) {
    return {
      priority: 90,
      insight: {
        id: 'local-cycle-luteal-tip',
        category: 'balance',
        tone: 'pattern',
        title: 'Smart Late-Luteal Craving Swaps',
        body: 'Appetite and cravings naturally rise right before your period. Anchor snacks with protein, fiber, and magnesium (dark chocolate, yogurt, or nuts) alongside extra water.',
        metricTag: `Cycle Day ${cycleContext.cycleDay}`,
      },
    };
  }

  return null;
}
