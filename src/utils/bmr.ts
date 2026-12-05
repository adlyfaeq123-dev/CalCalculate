import type {
  ActivityLevel,
  BmrCalculationResult,
  CalculatorProfile,
  WeightGoal,
} from '../types/nutrition';
import { MAX_DAILY_GOAL } from './storage';

export const SAFE_MIN_RECOMMENDED_GOAL = 1200;

export interface ActivityOption {
  id: ActivityLevel;
  label: string;
  subtitle: string;
  multiplier: number;
}

export const ACTIVITY_OPTIONS: ActivityOption[] = [
  {
    id: 'sedentary',
    label: 'Sedentary',
    subtitle: 'Desk job, little to no exercise',
    multiplier: 1.2,
  },
  {
    id: 'light',
    label: 'Lightly Active',
    subtitle: 'Light exercise 1–3 days/week',
    multiplier: 1.375,
  },
  {
    id: 'moderate',
    label: 'Moderately Active',
    subtitle: 'Moderate exercise 3–5 days/week',
    multiplier: 1.55,
  },
  {
    id: 'very',
    label: 'Very Active',
    subtitle: 'Hard exercise 6–7 days/week',
    multiplier: 1.725,
  },
  {
    id: 'extra',
    label: 'Extra Active',
    subtitle: 'Physical job or intense daily training',
    multiplier: 1.9,
  },
];

export interface WeightGoalOption {
  id: WeightGoal;
  label: string;
  deltaLabel: string;
  offset: number;
}

export const WEIGHT_GOAL_OPTIONS: WeightGoalOption[] = [
  {
    id: 'lose',
    label: 'Lose Weight',
    deltaLabel: '-500 kcal',
    offset: -500,
  },
  {
    id: 'maintain',
    label: 'Maintain',
    deltaLabel: 'TDEE',
    offset: 0,
  },
  {
    id: 'gain',
    label: 'Gain Weight',
    deltaLabel: '+300 kcal',
    offset: 300,
  },
];

export const DEFAULT_CALCULATOR_PROFILE: CalculatorProfile = {
  sex: 'male',
  age: '28',
  weight: '70',
  height: '172',
  activityLevel: 'moderate',
  weightGoal: 'maintain',
};

const ACTIVITY_MULTIPLIER_MAP: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very: 1.725,
  extra: 1.9,
};

const GOAL_OFFSET_MAP: Record<WeightGoal, number> = {
  lose: -500,
  maintain: 0,
  gain: 300,
};

export function calculateBmrAndTdee(
  profile: CalculatorProfile
): BmrCalculationResult {
  const age = Number.parseFloat(profile.age);
  const weight = Number.parseFloat(profile.weight);
  const height = Number.parseFloat(profile.height);

  if (
    !profile.age.trim() ||
    !profile.weight.trim() ||
    !profile.height.trim() ||
    !Number.isFinite(age) ||
    !Number.isFinite(weight) ||
    !Number.isFinite(height)
  ) {
    return {
      isValid: false,
      bmr: 0,
      tdee: 0,
      recommendedGoal: 0,
      floorTriggered: false,
      errorMessage: 'Enter age, weight, and height to calculate.',
    };
  }

  if (age < 10 || age > 120) {
    return {
      isValid: false,
      bmr: 0,
      tdee: 0,
      recommendedGoal: 0,
      floorTriggered: false,
      errorMessage: 'Age should be between 10 and 120 yrs.',
    };
  }

  if (weight < 25 || weight > 300) {
    return {
      isValid: false,
      bmr: 0,
      tdee: 0,
      recommendedGoal: 0,
      floorTriggered: false,
      errorMessage: 'Weight should be between 25 and 300 kg.',
    };
  }

  if (height < 100 || height > 250) {
    return {
      isValid: false,
      bmr: 0,
      tdee: 0,
      recommendedGoal: 0,
      floorTriggered: false,
      errorMessage: 'Height should be between 100 and 250 cm.',
    };
  }

  // Mifflin-St Jeor Equation
  const sexConstant = profile.sex === 'male' ? 5 : -161;
  const rawBmr = 10 * weight + 6.25 * height - 5 * age + sexConstant;
  const multiplier = ACTIVITY_MULTIPLIER_MAP[profile.activityLevel] ?? 1.55;
  const rawTdee = rawBmr * multiplier;
  const goalOffset = GOAL_OFFSET_MAP[profile.weightGoal] ?? 0;

  const roundedTarget = Math.round((rawTdee + goalOffset) / 10) * 10;
  const floorTriggered = roundedTarget < SAFE_MIN_RECOMMENDED_GOAL;
  const recommendedGoal = Math.min(
    MAX_DAILY_GOAL,
    Math.max(SAFE_MIN_RECOMMENDED_GOAL, roundedTarget)
  );

  return {
    isValid: true,
    bmr: Math.round(rawBmr),
    tdee: Math.round(rawTdee),
    recommendedGoal,
    floorTriggered,
    errorMessage: null,
  };
}
