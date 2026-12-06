import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  CheckCircle2,
  LayoutGrid,
  Maximize2,
  Monitor,
  Moon,
  Scale,
  Sun,
} from 'lucide-react';
import { CalorieSummaryCard } from './components/dashboard/CalorieSummaryCard';
import { CycleStatusPill } from './components/dashboard/CycleStatusPill';
import { DailyInsightPill } from './components/dashboard/DailyInsightPill';
import { MealsOverview } from './components/dashboard/MealsOverview';
import { WaterTrackerCard } from './components/dashboard/WaterTrackerCard';
import { WidgetDashboard } from './components/dashboard/WidgetDashboard';
import { BottomNav } from './components/layout/BottomNav';
import { MobileShell } from './components/layout/MobileShell';
import { TopHeader } from './components/layout/TopHeader';
import {
  AddFoodSheet,
  type AddFoodSheetView,
} from './components/sheets/AddFoodSheet';
import { AiCoachSheet } from './components/sheets/AiCoachSheet';
import type { ConfirmedAiLogEntry } from './components/sheets/AiQuickLogView';
import { AppleHealthSheet } from './components/sheets/AppleHealthSheet';
import { CloudSyncSheet } from './components/sheets/CloudSyncSheet';
import {
  EditGoalSheet,
  type GoalSheetMode,
} from './components/sheets/EditGoalSheet';
import { EditProfileSheet } from './components/sheets/EditProfileSheet';
import { HealthConnectExportSheet } from './components/sheets/HealthConnectExportSheet';
import { ImportFoodsSheet } from './components/sheets/ImportFoodsSheet';
import { InstallAppSheet } from './components/sheets/InstallAppSheet';
import { LogCycleDaySheet } from './components/sheets/LogCycleDaySheet';
import { LogWeightSheet } from './components/sheets/LogWeightSheet';
import { SyncSetupGuideSheet } from './components/sheets/SyncSetupGuideSheet';
import { CycleTab } from './components/tabs/CycleTab';
import { DiaryTab } from './components/tabs/DiaryTab';
import {
  ProfileTab,
  type FoodDatabaseStats,
} from './components/tabs/ProfileTab';
import { ProgressTab } from './components/tabs/ProgressTab';
import {
  getUnifiedFoodList,
  MYFCD_FOODS,
  SG_HPB_FOODS,
  USDA_FOODS,
} from './data/foodDatabase';
import {
  buildMealSections,
  createEmptyDailyMeals,
  createInitialMealsByDate,
  createLoggedFoodItem,
} from './data/mockDays';
import { useGoogleSheetsSync } from './hooks/useGoogleSheetsSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePwaInstall } from './hooks/usePwaInstall';
import { usePwaUpdate } from './hooks/usePwaUpdate';
import { UpdateBanner } from './components/ui/UpdateBanner';
import {
  getNextTheme,
  useTheme,
  type ThemePreference,
} from './hooks/useTheme';
import {
  fetchGeminiNutritionInsights,
  loadStoredGeminiApiKey,
  saveGeminiApiKey,
} from './services/geminiInsights';
import type { PulledCloudState } from './services/googleSheetsSync';
import type {
  CalculatorProfile,
  CycleData,
  CycleDayLog,
  MealsByDate,
  MealType,
  MyFCDFood,
  RecentFoodEntry,
  TabId,
  UserProfile,
  WaterByDate,
  WeightByDate,
} from './types/nutrition';
import {
  applyAccentToDocument,
  type AppAccentColor,
} from './utils/accentTheme';
import {
  analyzeNutritionPatterns,
  getNextWeightGoal,
  type InsightsReport,
  type NutritionInsight,
} from './utils/aiInsightsEngine';
import { DEFAULT_CALCULATOR_PROFILE } from './utils/bmr';
import {
  getCalorieSummaryFromMeals,
  roundMacro,
  safeMacroValue,
} from './utils/calories';
import { computeCycleSummary } from './utils/cycleUtils';
import {
  clampToTodayDateKey,
  formatDateHeaderMeta,
  getTodayDateKey,
  shiftDateKey,
} from './utils/dateUtils';
import {
  formatEnergy,
  getNextEnergyUnit,
  type EnergyUnit,
} from './utils/energyUtils';
import { hapticSuccess, hapticTap } from './utils/haptics';
import {
  loadStoredSoundEnabled,
  playGoalReached,
  playMealLogged,
  playTap,
  playWaterDrop,
  saveSoundEnabled,
} from './utils/soundEffects';
import { DEFAULT_USER_PROFILE } from './utils/profileUtils';
import { buildWeeklyProgressSummary } from './utils/progress';
import {
  DEFAULT_DAILY_GOAL,
  DEFAULT_WATER_GOAL,
  loadStoredAccentColor,
  loadStoredCalculatorProfile,
  loadStoredCustomFoods,
  loadStoredCycleData,
  loadStoredDailyGoal,
  loadStoredEnergyUnit,
  loadStoredFavoriteFoodIds,
  loadStoredImportedFoods,
  loadStoredMealsByDate,
  loadStoredRecentFoods,
  loadStoredSummaryViewMode,
  loadStoredUserProfile,
  loadStoredWaterByDate,
  loadStoredWaterGoal,
  loadStoredWeightByDate,
  MAX_DAILY_WATER,
  recordRecentFood,
  roundWeightKg,
  saveAccentColor,
  saveCalculatorProfile,
  saveCustomFoods,
  saveCycleData,
  saveDailyGoal,
  saveEnergyUnit,
  saveFavoriteFoodIds,
  saveImportedFoods,
  saveMealsByDate,
  saveRecentFoods,
  saveSummaryViewMode,
  saveUserProfile,
  saveWaterByDate,
  saveWaterGoal,
  saveWeightByDate,
  type SummaryViewMode,
} from './utils/storage';
import { formatWeightKg, getLatestWeightEntry } from './utils/weightUtils';

function getDefaultMealForTimeOfDay(): MealType {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 21) return 'dinner';
  return 'snacks';
}

export default function App() {
  const [todayDate, setTodayDate] = useState<string>(() => getTodayDateKey());
  const { theme, setTheme, resolvedTheme } = useTheme();
  const isOnline = useOnlineStatus();
  const pwaInstall = usePwaInstall();
  const pwaUpdate = usePwaUpdate();

  const [activeTab, setActiveTab] = useState<TabId>('summary');
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);

  // Keep todayDate fresh if the installed PWA remains open past midnight
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const checkDateRollover = () => {
      const latestToday = getTodayDateKey();
      setTodayDate((prevToday) => {
        if (prevToday === latestToday) return prevToday;
        setSelectedDate((prevSelected) =>
          prevSelected === prevToday ? latestToday : prevSelected
        );
        return latestToday;
      });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        checkDateRollover();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () =>
      document.removeEventListener('visibilitychange', handleVisibility);
  }, []);
  const [dateDirection, setDateDirection] = useState<number>(0);
  const [recentlyAddedLogIds, setRecentlyAddedLogIds] = useState<Set<string>>(
    () => new Set()
  );
  const [mealToast, setMealToast] = useState<{
    message: string;
    undo?: {
      dateKey: string;
      addedIdsByMeal: Partial<Record<MealType, string[]>>;
    };
  } | null>(null);
  const recentLogTimerRef = useRef<number | null>(null);
  const mealToastTimerRef = useRef<number | null>(null);
  const handledDeepLinkRef = useRef<boolean>(false);
  const [mealsByDate, setMealsByDate] = useState<MealsByDate>(() =>
    loadStoredMealsByDate(createInitialMealsByDate(todayDate))
  );
  const [waterByDate, setWaterByDate] = useState<WaterByDate>(() =>
    loadStoredWaterByDate()
  );
  const [waterGoal, setWaterGoal] = useState<number>(() =>
    loadStoredWaterGoal(DEFAULT_WATER_GOAL)
  );
  const [weightByDate, setWeightByDate] = useState<WeightByDate>(() =>
    loadStoredWeightByDate()
  );
  const [cycleData, setCycleData] = useState<CycleData>(() =>
    loadStoredCycleData()
  );
  const [isLogCycleOpen, setIsLogCycleOpen] = useState<boolean>(false);
  const [logCycleInitialDate, setLogCycleInitialDate] =
    useState<string>(todayDate);
  const [isLogWeightOpen, setIsLogWeightOpen] = useState<boolean>(false);
  const [logWeightInitialDate, setLogWeightInitialDate] =
    useState<string>(todayDate);
  const [customFoods, setCustomFoods] = useState<MyFCDFood[]>(() =>
    loadStoredCustomFoods()
  );
  const [importedFoods, setImportedFoods] = useState<MyFCDFood[]>(() =>
    loadStoredImportedFoods()
  );
  const [favoriteFoodIds, setFavoriteFoodIds] = useState<string[]>(() =>
    loadStoredFavoriteFoodIds()
  );
  const [recentFoods, setRecentFoods] = useState<RecentFoodEntry[]>(() =>
    loadStoredRecentFoods()
  );
  const [dailyGoal, setDailyGoal] = useState<number>(() =>
    loadStoredDailyGoal(DEFAULT_DAILY_GOAL)
  );
  const [energyUnit, setEnergyUnit] = useState<EnergyUnit>(() =>
    loadStoredEnergyUnit('kcal')
  );
  const [accentColor, setAccentColor] = useState<AppAccentColor>(() =>
    loadStoredAccentColor('blue')
  );
  const [summaryViewMode, setSummaryViewMode] = useState<SummaryViewMode>(() =>
    loadStoredSummaryViewMode('widget')
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadStoredSoundEnabled(true)
  );
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    loadStoredUserProfile(DEFAULT_USER_PROFILE)
  );
  const [calculatorProfile, setCalculatorProfile] = useState<CalculatorProfile>(
    () => loadStoredCalculatorProfile(DEFAULT_CALCULATOR_PROFILE)
  );
  const [isAddSheetOpen, setIsAddSheetOpen] = useState<boolean>(false);
  const [addSheetInitialView, setAddSheetInitialView] =
    useState<AddFoodSheetView>('search');
  const [isEditGoalOpen, setIsEditGoalOpen] = useState<boolean>(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState<boolean>(false);
  const [isImportSheetOpen, setIsImportSheetOpen] = useState<boolean>(false);
  const [isCloudSyncOpen, setIsCloudSyncOpen] = useState<boolean>(false);
  const [isSetupGuideOpen, setIsSetupGuideOpen] = useState<boolean>(false);
  const [isAppleHealthOpen, setIsAppleHealthOpen] = useState<boolean>(false);
  const [isHealthConnectOpen, setIsHealthConnectOpen] =
    useState<boolean>(false);
  const [isInstallSheetOpen, setIsInstallSheetOpen] = useState<boolean>(false);
  const [isAiCoachOpen, setIsAiCoachOpen] = useState<boolean>(false);
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() =>
    loadStoredGeminiApiKey()
  );
  const [geminiOverride, setGeminiOverride] = useState<{
    insights: NutritionInsight[];
    generatedAt: number;
  } | null>(null);
  const [isRefreshingInsights, setIsRefreshingInsights] =
    useState<boolean>(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [dismissedDailyTipDate, setDismissedDailyTipDate] = useState<
    string | null
  >(null);
  const [goalSheetMode, setGoalSheetMode] = useState<GoalSheetMode>('manual');
  const [selectedMeal, setSelectedMeal] = useState<MealType>(() =>
    getDefaultMealForTimeOfDay()
  );
  const [quickToast, setQuickToast] = useState<{
    kind: 'theme' | 'unit' | 'summaryView';
    themeMode?: ThemePreference;
    unit?: EnergyUnit;
    viewMode?: SummaryViewMode;
    visible: boolean;
  } | null>(null);
  const toastFadeTimerRef = useRef<number | null>(null);
  const toastClearTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastFadeTimerRef.current)
        window.clearTimeout(toastFadeTimerRef.current);
      if (toastClearTimerRef.current)
        window.clearTimeout(toastClearTimerRef.current);
      if (recentLogTimerRef.current)
        window.clearTimeout(recentLogTimerRef.current);
      if (mealToastTimerRef.current)
        window.clearTimeout(mealToastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    saveMealsByDate(mealsByDate);
  }, [mealsByDate]);

  useEffect(() => {
    saveWaterByDate(waterByDate);
  }, [waterByDate]);

  useEffect(() => {
    saveWaterGoal(waterGoal);
  }, [waterGoal]);

  useEffect(() => {
    saveWeightByDate(weightByDate);
  }, [weightByDate]);

  useEffect(() => {
    saveCycleData(cycleData);
  }, [cycleData]);

  useEffect(() => {
    saveCustomFoods(customFoods);
  }, [customFoods]);

  useEffect(() => {
    saveImportedFoods(importedFoods);
  }, [importedFoods]);

  useEffect(() => {
    saveFavoriteFoodIds(favoriteFoodIds);
  }, [favoriteFoodIds]);

  useEffect(() => {
    saveRecentFoods(recentFoods);
  }, [recentFoods]);

  useEffect(() => {
    saveDailyGoal(dailyGoal);
  }, [dailyGoal]);

  useEffect(() => {
    saveEnergyUnit(energyUnit);
  }, [energyUnit]);

  useEffect(() => {
    saveAccentColor(accentColor);
    applyAccentToDocument(accentColor, resolvedTheme === 'dark');
  }, [accentColor, resolvedTheme]);

  useEffect(() => {
    saveSummaryViewMode(summaryViewMode);
  }, [summaryViewMode]);

  useEffect(() => {
    saveSoundEnabled(soundEnabled);
  }, [soundEnabled]);

  useEffect(() => {
    saveUserProfile(userProfile);
  }, [userProfile]);

  useEffect(() => {
    saveCalculatorProfile(calculatorProfile);
  }, [calculatorProfile]);

  const handleApplyPulledCloudState = useCallback(
    (pulled: PulledCloudState) => {
      setMealsByDate(pulled.mealsByDate);
      setWaterByDate(pulled.waterByDate);
      setWeightByDate(pulled.weightByDate);
      setCustomFoods(pulled.customFoods);
      if (pulled.dailyGoal !== null) {
        setDailyGoal(pulled.dailyGoal);
      }
      if (pulled.waterGoal !== null) {
        setWaterGoal(pulled.waterGoal);
      }
      if (pulled.energyUnit !== null) {
        setEnergyUnit(pulled.energyUnit);
      }
      if (pulled.accentColor !== null) {
        setAccentColor(pulled.accentColor);
      }
      if (pulled.soundEnabled !== null) {
        saveSoundEnabled(pulled.soundEnabled);
        setSoundEnabled(pulled.soundEnabled);
      }
      if (pulled.cycleData !== null) {
        setCycleData(pulled.cycleData);
      }
      if (pulled.userProfile !== null) {
        setUserProfile(pulled.userProfile);
      }
      if (pulled.calculatorProfile !== null) {
        setCalculatorProfile(pulled.calculatorProfile);
      }
      setFavoriteFoodIds(pulled.favoriteFoodIds);
      setRecentFoods(pulled.recentFoods);
    },
    []
  );

  const cloudSyncPayload = useMemo(
    () => ({
      mealsByDate,
      waterByDate,
      weightByDate,
      customFoods,
      dailyGoal,
      waterGoal,
      energyUnit,
      accentColor,
      soundEnabled,
      cycleData,
      userProfile,
      calculatorProfile,
      favoriteFoodIds,
      recentFoods,
    }),
    [
      mealsByDate,
      waterByDate,
      weightByDate,
      customFoods,
      dailyGoal,
      waterGoal,
      energyUnit,
      accentColor,
      soundEnabled,
      cycleData,
      userProfile,
      calculatorProfile,
      favoriteFoodIds,
      recentFoods,
    ]
  );

  const cloudSync = useGoogleSheetsSync({
    payload: cloudSyncPayload,
    onApplyPulledState: handleApplyPulledCloudState,
  });

  const dateMeta = useMemo(
    () => formatDateHeaderMeta(selectedDate),
    [selectedDate]
  );

  const currentMeals = useMemo(
    () => buildMealSections(mealsByDate[selectedDate]),
    [mealsByDate, selectedDate]
  );

  const summary = useMemo(
    () => getCalorieSummaryFromMeals(currentMeals, dailyGoal),
    [currentMeals, dailyGoal]
  );

  const weeklyProgress = useMemo(
    () => buildWeeklyProgressSummary(mealsByDate, dailyGoal, todayDate),
    [mealsByDate, dailyGoal, todayDate]
  );

  const activeWeightGoal = calculatorProfile.weightGoal ?? 'maintain';

  const cyclePrediction = useMemo(
    () => computeCycleSummary(cycleData, todayDate),
    [cycleData, todayDate]
  );

  const aiCycleContext = useMemo(() => {
    if (
      !cycleData.enabled ||
      !cyclePrediction.hasLogs ||
      !cyclePrediction.currentPhase ||
      cyclePrediction.currentCycleDay === null
    ) {
      return undefined;
    }
    return {
      phase: cyclePrediction.currentPhase,
      cycleDay: cyclePrediction.currentCycleDay,
      isLateLuteal: cyclePrediction.isLateLuteal,
      daysUntilNextPeriod: cyclePrediction.daysUntilNextPeriod,
      recentSymptoms: cyclePrediction.recentSymptoms,
    };
  }, [cycleData.enabled, cyclePrediction]);

  const localInsightsReport = useMemo(
    () =>
      analyzeNutritionPatterns({
        mealsByDate,
        waterByDate,
        weightByDate,
        cycleContext: aiCycleContext,
        dailyGoal,
        waterGoal,
        weightGoal: activeWeightGoal,
        energyUnit,
        displayName: userProfile.displayName,
        tagline: userProfile.tagline,
        todayDateKey: todayDate,
      }),
    [
      mealsByDate,
      waterByDate,
      weightByDate,
      aiCycleContext,
      dailyGoal,
      waterGoal,
      activeWeightGoal,
      energyUnit,
      userProfile.displayName,
      userProfile.tagline,
      todayDate,
    ]
  );

  // Clear cached Gemini override whenever underlying nutrition data, weight, cycle, goal, or energy unit changes
  useEffect(() => {
    setGeminiOverride(null);
    setAiNotice(null);
  }, [
    mealsByDate,
    waterByDate,
    weightByDate,
    cycleData,
    dailyGoal,
    waterGoal,
    activeWeightGoal,
    energyUnit,
  ]);

  const activeInsightsReport = useMemo<InsightsReport>(() => {
    if (!localInsightsReport.hasEnoughData || !geminiOverride) {
      return localInsightsReport;
    }
    const dailyTip =
      geminiOverride.insights.find((item) => item.tone === 'opportunity') ??
      geminiOverride.insights.find((item) => item.tone === 'pattern') ??
      geminiOverride.insights[0] ??
      localInsightsReport.dailyTip;
    return {
      ...localInsightsReport,
      source: 'gemini',
      generatedAt: geminiOverride.generatedAt,
      insights: geminiOverride.insights,
      dailyTip,
    };
  }, [localInsightsReport, geminiOverride]);

  const hasGeminiKey = geminiApiKey.trim().length > 0;

  const handleSaveGeminiApiKey = (nextKey: string) => {
    const clean = nextKey.trim();
    setGeminiApiKey(clean);
    saveGeminiApiKey(clean);
    setGeminiOverride(null);
    setAiNotice(null);
  };

  const handleCycleWeightGoal = () => {
    setCalculatorProfile((prev) => ({
      ...prev,
      weightGoal: getNextWeightGoal(prev.weightGoal ?? 'maintain'),
    }));
  };

  const handleRefreshInsights = async () => {
    if (!localInsightsReport.hasEnoughData || isRefreshingInsights) return;

    setIsRefreshingInsights(true);
    setAiNotice(null);

    if (hasGeminiKey && isOnline) {
      try {
        const aiCards = await fetchGeminiNutritionInsights(
          geminiApiKey,
          localInsightsReport.snapshot
        );
        setGeminiOverride({
          insights: aiCards,
          generatedAt: Date.now(),
        });
      } catch (err) {
        setGeminiOverride(null);
        setAiNotice(
          err instanceof Error
            ? `${err.message} Showing on-device analysis.`
            : 'Unable to reach Gemini. Showing on-device analysis.'
        );
      } finally {
        setIsRefreshingInsights(false);
      }
      return;
    }

    // Crisp local shimmer refresh (and subtle offline note if Gemini key is configured)
    if (hasGeminiKey && !isOnline) {
      setAiNotice('Offline — showing on-device pattern analysis.');
    }
    window.setTimeout(() => {
      setGeminiOverride(null);
      setIsRefreshingInsights(false);
    }, 360);
  };

  const previousDateKey = useMemo(
    () => shiftDateKey(selectedDate, -1),
    [selectedDate]
  );

  const previousDayMeals = mealsByDate[previousDateKey];

  const allExistingFoods = useMemo(
    () => getUnifiedFoodList(customFoods, importedFoods),
    [customFoods, importedFoods]
  );

  const foodLookupById = useMemo(
    () => new Map(allExistingFoods.map((food) => [food.id, food])),
    [allExistingFoods]
  );

  const databaseStats = useMemo<FoodDatabaseStats>(
    () => ({
      total: allExistingFoods.length,
      myfcd: MYFCD_FOODS.length,
      sgHpb: SG_HPB_FOODS.length,
      usda: USDA_FOODS.length,
      custom: customFoods.length,
      imported: importedFoods.length,
    }),
    [allExistingFoods.length, customFoods.length, importedFoods.length]
  );

  const handlePreviousDay = () => {
    setDateDirection(-1);
    setSelectedDate((prev) => shiftDateKey(prev, -1));
  };

  const handleNextDay = () => {
    setDateDirection(1);
    setSelectedDate((prev) => clampToTodayDateKey(shiftDateKey(prev, 1)));
  };

  const handleSelectDate = (nextDateKey: string) => {
    const clamped = clampToTodayDateKey(nextDateKey);
    setDateDirection(clamped > selectedDate ? 1 : clamped < selectedDate ? -1 : 0);
    setSelectedDate(clamped);
  };

  const handleJumpToToday = () => {
    setDateDirection(1);
    setSelectedDate(getTodayDateKey());
  };

  const showQuickToast = (
    next:
      | { kind: 'theme'; themeMode: ThemePreference }
      | { kind: 'unit'; unit: EnergyUnit }
      | { kind: 'summaryView'; viewMode: SummaryViewMode }
  ) => {
    setQuickToast({ ...next, visible: true });

    if (toastFadeTimerRef.current)
      window.clearTimeout(toastFadeTimerRef.current);
    if (toastClearTimerRef.current)
      window.clearTimeout(toastClearTimerRef.current);

    toastFadeTimerRef.current = window.setTimeout(() => {
      setQuickToast((prev) => (prev ? { ...prev, visible: false } : null));
    }, 1350);

    toastClearTimerRef.current = window.setTimeout(() => {
      setQuickToast(null);
    }, 1650);
  };

  const handleCycleTheme = () => {
    const nextMode = getNextTheme(theme);
    setTheme(nextMode);
    showQuickToast({ kind: 'theme', themeMode: nextMode });
  };

  const handleToggleSummaryViewMode = () => {
    const nextMode: SummaryViewMode =
      summaryViewMode === 'widget' ? 'classic' : 'widget';
    setSummaryViewMode(nextMode);
    showQuickToast({ kind: 'summaryView', viewMode: nextMode });
  };

  const handleToggleSoundEnabled = (enabled: boolean) => {
    saveSoundEnabled(enabled);
    setSoundEnabled(enabled);
    if (enabled) {
      playTap();
    }
  };

  const handleToggleEnergyUnit = () => {
    const nextUnit = getNextEnergyUnit(energyUnit);
    setEnergyUnit(nextUnit);
    showQuickToast({ kind: 'unit', unit: nextUnit });
  };

  const handleJumpToDateFromProgress = (dateKey: string) => {
    setSelectedDate(clampToTodayDateKey(dateKey));
    setActiveTab('summary');
  };

  const handleInstallApp = async () => {
    if (pwaInstall.canPromptNativeInstall) {
      const outcome = await pwaInstall.promptNativeInstall();
      if (outcome !== 'unavailable') {
        return;
      }
    }
    setIsInstallSheetOpen(true);
  };

  const handleOpenGoalSheet = (mode: GoalSheetMode) => {
    setGoalSheetMode(mode);
    setIsEditGoalOpen(true);
  };

  const handleOpenAddForMeal = (mealType: MealType) => {
    setSelectedMeal(mealType);
    setAddSheetInitialView('search');
    setIsAddSheetOpen(true);
  };

  const handleOpenQuickAdd = () => {
    setSelectedMeal(getDefaultMealForTimeOfDay());
    setAddSheetInitialView('search');
    setIsAddSheetOpen(true);
  };

  const MEAL_LABELS: Record<MealType, string> = {
    breakfast: 'Breakfast',
    lunch: 'Lunch',
    dinner: 'Dinner',
    snacks: 'Snacks',
  };

  const triggerRecentlyAddedFlash = (ids: string[]) => {
    setRecentlyAddedLogIds(new Set(ids));
    if (recentLogTimerRef.current)
      window.clearTimeout(recentLogTimerRef.current);
    recentLogTimerRef.current = window.setTimeout(() => {
      setRecentlyAddedLogIds(new Set());
    }, 1150);
  };

  const showMealToast = (
    message: string,
    undo?: {
      dateKey: string;
      addedIdsByMeal: Partial<Record<MealType, string[]>>;
    }
  ) => {
    setMealToast({ message, undo });
    if (mealToastTimerRef.current)
      window.clearTimeout(mealToastTimerRef.current);
    mealToastTimerRef.current = window.setTimeout(
      () => {
        setMealToast(null);
      },
      undo ? 4500 : 2200
    );
  };

  const handleAddFood = (
    mealType: MealType,
    food: MyFCDFood,
    servings: number
  ) => {
    const newEntry = createLoggedFoodItem(food, servings);

    setMealsByDate((prev) => {
      const existingDay = prev[selectedDate] ?? createEmptyDailyMeals();
      return {
        ...prev,
        [selectedDate]: {
          ...existingDay,
          [mealType]: [...existingDay[mealType], newEntry],
        },
      };
    });

    setRecentFoods((prev) => recordRecentFood(prev, food, servings));
    triggerRecentlyAddedFlash([newEntry.id]);
    showMealToast(
      `+${formatEnergy(newEntry.calories, energyUnit)} added to ${MEAL_LABELS[mealType]}`
    );
  };

  const handleLogAiEntries = (
    mealType: MealType,
    entries: ConfirmedAiLogEntry[]
  ) => {
    if (entries.length === 0) return;

    const newItems = entries.map((entry) =>
      createLoggedFoodItem(entry.food, entry.servings)
    );
    const totalKcal = newItems.reduce((sum, item) => sum + item.calories, 0);

    setMealsByDate((prev) => {
      const existingDay = prev[selectedDate] ?? createEmptyDailyMeals();
      return {
        ...prev,
        [selectedDate]: {
          ...existingDay,
          [mealType]: [...existingDay[mealType], ...newItems],
        },
      };
    });

    triggerRecentlyAddedFlash(newItems.map((item) => item.id));
    showMealToast(
      `+${formatEnergy(totalKcal, energyUnit)} (${newItems.length} AI ${newItems.length === 1 ? 'item' : 'items'}) added to ${MEAL_LABELS[mealType]}`
    );
  };

  const handleOpenAiCoachFromFoodSheet = () => {
    setIsAddSheetOpen(false);
    setActiveTab('profile');
    setIsAiCoachOpen(true);
  };

  const handleUpdateFoodServings = (
    mealType: MealType,
    logId: string,
    nextServings: number
  ) => {
    if (!Number.isFinite(nextServings)) return;
    const normalized = Math.min(
      10,
      Math.max(0.5, Math.round(nextServings * 2) / 2)
    );

    setMealsByDate((prev) => {
      const existingDay = prev[selectedDate];
      if (!existingDay) return prev;

      return {
        ...prev,
        [selectedDate]: {
          ...existingDay,
          [mealType]: existingDay[mealType].map((item) => {
            if (item.id !== logId) return item;
            const catalogFood = item.foodId
              ? foodLookupById.get(item.foodId)
              : undefined;
            const prevServings = item.servings > 0 ? item.servings : 1;

            const baseCalories = catalogFood
              ? catalogFood.calories
              : item.calories / prevServings;
            const baseProtein = catalogFood
              ? safeMacroValue(catalogFood.protein)
              : safeMacroValue(item.protein) / prevServings;
            const baseCarbs = catalogFood
              ? safeMacroValue(catalogFood.carbs)
              : safeMacroValue(item.carbs) / prevServings;
            const baseFat = catalogFood
              ? safeMacroValue(catalogFood.fat)
              : safeMacroValue(item.fat) / prevServings;

            return {
              ...item,
              servings: normalized,
              calories: Math.round(baseCalories * normalized),
              protein: roundMacro(baseProtein * normalized),
              carbs: roundMacro(baseCarbs * normalized),
              fat: roundMacro(baseFat * normalized),
            };
          }),
        },
      };
    });
  };

  const handleCopyPreviousDayMeals = (singleMealType?: MealType) => {
    const sourceDay = mealsByDate[previousDateKey];
    if (!sourceDay) return;

    const targetMealTypes: MealType[] = singleMealType
      ? [singleMealType]
      : ['breakfast', 'lunch', 'dinner', 'snacks'];

    const clonedByMeal: Partial<Record<MealType, ReturnType<typeof createLoggedFoodItem>[]>> = {};
    const addedIdsByMeal: Partial<Record<MealType, string[]>> = {};
    const allNewIds: string[] = [];
    const stamp = Date.now();

    for (const type of targetMealTypes) {
      const sourceItems = sourceDay[type] ?? [];
      if (sourceItems.length === 0) continue;

      const cloned = sourceItems.map((item, idx) => {
        const freshId = `copy-${type}-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
        allNewIds.push(freshId);
        return {
          ...item,
          id: freshId,
        };
      });

      clonedByMeal[type] = cloned;
      addedIdsByMeal[type] = cloned.map((item) => item.id);
    }

    if (allNewIds.length === 0) return;

    const targetDate = selectedDate;
    setMealsByDate((prev) => {
      const existingDay = prev[targetDate] ?? createEmptyDailyMeals();
      return {
        ...prev,
        [targetDate]: {
          breakfast: [
            ...existingDay.breakfast,
            ...(clonedByMeal.breakfast ?? []),
          ],
          lunch: [...existingDay.lunch, ...(clonedByMeal.lunch ?? [])],
          dinner: [...existingDay.dinner, ...(clonedByMeal.dinner ?? [])],
          snacks: [...existingDay.snacks, ...(clonedByMeal.snacks ?? [])],
        },
      };
    });

    hapticSuccess();
    playMealLogged();
    triggerRecentlyAddedFlash(allNewIds);

    const sourceLabel = dateMeta.isToday ? 'Yesterday' : 'Previous Day';
    const itemWord = allNewIds.length === 1 ? 'item' : 'items';
    const toastText = singleMealType
      ? `Copied ${allNewIds.length} ${MEAL_LABELS[singleMealType]} ${itemWord}`
      : `Copied ${allNewIds.length} ${itemWord} from ${sourceLabel}`;

    showMealToast(toastText, { dateKey: targetDate, addedIdsByMeal });
  };

  const handleUndoCopy = () => {
    const undo = mealToast?.undo;
    if (!undo) return;

    hapticTap();
    setMealsByDate((prev) => {
      const existingDay = prev[undo.dateKey];
      if (!existingDay) return prev;

      const filterMeal = (type: MealType) => {
        const idsToRemove = new Set(undo.addedIdsByMeal[type] ?? []);
        if (idsToRemove.size === 0) return existingDay[type];
        return existingDay[type].filter((item) => !idsToRemove.has(item.id));
      };

      return {
        ...prev,
        [undo.dateKey]: {
          breakfast: filterMeal('breakfast'),
          lunch: filterMeal('lunch'),
          dinner: filterMeal('dinner'),
          snacks: filterMeal('snacks'),
        },
      };
    });

    setMealToast(null);
    if (mealToastTimerRef.current) {
      window.clearTimeout(mealToastTimerRef.current);
    }
  };

  const handleToggleFavorite = (foodId: string) => {
    setFavoriteFoodIds((prev) =>
      prev.includes(foodId)
        ? prev.filter((id) => id !== foodId)
        : [foodId, ...prev]
    );
  };

  const handleCreateCustomFood = (
    food: MyFCDFood,
    alsoLogToMeal: boolean
  ) => {
    setCustomFoods((prev) => [food, ...prev]);
    if (alsoLogToMeal) {
      handleAddFood(selectedMeal, food, 1);
    }
  };

  const handleDeleteCustomFood = (foodId: string) => {
    setCustomFoods((prev) => prev.filter((item) => item.id !== foodId));
    setFavoriteFoodIds((prev) => prev.filter((id) => id !== foodId));
    setRecentFoods((prev) => prev.filter((entry) => entry.foodId !== foodId));
  };

  const handleImportFoods = (newFoods: MyFCDFood[]) => {
    setImportedFoods((prev) => [...newFoods, ...prev]);
  };

  const handleClearImportedFoods = () => {
    setImportedFoods([]);
  };

  const currentWaterMl = waterByDate[selectedDate] ?? 0;

  const handleAdjustWater = (deltaMl: number) => {
    setWaterByDate((prev) => {
      const current = prev[selectedDate] ?? 0;
      const next = Math.min(MAX_DAILY_WATER, Math.max(0, current + deltaMl));
      if (next === 0) {
        const nextMap = { ...prev };
        delete nextMap[selectedDate];
        return nextMap;
      }
      return {
        ...prev,
        [selectedDate]: next,
      };
    });
  };

  const handleOpenLogWeight = (initialDate?: string) => {
    setLogWeightInitialDate(clampToTodayDateKey(initialDate ?? todayDate));
    setIsLogWeightOpen(true);
  };

  const handleSaveWeight = (dateKey: string, weightKg: number) => {
    const rounded = roundWeightKg(weightKg);
    const otherWeights = Object.entries(weightByDate)
      .filter(([k]) => k !== dateKey)
      .map(([, val]) => val);
    const isNewWeightMilestone =
      otherWeights.length >= 2 &&
      ((activeWeightGoal === 'lose' && rounded < Math.min(...otherWeights)) ||
        (activeWeightGoal === 'gain' && rounded > Math.max(...otherWeights)));

    const nextMap: WeightByDate = {
      ...weightByDate,
      [dateKey]: rounded,
    };
    setWeightByDate(nextMap);

    if (isNewWeightMilestone) {
      playGoalReached();
    } else {
      playMealLogged();
    }

    // Auto-sync Profile weight & BMI whenever the new log is Today or the latest logged date
    const latest = getLatestWeightEntry(nextMap);
    if (latest && (dateKey === todayDate || latest.dateKey === dateKey)) {
      const formattedProfileWeight = Number.isInteger(latest.weightKg)
        ? String(latest.weightKg)
        : latest.weightKg.toFixed(1);
      setCalculatorProfile((prev) => ({
        ...prev,
        weight: formattedProfileWeight,
      }));
    }

    showMealToast(`Weight logged: ${formatWeightKg(rounded)} kg`);
  };

  const handleDeleteWeight = (dateKey: string) => {
    const nextMap: WeightByDate = { ...weightByDate };
    delete nextMap[dateKey];
    setWeightByDate(nextMap);

    const latest = getLatestWeightEntry(nextMap);
    if (latest) {
      const formattedProfileWeight = Number.isInteger(latest.weightKg)
        ? String(latest.weightKg)
        : latest.weightKg.toFixed(1);
      setCalculatorProfile((prev) => ({
        ...prev,
        weight: formattedProfileWeight,
      }));
    }

    showMealToast('Weight entry deleted');
  };

  const handleOpenLogCycleDate = (dateKey: string) => {
    setLogCycleInitialDate(dateKey);
    setIsLogCycleOpen(true);
  };

  const handleSaveCycleDay = (dateKey: string, log: CycleDayLog | null) => {
    setCycleData((prev) => {
      const nextLogs = { ...prev.logsByDate };
      if (log === null) {
        delete nextLogs[dateKey];
      } else {
        nextLogs[dateKey] = log;
      }
      return {
        ...prev,
        logsByDate: nextLogs,
      };
    });

    if (log === null) {
      showMealToast('Cycle log cleared');
    } else if (log.isPeriod) {
      showMealToast('Period day logged');
    } else {
      showMealToast('Cycle symptoms saved');
    }
  };

  const handleUpdateCycleSettings = (next: {
    averageCycleLength: number;
    averagePeriodLength: number;
  }) => {
    setCycleData((prev) => ({
      ...prev,
      averageCycleLength: next.averageCycleLength,
      averagePeriodLength: next.averagePeriodLength,
    }));
    showMealToast('Cycle settings updated');
  };

  const handleToggleCycleEnabled = (enabled: boolean) => {
    setCycleData((prev) => ({
      ...prev,
      enabled,
    }));
    if (!enabled && activeTab === 'cycle') {
      setActiveTab('summary');
    }
  };

  const handleJumpToCycleTracker = () => {
    setActiveTab('cycle');
  };

  // Handle native PWA Home Screen Icon Shortcut deep-links cleanly on mount
  useEffect(() => {
    if (typeof window === 'undefined' || handledDeepLinkRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    if (!action) return;

    handledDeepLinkRef.current = true;
    // Clean URL immediately so refreshes never double-trigger the shortcut action
    window.history.replaceState({}, '', '/');

    const latestToday = getTodayDateKey();

    if (action === 'add-water') {
      const parsedMl = Number.parseInt(params.get('ml') ?? '250', 10);
      const amountMl =
        Number.isFinite(parsedMl) && parsedMl > 0
          ? Math.min(2000, Math.max(50, parsedMl))
          : 250;

      setActiveTab('summary');
      setSelectedDate(latestToday);
      setWaterByDate((prev) => {
        const before = prev[latestToday] ?? 0;
        const after = Math.min(MAX_DAILY_WATER, before + amountMl);
        if (before < waterGoal && after >= waterGoal) {
          playGoalReached();
        } else {
          playWaterDrop();
        }
        return {
          ...prev,
          [latestToday]: after,
        };
      });
      hapticSuccess();
      setMealToast({ message: `+${amountMl} ml logged` });
      if (mealToastTimerRef.current) {
        window.clearTimeout(mealToastTimerRef.current);
      }
      mealToastTimerRef.current = window.setTimeout(() => {
        setMealToast(null);
      }, 2400);
      return;
    }

    if (action === 'log-meal') {
      setSelectedDate(latestToday);
      setSelectedMeal(getDefaultMealForTimeOfDay());
      setAddSheetInitialView('search');
      setIsAddSheetOpen(true);
      return;
    }

    if (action === 'ai-log') {
      setSelectedDate(latestToday);
      setSelectedMeal(getDefaultMealForTimeOfDay());
      setAddSheetInitialView('ai');
      setIsAddSheetOpen(true);
      return;
    }

    if (action === 'log-weight') {
      setActiveTab('progress');
      setLogWeightInitialDate(latestToday);
      setIsLogWeightOpen(true);
    }
  }, []);

  const handleRemoveFood = (mealType: MealType, logId: string) => {
    setMealsByDate((prev) => {
      const existingDay = prev[selectedDate];
      if (!existingDay) return prev;

      return {
        ...prev,
        [selectedDate]: {
          ...existingDay,
          [mealType]: existingDay[mealType].filter((item) => item.id !== logId),
        },
      };
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <MobileShell
        header={
          <TopHeader
            activeTab={activeTab}
            selectedDate={selectedDate}
            todayDate={todayDate}
            dateDirection={dateDirection}
            progressRangeLabel={weeklyProgress.rangeLabel}
            cycleOverlineLabel={
              cyclePrediction.hasLogs
                ? cyclePrediction.statusBadge.toUpperCase()
                : undefined
            }
            theme={theme}
            summaryViewMode={summaryViewMode}
            userProfile={userProfile}
            isOnline={isOnline}
            isCloudConnected={cloudSync.isConnected}
            syncStatus={cloudSync.syncStatus}
            onCycleTheme={handleCycleTheme}
            onToggleSummaryViewMode={handleToggleSummaryViewMode}
          onOpenCloudSync={() => setIsCloudSyncOpen(true)}
          onPreviousDay={handlePreviousDay}
          onNextDay={handleNextDay}
          onSelectDate={handleSelectDate}
          onJumpToToday={handleJumpToToday}
          onOpenProfile={() => setActiveTab('profile')}
        />
      }
      bottomNav={
        <BottomNav
          activeTab={activeTab}
          cycleEnabled={cycleData.enabled}
          onSelectTab={setActiveTab}
          onOpenAddFood={handleOpenQuickAdd}
          onOpenLogCycle={() => handleOpenLogCycleDate(todayDate)}
        />
      }
      overlay={
        <>
          <AddFoodSheet
            isOpen={isAddSheetOpen}
            initialView={addSheetInitialView}
            selectedMeal={selectedMeal}
            dateLabel={dateMeta.isToday ? undefined : dateMeta.switcherLabel}
            energyUnit={energyUnit}
            geminiApiKey={geminiApiKey}
            isOnline={isOnline}
            customFoods={customFoods}
            importedFoods={importedFoods}
            favoriteFoodIds={favoriteFoodIds}
            recentFoods={recentFoods}
            onSelectMeal={setSelectedMeal}
            onAddFood={handleAddFood}
            onLogAiEntries={handleLogAiEntries}
            onOpenAiCoachSetup={handleOpenAiCoachFromFoodSheet}
            onToggleFavorite={handleToggleFavorite}
            onCreateCustomFood={handleCreateCustomFood}
            onDeleteCustomFood={handleDeleteCustomFood}
            onClose={() => setIsAddSheetOpen(false)}
          />
          <EditGoalSheet
            isOpen={isEditGoalOpen}
            initialMode={goalSheetMode}
            currentGoal={dailyGoal}
            energyUnit={energyUnit}
            calculatorProfile={calculatorProfile}
            onChangeCalculatorProfile={setCalculatorProfile}
            onSave={setDailyGoal}
            onClose={() => setIsEditGoalOpen(false)}
          />
          <EditProfileSheet
            isOpen={isEditProfileOpen}
            userProfile={userProfile}
            calculatorProfile={calculatorProfile}
            onSave={(nextProfile, nextCalc) => {
              setUserProfile(nextProfile);
              setCalculatorProfile(nextCalc);
            }}
            onClose={() => setIsEditProfileOpen(false)}
          />
          <ImportFoodsSheet
            isOpen={isImportSheetOpen}
            existingFoods={allExistingFoods}
            onImportFoods={handleImportFoods}
            onClose={() => setIsImportSheetOpen(false)}
          />
          <CloudSyncSheet
            isOpen={isCloudSyncOpen}
            syncConfig={cloudSync.syncConfig}
            syncStatus={cloudSync.syncStatus}
            lastError={cloudSync.lastError}
            isPulling={cloudSync.isPulling}
            pendingCloudPull={cloudSync.pendingCloudPull}
            onSaveSettings={cloudSync.updateSyncSettings}
            onAcceptPendingPull={cloudSync.acceptPendingCloudPull}
            onOverwriteCloud={cloudSync.overwriteCloudWithLocal}
            onSyncNow={cloudSync.syncNow}
            onPullNow={cloudSync.pullNow}
            onDisconnect={cloudSync.disconnectSync}
            onOpenSetupGuide={() => setIsSetupGuideOpen(true)}
            onClose={() => setIsCloudSyncOpen(false)}
          />
          <SyncSetupGuideSheet
            isOpen={isSetupGuideOpen}
            onClose={() => setIsSetupGuideOpen(false)}
          />
          <AppleHealthSheet
            isOpen={isAppleHealthOpen}
            mealsByDate={mealsByDate}
            initialDate={selectedDate}
            todayDate={todayDate}
            onClose={() => setIsAppleHealthOpen(false)}
          />
          <HealthConnectExportSheet
            isOpen={isHealthConnectOpen}
            mealsByDate={mealsByDate}
            todayDate={todayDate}
            onClose={() => setIsHealthConnectOpen(false)}
          />
          <InstallAppSheet
            isOpen={isInstallSheetOpen}
            isIos={pwaInstall.isIos}
            onClose={() => setIsInstallSheetOpen(false)}
          />
          <AiCoachSheet
            isOpen={isAiCoachOpen}
            apiKey={geminiApiKey}
            onSaveApiKey={handleSaveGeminiApiKey}
            onClose={() => setIsAiCoachOpen(false)}
          />
          <LogWeightSheet
            isOpen={isLogWeightOpen}
            initialDate={logWeightInitialDate}
            todayDate={todayDate}
            weightByDate={weightByDate}
            fallbackWeightStr={calculatorProfile.weight}
            onSaveWeight={handleSaveWeight}
            onDeleteWeight={handleDeleteWeight}
            onClose={() => setIsLogWeightOpen(false)}
          />
          <LogCycleDaySheet
            isOpen={isLogCycleOpen}
            initialDate={logCycleInitialDate}
            todayDate={todayDate}
            logsByDate={cycleData.logsByDate}
            onSaveDay={handleSaveCycleDay}
            onClose={() => setIsLogCycleOpen(false)}
          />
          <UpdateBanner
            visible={pwaUpdate.showBanner}
            isUpdating={pwaUpdate.isUpdating}
            onUpdateNow={() => {
              void pwaUpdate.applyUpdate();
            }}
            onDismiss={pwaUpdate.dismissBanner}
          />
          {quickToast && (
            <div
              role="status"
              aria-live="polite"
              className={`pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-40 transition-opacity duration-300 ${
                quickToast.visible ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <div className="inline-flex items-center gap-2 rounded-full bg-white/88 dark:bg-[#2C2C2E]/90 backdrop-blur-md border border-black/[0.08] dark:border-white/12 px-4 py-2 text-[13px] font-semibold text-[#1C1C1E] dark:text-white shadow-[0_6px_24px_rgba(0,0,0,0.12)] whitespace-nowrap">
                {quickToast.kind === 'unit' ? (
                  <>
                    <Scale
                      className="h-4 w-4 text-[#007AFF] dark:text-[#0A84FF] shrink-0"
                      strokeWidth={2.1}
                    />
                    <span>Energy Unit: {quickToast.unit}</span>
                  </>
                ) : quickToast.kind === 'summaryView' ? (
                  <>
                    {quickToast.viewMode === 'widget' ? (
                      <LayoutGrid
                        className="h-4 w-4 accent-text shrink-0"
                        strokeWidth={2.1}
                      />
                    ) : (
                      <Maximize2
                        className="h-4 w-4 accent-text shrink-0"
                        strokeWidth={2.1}
                      />
                    )}
                    <span>
                      {quickToast.viewMode === 'widget'
                        ? 'Widget Dashboard'
                        : 'Classic View'}
                    </span>
                  </>
                ) : (
                  <>
                    {quickToast.themeMode === 'light' ? (
                      <Sun
                        className="h-4 w-4 text-[#FF9500] shrink-0"
                        strokeWidth={2.1}
                      />
                    ) : quickToast.themeMode === 'dark' ? (
                      <Moon
                        className="h-4 w-4 text-[#0A84FF] shrink-0"
                        strokeWidth={2.1}
                      />
                    ) : (
                      <Monitor
                        className="h-4 w-4 text-[#8E8E93] dark:text-[#98989D] shrink-0"
                        strokeWidth={2.1}
                      />
                    )}
                    <span>
                      Appearance:{' '}
                      {quickToast.themeMode === 'system'
                        ? 'System'
                        : quickToast.themeMode === 'light'
                          ? 'Light'
                          : 'Dark'}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
          {/* Top Frosted-Glass Floating Pill Toast for Logged & Copied Meals */}
          <AnimatePresence>
            {mealToast && (
              <motion.div
                key={mealToast.message}
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: -22, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16, scale: 0.95 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="pointer-events-none fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[70] max-w-[92vw]"
              >
                <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white/88 dark:bg-[#2C2C2E]/92 backdrop-blur-2xl border border-white/80 dark:border-white/14 px-4 py-2 text-[13px] font-semibold text-[#1C1C1E] dark:text-white shadow-[0_8px_28px_rgba(0,0,0,0.14)] dark:shadow-[0_10px_32px_rgba(0,0,0,0.55)]">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#34C759] dark:text-[#30D158]"
                    strokeWidth={2.3}
                  />
                  <span className="truncate">{mealToast.message}</span>
                  {mealToast.undo && (
                    <button
                      type="button"
                      onClick={handleUndoCopy}
                      className="ml-1 shrink-0 rounded-full bg-[#007AFF]/14 dark:bg-[#0A84FF]/22 px-2.5 py-0.5 text-[12px] font-bold text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/22 dark:hover:bg-[#0A84FF]/30 active:scale-95 transition"
                    >
                      Undo
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      }
    >
      {activeTab === 'summary' ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={selectedDate}
            initial={{
              opacity: 0,
              x: dateDirection === 0 ? 0 : dateDirection * 24,
            }}
            animate={{ opacity: 1, x: 0 }}
            exit={{
              opacity: 0,
              x: dateDirection === 0 ? 0 : dateDirection * -24,
            }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="space-y-5"
          >
            <AnimatePresence mode="wait" initial={false}>
              {summaryViewMode === 'widget' ? (
                <motion.div
                  key="summary-widget-mode"
                  initial={{ opacity: 0, y: 6, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.985 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <WidgetDashboard
                    summary={summary}
                    energyUnit={energyUnit}
                    currentWaterMl={currentWaterMl}
                    waterGoalMl={waterGoal}
                    onOpenFoodLogger={handleOpenQuickAdd}
                    onEditCalorieGoal={() => handleOpenGoalSheet('manual')}
                    onAdjustWater={handleAdjustWater}
                  />
                </motion.div>
              ) : (
                <motion.div
                  key="summary-classic-mode"
                  initial={{ opacity: 0, y: 6, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.985 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="space-y-5"
                >
                  <CalorieSummaryCard
                    summary={summary}
                    energyUnit={energyUnit}
                    onEditGoal={() => handleOpenGoalSheet('manual')}
                    onToggleEnergyUnit={handleToggleEnergyUnit}
                  />
                  <WaterTrackerCard
                    currentMl={currentWaterMl}
                    goalMl={waterGoal}
                    onAdjustWater={handleAdjustWater}
                    onChangeGoal={setWaterGoal}
                  />
                </motion.div>
              )}
            </AnimatePresence>
            <div className="space-y-2.5">
              <AnimatePresence initial={false}>
                {activeInsightsReport.dailyTip &&
                  dismissedDailyTipDate !== todayDate && (
                    <DailyInsightPill
                      key="summary-daily-insight"
                      insight={activeInsightsReport.dailyTip}
                      onOpenInsights={() => setActiveTab('progress')}
                      onDismiss={() => setDismissedDailyTipDate(todayDate)}
                    />
                  )}
              </AnimatePresence>
              {cycleData.enabled && (
                <CycleStatusPill
                  prediction={cyclePrediction}
                  onOpenCycleTracker={handleJumpToCycleTracker}
                />
              )}
            </div>
            <MealsOverview
              meals={currentMeals}
              heading={dateMeta.mealsHeading}
              energyUnit={energyUnit}
              recentlyAddedLogId={
                recentlyAddedLogIds.size === 1
                  ? Array.from(recentlyAddedLogIds)[0]
                  : null
              }
              onAddFood={handleOpenAddForMeal}
              onRemoveFood={handleRemoveFood}
            />
          </motion.div>
        </AnimatePresence>
      ) : activeTab === 'diary' ? (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`diary-${selectedDate}`}
            initial={{
              opacity: 0,
              x: dateDirection === 0 ? 0 : dateDirection * 24,
            }}
            animate={{ opacity: 1, x: 0 }}
            exit={{
              opacity: 0,
              x: dateDirection === 0 ? 0 : dateDirection * -24,
            }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
          >
            <DiaryTab
              meals={currentMeals}
              summary={summary}
              previousDayMeals={previousDayMeals}
              isSelectedDateToday={dateMeta.isToday}
              energyUnit={energyUnit}
              recentlyAddedLogIds={recentlyAddedLogIds}
              onCopyPreviousDay={() => handleCopyPreviousDayMeals()}
              onCopyPreviousMeal={(mealType) =>
                handleCopyPreviousDayMeals(mealType)
              }
              onAddFood={handleOpenAddForMeal}
              onUpdateServings={handleUpdateFoodServings}
              onRemoveFood={handleRemoveFood}
            />
          </motion.div>
        </AnimatePresence>
      ) : activeTab === 'cycle' ? (
        <motion.div
          key="tab-cycle"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <CycleTab
            cycleData={cycleData}
            prediction={cyclePrediction}
            todayDate={todayDate}
            onOpenLogDate={handleOpenLogCycleDate}
            onUpdateSettings={handleUpdateCycleSettings}
          />
        </motion.div>
      ) : activeTab === 'progress' ? (
        <motion.div
          key="tab-progress"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <ProgressTab
            progress={weeklyProgress}
            dailyGoal={dailyGoal}
            energyUnit={energyUnit}
            insightsReport={activeInsightsReport}
            weightGoal={activeWeightGoal}
            weightByDate={weightByDate}
            todayDate={todayDate}
            hasGeminiKey={hasGeminiKey}
            isRefreshingInsights={isRefreshingInsights}
            aiNotice={aiNotice}
            onCycleWeightGoal={handleCycleWeightGoal}
            onRefreshInsights={() => {
              void handleRefreshInsights();
            }}
            onOpenLogWeight={handleOpenLogWeight}
            onJumpToDate={handleJumpToDateFromProgress}
          />
        </motion.div>
      ) : (
        <motion.div
          key="tab-profile"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <ProfileTab
            userProfile={userProfile}
            calculatorProfile={calculatorProfile}
            dailyGoal={dailyGoal}
            energyUnit={energyUnit}
            databaseStats={databaseStats}
            theme={theme}
            accentColor={accentColor}
            soundEnabled={soundEnabled}
            cycleEnabled={cycleData.enabled}
            syncConfig={cloudSync.syncConfig}
            syncStatus={cloudSync.syncStatus}
            isCloudConnected={cloudSync.isConnected}
            isPulling={cloudSync.isPulling}
            onOpenEditProfile={() => setIsEditProfileOpen(true)}
            onChangeTheme={setTheme}
            onChangeAccentColor={setAccentColor}
            onChangeEnergyUnit={setEnergyUnit}
            onToggleSoundEnabled={handleToggleSoundEnabled}
            onToggleCycleEnabled={handleToggleCycleEnabled}
            onEditGoalManual={() => handleOpenGoalSheet('manual')}
            onOpenCalculator={() => handleOpenGoalSheet('calculate')}
            onOpenImportFoods={() => setIsImportSheetOpen(true)}
            onClearImportedFoods={handleClearImportedFoods}
            onOpenCloudSync={() => setIsCloudSyncOpen(true)}
            onOpenSyncSetupGuide={() => setIsSetupGuideOpen(true)}
            onToggleAutoSync={cloudSync.toggleAutoSync}
            onSyncNow={() => {
              void cloudSync.syncNow();
            }}
            onPullNow={() => {
              void cloudSync.pullNow();
            }}
            onOpenAppleHealth={() => setIsAppleHealthOpen(true)}
            onOpenHealthConnect={() => setIsHealthConnectOpen(true)}
            isStandalone={pwaInstall.isStandalone}
            canPromptNativeInstall={pwaInstall.canPromptNativeInstall}
            isIos={pwaInstall.isIos}
            onInstallApp={() => {
              void handleInstallApp();
            }}
            hasGeminiKey={hasGeminiKey}
            onOpenAiCoach={() => setIsAiCoachOpen(true)}
            pwaUpdate={pwaUpdate}
          />
        </motion.div>
      )}
    </MobileShell>
    </MotionConfig>
  );
}
