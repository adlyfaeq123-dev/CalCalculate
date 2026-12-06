export type TabId = 'summary' | 'diary' | 'cycle' | 'progress' | 'profile';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snacks';

export type CalorieStatus = 'on-track' | 'approaching' | 'exceeded';

export type MyFCDCategory =
  | 'Rice & Noodles'
  | 'Protein'
  | 'Bread & Kuih'
  | 'Beverages'
  | 'Fruits & Sides';

export type FoodCategory = MyFCDCategory | 'Custom' | 'Imported';

export type FoodSource =
  | 'MyFCD'
  | 'SG HPB'
  | 'USDA'
  | 'Custom'
  | 'Imported'
  | 'AI Estimate';

export interface MyFCDFood {
  id: string;
  name: string;
  servingSize: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  category: FoodCategory;
  source: FoodSource;
  isCustom?: boolean;
  isImported?: boolean;
}

export interface RecentFoodEntry {
  foodId: string;
  food: MyFCDFood;
  lastServings: number;
  loggedAt: number;
}

export interface LoggedFoodItem {
  id: string; // Unique log entry ID
  foodId: string; // Reference to MyFCDFood.id
  name: string;
  servingSize: string;
  servings: number; // Multiplier in 0.5 increments (default 1)
  calories: number; // Total calories for logged servings
  protein: number; // Total protein (g) for logged servings
  carbs: number; // Total carbs (g) for logged servings
  fat: number; // Total fat (g) for logged servings
  category: FoodCategory;
  source?: FoodSource;
}

export interface MacroBreakdown {
  protein: number;
  carbs: number;
  fat: number;
}

export interface MacroSummary {
  taken: MacroBreakdown;
  targets: MacroBreakdown;
}

export interface MealSection {
  type: MealType;
  label: string;
  recommendedRange: string;
  items: LoggedFoodItem[];
}

export type DailyMeals = Record<MealType, LoggedFoodItem[]>;

/** Date-keyed meal map keyed by local YYYY-MM-DD strings (e.g. "2026-12-05") */
export type MealsByDate = Record<string, DailyMeals>;

/** Date-keyed water intake map in milliliters (e.g. { "2026-12-05": 1500 }) */
export type WaterByDate = Record<string, number>;

/** Date-keyed body weight map in kilograms rounded to 1 decimal (e.g. { "2026-12-05": 72.4 }) */
export type WeightByDate = Record<string, number>;

export type CycleFlow = 'spotting' | 'light' | 'medium' | 'heavy';

export type CyclePhase = 'Menstrual' | 'Follicular' | 'Ovulation' | 'Luteal';

export interface CycleDayLog {
  isPeriod: boolean;
  flow?: CycleFlow;
  symptoms?: string[];
  mood?: string;
  note?: string;
}

export interface CycleData {
  enabled: boolean;
  averageCycleLength: number;
  averagePeriodLength: number;
  logsByDate: Record<string, CycleDayLog>;
}

export interface CalorieSummary {
  taken: number;
  goal: number;
  remaining: number; // Positive when under goal, negative when over goal
  overBy: number; // 0 when under/at goal, positive when over goal
  percentage: number; // Unclamped percentage (e.g. 110)
  ringProgress: number; // Clamped 0..100 for the circular ring
  status: CalorieStatus;
  macros: MacroSummary;
}

export type BiologicalSex = 'male' | 'female';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'very'
  | 'extra';

export type WeightGoal = 'lose' | 'maintain' | 'gain';

export type AvatarType = 'initials' | 'emoji' | 'photo';

export type AvatarColor =
  | 'blue'
  | 'green'
  | 'orange'
  | 'purple'
  | 'pink'
  | 'teal';

export interface UserProfile {
  displayName: string;
  avatarType: AvatarType;
  avatarValue: string;
  avatarColor: AvatarColor;
  tagline: string;
}

export interface CalculatorProfile {
  sex: BiologicalSex;
  age: string;
  weight: string;
  height: string;
  activityLevel: ActivityLevel;
  weightGoal: WeightGoal;
}

export interface BmrCalculationResult {
  isValid: boolean;
  bmr: number;
  tdee: number;
  recommendedGoal: number;
  floorTriggered: boolean;
  errorMessage: string | null;
}
