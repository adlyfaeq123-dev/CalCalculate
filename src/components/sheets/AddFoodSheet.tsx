import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  KeyRound,
  Plus,
  Search,
  Sparkles,
  Star,
  WifiOff,
  X,
} from 'lucide-react';
import {
  getUnifiedFoodList,
  MAX_VISIBLE_FOOD_RESULTS,
  searchFoods,
  type FoodCategoryFilter,
  type FoodSourceFilter,
} from '../../data/foodDatabase';
import { MYFCD_CATEGORIES } from '../../data/mockDays';
import type {
  MealType,
  MyFCDFood,
  RecentFoodEntry,
} from '../../types/nutrition';
import { formatEnergy, type EnergyUnit } from '../../utils/energyUtils';
import { hapticTap } from '../../utils/haptics';
import {
  playDelete,
  playMealLogged,
  playTap,
} from '../../utils/soundEffects';
import { MotionSheet } from '../ui/MotionSheet';
import {
  AiQuickLogView,
  type ConfirmedAiLogEntry,
} from './AiQuickLogView';
import { CustomFoodForm } from './CustomFoodForm';
import { FoodSearchRow } from './FoodSearchRow';

export type AddFoodSheetView = 'search' | 'create' | 'ai';

interface AddFoodSheetProps {
  isOpen: boolean;
  initialView?: AddFoodSheetView;
  selectedMeal: MealType;
  dateLabel?: string;
  energyUnit: EnergyUnit;
  geminiApiKey: string;
  isOnline: boolean;
  customFoods: MyFCDFood[];
  importedFoods: MyFCDFood[];
  favoriteFoodIds: string[];
  recentFoods: RecentFoodEntry[];
  onSelectMeal: (meal: MealType) => void;
  onAddFood: (mealType: MealType, food: MyFCDFood, servings: number) => void;
  onLogAiEntries: (mealType: MealType, entries: ConfirmedAiLogEntry[]) => void;
  onOpenAiCoachSetup: () => void;
  onToggleFavorite: (foodId: string) => void;
  onCreateCustomFood: (food: MyFCDFood, alsoLogToMeal: boolean) => void;
  onDeleteCustomFood: (foodId: string) => void;
  onClose: () => void;
}

type SheetView = AddFoodSheetView;

const COMPACT_SECTION_LIMIT = 5;

const MEAL_OPTIONS: { id: MealType; label: string }[] = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];

const CATEGORY_CHIPS: FoodCategoryFilter[] = [
  'All',
  'Favorites',
  'Recent',
  'My Foods',
  ...MYFCD_CATEGORIES,
];

const SOURCE_CHIPS: { id: FoodSourceFilter; label: string }[] = [
  { id: 'All', label: 'All' },
  { id: 'MyFCD', label: 'MyFCD' },
  { id: 'SG HPB', label: 'SG HPB' },
  { id: 'USDA', label: 'USDA' },
];

export function AddFoodSheet({
  isOpen,
  initialView = 'search',
  selectedMeal,
  dateLabel,
  energyUnit,
  geminiApiKey,
  isOnline,
  customFoods,
  importedFoods,
  favoriteFoodIds,
  recentFoods,
  onSelectMeal,
  onAddFood,
  onLogAiEntries,
  onOpenAiCoachSetup,
  onToggleFavorite,
  onCreateCustomFood,
  onDeleteCustomFood,
  onClose,
}: AddFoodSheetProps) {
  const [view, setView] = useState<SheetView>('search');
  const [aiGuardNotice, setAiGuardNotice] = useState<'no-key' | 'offline' | null>(
    null
  );
  const [prefillName, setPrefillName] = useState('');
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] =
    useState<FoodCategoryFilter>('All');
  const [activeSource, setActiveSource] = useState<FoodSourceFilter>('All');
  const [expandedRowKey, setExpandedRowKey] = useState<string | null>(null);
  const [servingsByRow, setServingsByRow] = useState<Record<string, number>>(
    {}
  );
  const [justAddedRowKey, setJustAddedRowKey] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showAllFavorites, setShowAllFavorites] = useState(false);
  const [showAllRecents, setShowAllRecents] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const checkTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setView('search');
      setAiGuardNotice(null);
      setPrefillName('');
      setQuery('');
      setActiveCategory('All');
      setActiveSource('All');
      setExpandedRowKey(null);
      setToastMessage(null);
      setJustAddedRowKey(null);
      setShowAllFavorites(false);
      setShowAllRecents(false);
      return;
    }

    setView(initialView);

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (checkTimerRef.current) window.clearTimeout(checkTimerRef.current);
    };
  }, [isOpen, initialView]);

  const unifiedFoods = useMemo(
    () => getUnifiedFoodList(customFoods, importedFoods),
    [customFoods, importedFoods]
  );

  const favoriteIdSet = useMemo(
    () => new Set(favoriteFoodIds),
    [favoriteFoodIds]
  );

  const foodById = useMemo(
    () => new Map(unifiedFoods.map((food) => [food.id, food])),
    [unifiedFoods]
  );

  const favoriteFoods = useMemo(() => {
    const resolved: MyFCDFood[] = [];
    for (const id of favoriteFoodIds) {
      const food = foodById.get(id);
      if (food) resolved.push(food);
    }
    return resolved;
  }, [favoriteFoodIds, foodById]);

  const resolvedRecents = useMemo(
    () =>
      recentFoods.map((entry) => ({
        ...entry,
        food: foodById.get(entry.foodId) ?? entry.food,
      })),
    [recentFoods, foodById]
  );

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;
  const isDefaultOverview =
    !isSearching && activeCategory === 'All' && activeSource === 'All';

  const filteredFoods = useMemo(() => {
    if (activeCategory === 'Favorites' && !isSearching) {
      return favoriteFoods;
    }
    const baseCategory: FoodCategoryFilter =
      activeCategory === 'Favorites' || activeCategory === 'Recent'
        ? 'All'
        : activeCategory;

    const baseList =
      activeCategory === 'Favorites'
        ? favoriteFoods
        : activeCategory === 'Recent'
          ? resolvedRecents.map((r) => r.food)
          : unifiedFoods;

    return searchFoods(baseList, {
      query,
      category: baseCategory,
      source: activeSource,
    });
  }, [
    unifiedFoods,
    favoriteFoods,
    resolvedRecents,
    query,
    isSearching,
    activeCategory,
    activeSource,
  ]);

  const visibleFoods = useMemo(
    () => filteredFoods.slice(0, MAX_VISIBLE_FOOD_RESULTS),
    [filteredFoods]
  );
  const hasMoreResults = filteredFoods.length > MAX_VISIBLE_FOOD_RESULTS;
  const hasImportedSourceItems = useMemo(
    () => importedFoods.some((item) => item.source === 'Imported'),
    [importedFoods]
  );

  const activeMealLabel =
    MEAL_OPTIONS.find((option) => option.id === selectedMeal)?.label ?? 'Meal';

  const isFiltered =
    isSearching || activeCategory !== 'All' || activeSource !== 'All';

  const countLabel = isFiltered
    ? `${filteredFoods.length} ${filteredFoods.length === 1 ? 'match' : 'matches'}`
    : `${filteredFoods.length} foods`;

  const triggerToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  };

  const handleSelectCategory = (category: FoodCategoryFilter) => {
    playTap();
    setActiveCategory(category);
    if (
      category === 'My Foods' ||
      category === 'Favorites' ||
      category === 'Recent'
    ) {
      setActiveSource('All');
    }
    setExpandedRowKey(null);
  };

  const handleSelectSource = (source: FoodSourceFilter) => {
    playTap();
    setActiveSource(source);
    if (
      source !== 'All' &&
      (activeCategory === 'My Foods' ||
        activeCategory === 'Favorites' ||
        activeCategory === 'Recent')
    ) {
      setActiveCategory('All');
    }
    setExpandedRowKey(null);
  };

  const hasGeminiKey = geminiApiKey.trim().length > 0;

  const handleOpenAiQuickLog = () => {
    hapticTap();
    playTap();
    if (!hasGeminiKey) {
      setAiGuardNotice((prev) => (prev === 'no-key' ? null : 'no-key'));
      return;
    }
    if (!isOnline) {
      setAiGuardNotice((prev) => (prev === 'offline' ? null : 'offline'));
      return;
    }
    setAiGuardNotice(null);
    setExpandedRowKey(null);
    setView('ai');
  };

  const handleConfirmAiEntries = (entries: ConfirmedAiLogEntry[]) => {
    playMealLogged();
    onLogAiEntries(selectedMeal, entries);
    onClose();
  };

  const handleOpenCreateForm = (initialName = '') => {
    playTap();
    setPrefillName(initialName.trim());
    setExpandedRowKey(null);
    setView('create');
  };

  const handleSaveCustomFood = (food: MyFCDFood, alsoLogToMeal: boolean) => {
    if (alsoLogToMeal) {
      playMealLogged();
    } else {
      playTap();
    }
    onCreateCustomFood(food, alsoLogToMeal);
    if (alsoLogToMeal) {
      onClose();
      return;
    }

    setView('search');
    setPrefillName('');
    setQuery('');
    setActiveCategory('All');
    setActiveSource('All');
    triggerToast(`Saved ${food.name} to My Foods`);
  };

  const handleQuickAdd = (
    rowKey: string,
    food: MyFCDFood,
    servingsToLog = 1
  ) => {
    playMealLogged();
    onAddFood(selectedMeal, food, servingsToLog);
    setJustAddedRowKey(rowKey);
    if (checkTimerRef.current) window.clearTimeout(checkTimerRef.current);
    checkTimerRef.current = window.setTimeout(() => {
      setJustAddedRowKey((prev) => (prev === rowKey ? null : prev));
    }, 900);

    const loggedCalories = Math.round(food.calories * servingsToLog);
    const portionTag = servingsToLog !== 1 ? `${servingsToLog}× · ` : '';
    triggerToast(
      `Added ${food.name} (${portionTag}${formatEnergy(loggedCalories, energyUnit)}) to ${activeMealLabel}`
    );
  };

  const handleConfirmAdd = (
    rowKey: string,
    food: MyFCDFood,
    defaultServings = 1
  ) => {
    const servings = servingsByRow[rowKey] ?? defaultServings;
    playMealLogged();
    onAddFood(selectedMeal, food, servings);
    setExpandedRowKey(null);
    onClose();
  };

  const handleToggleExpand = (rowKey: string, defaultServings = 1) => {
    playTap();
    setExpandedRowKey((prev) => (prev === rowKey ? null : rowKey));
    setServingsByRow((prev) =>
      prev[rowKey] ? prev : { ...prev, [rowKey]: defaultServings }
    );
  };

  const handleDeleteCustom = (food: MyFCDFood) => {
    playDelete();
    onDeleteCustomFood(food.id);
    setExpandedRowKey(null);
    triggerToast(`Removed ${food.name} from My Foods`);
  };

  const renderRow = (
    rowKey: string,
    food: MyFCDFood,
    idx: number,
    rememberedServings?: number
  ) => {
    const defaultServings = rememberedServings ?? 1;
    return (
      <FoodSearchRow
        key={rowKey}
        food={food}
        energyUnit={energyUnit}
        mealLabel={activeMealLabel}
        isFirst={idx === 0}
        isExpanded={expandedRowKey === rowKey}
        isJustAdded={justAddedRowKey === rowKey}
        isFavorite={favoriteIdSet.has(food.id)}
        servings={servingsByRow[rowKey] ?? defaultServings}
        rememberedServings={rememberedServings}
        onToggleFavorite={() => onToggleFavorite(food.id)}
        onToggleExpand={() => handleToggleExpand(rowKey, defaultServings)}
        onChangeServings={(next) =>
          setServingsByRow((prev) => ({
            ...prev,
            [rowKey]: next,
          }))
        }
        onQuickAdd={() => handleQuickAdd(rowKey, food, defaultServings)}
        onConfirmAdd={() => handleConfirmAdd(rowKey, food, defaultServings)}
        onDeleteCustom={
          food.isCustom ? () => handleDeleteCustom(food) : undefined
        }
      />
    );
  };

  const displayedFavorites = showAllFavorites
    ? favoriteFoods
    : favoriteFoods.slice(0, COMPACT_SECTION_LIMIT);

  const displayedRecents = showAllRecents
    ? resolvedRecents
    : resolvedRecents.slice(0, COMPACT_SECTION_LIMIT);

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="add-food-sheet-title"
      dismissLabel="Dismiss add food sheet"
      maxHeightClass="max-h-[88dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Top Chrome (drag-to-dismiss handle on grabber + title row) */}
          <div className="shrink-0 bg-[#F2F2F7]/90 dark:bg-[#1C1C1E]/90 border-b border-black/[0.05] dark:border-white/10">
            {/* Centered Top Drag-Handle Pill */}
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
            </div>

          {view === 'search' ? (
            <>
              {/* Search View Header */}
              <div className="flex items-center justify-between gap-2 px-4 py-1.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-11 min-w-[72px] flex items-center justify-start text-[16px] font-normal text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white active:opacity-60 transition"
                >
                  Done
                </button>

                <div className="text-center min-w-0">
                  <h2
                    id="add-food-sheet-title"
                    className="text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white leading-tight truncate"
                  >
                    Add to {activeMealLabel}
                  </h2>
                  {dateLabel && (
                    <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-none">
                      Logging for {dateLabel}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenCreateForm(query)}
                  className="min-h-11 min-w-[72px] flex items-center justify-end gap-0.5 text-[15px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 whitespace-nowrap transition"
                >
                  <Plus className="h-4 w-4" strokeWidth={2.4} />
                  <span>Custom</span>
                </button>
              </div>

              <div className="px-4 pt-1 pb-3 space-y-2.5">
                {/* iOS UISegmentedControl for Meal Selection */}
                <div
                  role="radiogroup"
                  aria-label="Select meal"
                  className="grid grid-cols-4 gap-0.5 rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5"
                >
                  {MEAL_OPTIONS.map((option) => {
                    const isSelected = option.id === selectedMeal;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => onSelectMeal(option.id)}
                        className={`min-h-9 rounded-[8px] px-1.5 text-[13px] font-semibold tracking-[-0.01em] transition active:scale-[0.98] ${
                          isSelected
                            ? 'bg-white dark:bg-[#636366] text-[#1C1C1E] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                            : 'text-[#1C1C1E]/70 dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>

                {/* iOS Search Bar */}
                <div className="relative flex items-center">
                  <Search
                    className="pointer-events-none absolute left-3 h-[16px] w-[16px] text-[#8E8E93] dark:text-[#98989D]"
                    strokeWidth={2}
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search MyFCD, SG HPB, USDA, or custom foods"
                    aria-label="Search MyFCD, SG HPB, USDA, or custom foods"
                    className="w-full h-11 rounded-[12px] bg-[#767680]/12 dark:bg-[#2C2C2E] pl-9 pr-11 text-[15px] text-[#1C1C1E] dark:text-white placeholder:text-[#8E8E93] dark:placeholder:text-[#636366] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 dark:focus:ring-[#0A84FF]/40 transition"
                  />
                  {query.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        searchInputRef.current?.focus();
                      }}
                      aria-label="Clear search"
                      className="absolute right-0.5 flex h-10 w-10 items-center justify-center rounded-full text-[#8E8E93] dark:text-[#98989D] active:scale-90 transition"
                    >
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#8E8E93]/25 dark:bg-white/20 text-[#1C1C1E] dark:text-white">
                        <X className="h-3 w-3" strokeWidth={2.5} />
                      </span>
                    </button>
                  )}
                </div>

                {/* Apple Intelligence Iridescent AI Quick-Log Entry Pill */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleOpenAiQuickLog}
                    className="w-full min-h-11 rounded-[13px] bg-gradient-to-r from-[#007AFF]/15 via-[#AF52DE]/15 to-[#FF2D55]/15 dark:from-[#0A84FF]/22 dark:via-[#BF5AF2]/22 dark:to-[#FF375F]/20 border border-[#AF52DE]/22 dark:border-[#BF5AF2]/30 px-3 py-2 flex items-center justify-between gap-2.5 text-left active:scale-[0.985] transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-white/80 dark:bg-[#2C2C2E]/90 text-[#AF52DE] dark:text-[#DA8FFF] shadow-xs">
                        <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold tracking-[-0.01em] text-[#1C1C1E] dark:text-white leading-tight flex items-center gap-1.5">
                          <span>AI Quick-Log</span>
                          <Camera
                            className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#64D2FF] shrink-0"
                            strokeWidth={2.1}
                          />
                        </p>
                        <p className="text-[11px] text-[#636366] dark:text-[#AEAEB2] truncate mt-0.5">
                          Snap a meal photo or describe it in plain words
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-[#8944AB] dark:text-[#DA8FFF]"
                      strokeWidth={2.2}
                    />
                  </button>

                  {/* Inline No-Key or Offline Guard Prompt */}
                  {aiGuardNotice === 'no-key' && (
                    <div
                      role="status"
                      className="rounded-[13px] bg-white dark:bg-[#2C2C2E] border border-[#AF52DE]/25 dark:border-[#BF5AF2]/35 p-3 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <KeyRound
                          className="h-4 w-4 shrink-0 text-[#AF52DE] dark:text-[#DA8FFF]"
                          strokeWidth={2}
                        />
                        <p className="text-[12px] text-[#1C1C1E] dark:text-white leading-snug">
                          Add a Gemini API key to estimate meals with AI.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          hapticTap();
                          setAiGuardNotice(null);
                          onOpenAiCoachSetup();
                        }}
                        className="shrink-0 min-h-8 px-2.5 rounded-lg bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[11.5px] font-semibold whitespace-nowrap active:scale-95 transition"
                      >
                        Add Gemini Key in Profile
                      </button>
                    </div>
                  )}

                  {aiGuardNotice === 'offline' && (
                    <div
                      role="status"
                      className="rounded-[13px] bg-[#FF9500]/12 dark:bg-[#FF9F0A]/18 border border-[#FF9500]/25 dark:border-[#FF9F0A]/30 px-3 py-2 flex items-center gap-2 text-[12px] font-semibold text-[#B25000] dark:text-[#FFB340]"
                    >
                      <WifiOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                      <span>Requires internet connection</span>
                    </div>
                  )}
                </div>

                {/* Horizontally Scrollable Category Filter Pills */}
                <div
                  role="tablist"
                  aria-label="Filter foods by category"
                  className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-0.5"
                >
                  {CATEGORY_CHIPS.map((category) => {
                    const isSelected = activeCategory === category;
                    return (
                      <button
                        key={category}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => handleSelectCategory(category)}
                        className={`shrink-0 min-h-9 rounded-full px-3.5 text-[13px] font-semibold tracking-[-0.01em] whitespace-nowrap active:scale-[0.97] transition ${
                          isSelected
                            ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                            : 'bg-white dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-white border border-black/[0.06] dark:border-white/10'
                        }`}
                      >
                        {category}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* Create Custom Food Header */
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 pb-2.5">
              <button
                type="button"
                onClick={() => setView('search')}
                className="min-h-11 min-w-[72px] flex items-center justify-start gap-0.5 text-[16px] font-normal text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
              >
                <ChevronLeft className="h-5 w-5 -ml-1" strokeWidth={2.2} />
                <span>Back</span>
              </button>

              <div className="text-center min-w-0">
                <h2
                  id="add-food-sheet-title"
                  className="text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white leading-tight whitespace-nowrap"
                >
                  {view === 'ai' ? 'AI Quick-Log' : 'New Custom Food'}
                </h2>
                <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-none">
                  {dateLabel
                    ? `${activeMealLabel} · ${dateLabel}`
                    : activeMealLabel}
                </p>
              </div>

              <div className="min-w-[72px]" aria-hidden="true" />
            </div>
          )}
        </div>

        {/* Scrollable Sheet Body */}
        {view === 'search' ? (
          <div className="relative flex-1 min-h-0 flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-3 pb-16 space-y-4">
              {/* Dedicated Recent Tab View */}
              {activeCategory === 'Recent' && !isSearching ? (
                <section aria-label="Recent foods" className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                      <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                      Recent Foods
                    </span>
                    <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums">
                      {resolvedRecents.length}{' '}
                      {resolvedRecents.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  {resolvedRecents.length > 0 ? (
                    <ul className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                      {resolvedRecents.map((entry, idx) =>
                        renderRow(
                          `recent-tab-${entry.foodId}`,
                          entry.food,
                          idx,
                          entry.lastServings
                        )
                      )}
                    </ul>
                  ) : (
                    <div className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-5 py-8 text-center space-y-2">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#8E8E93] dark:text-[#98989D]">
                        <Clock className="h-5 w-5" strokeWidth={1.85} />
                      </div>
                      <p className="text-[16px] font-semibold text-[#1C1C1E] dark:text-white">
                        No recent foods yet
                      </p>
                      <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D]">
                        Foods you log appear here with your last portion for
                        one-tap re-logging.
                      </p>
                    </div>
                  )}
                </section>
              ) : activeCategory === 'Favorites' && !isSearching ? (
                /* Dedicated Favorites Tab View */
                <section aria-label="Favorite foods" className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                      <Star
                        className="h-3.5 w-3.5 text-[#FFCC00] fill-[#FFCC00] dark:text-[#FFD60A] dark:fill-[#FFD60A]"
                        strokeWidth={2}
                      />
                      Favorites
                    </span>
                    <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums">
                      {favoriteFoods.length}{' '}
                      {favoriteFoods.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>

                  {favoriteFoods.length > 0 ? (
                    <ul className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                      {favoriteFoods.map((food, idx) =>
                        renderRow(`fav-tab-${food.id}`, food, idx)
                      )}
                    </ul>
                  ) : (
                    <div className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-5 py-8 text-center space-y-2">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#FFCC00]/12 dark:bg-[#FFD60A]/20 text-[#FFCC00] dark:text-[#FFD60A]">
                        <Star className="h-5 w-5" strokeWidth={2} />
                      </div>
                      <p className="text-[16px] font-semibold text-[#1C1C1E] dark:text-white">
                        No favorites yet
                      </p>
                      <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D]">
                        Tap the star icon on any food to pin your go-to meals
                        here.
                      </p>
                    </div>
                  )}
                </section>
              ) : (
                <>
                  {/* Default Overview: Compact Favorites Section */}
                  {isDefaultOverview && favoriteFoods.length > 0 && (
                    <section aria-label="Favorites" className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                          <Star
                            className="h-3.5 w-3.5 text-[#FFCC00] fill-[#FFCC00] dark:text-[#FFD60A] dark:fill-[#FFD60A]"
                            strokeWidth={2}
                          />
                          Favorites
                          <span className="tabular-nums font-medium">
                            ({favoriteFoods.length})
                          </span>
                        </span>
                        {favoriteFoods.length > COMPACT_SECTION_LIMIT && (
                          <button
                            type="button"
                            onClick={() =>
                              setShowAllFavorites((prev) => !prev)
                            }
                            className="text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
                          >
                            {showAllFavorites ? 'Show Less' : 'Show All'}
                          </button>
                        )}
                      </div>

                      <ul className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                        {displayedFavorites.map((food, idx) =>
                          renderRow(`fav-${food.id}`, food, idx)
                        )}
                      </ul>
                    </section>
                  )}

                  {/* Default Overview: Compact Recent Section */}
                  {isDefaultOverview && resolvedRecents.length > 0 && (
                    <section aria-label="Recent" className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                          <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                          Recent
                          <span className="tabular-nums font-medium">
                            ({resolvedRecents.length})
                          </span>
                        </span>
                        {resolvedRecents.length > COMPACT_SECTION_LIMIT && (
                          <button
                            type="button"
                            onClick={() => setShowAllRecents((prev) => !prev)}
                            className="text-[12px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
                          >
                            {showAllRecents ? 'Show Less' : 'Show All'}
                          </button>
                        )}
                      </div>

                      <ul className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                        {displayedRecents.map((entry, idx) =>
                          renderRow(
                            `rec-${entry.foodId}`,
                            entry.food,
                            idx,
                            entry.lastServings
                          )
                        )}
                      </ul>
                    </section>
                  )}

                  {/* Main All Foods / Unified Search Section */}
                  <section aria-label="All foods" className="space-y-2.5">
                    {isDefaultOverview &&
                      (favoriteFoods.length > 0 ||
                        resolvedRecents.length > 0) && (
                        <p className="px-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                          All Foods
                        </p>
                      )}

                    {/* Source Filter Bar + Result Count */}
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <div
                        role="radiogroup"
                        aria-label="Filter by nutrition database"
                        className="inline-flex items-center gap-1"
                      >
                        {(hasImportedSourceItems
                          ? [
                              ...SOURCE_CHIPS,
                              { id: 'Imported' as const, label: 'Imported' },
                            ]
                          : SOURCE_CHIPS
                        ).map((chip) => {
                          const isSelected = activeSource === chip.id;
                          return (
                            <button
                              key={chip.id}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => handleSelectSource(chip.id)}
                              className={`min-h-7 rounded-full px-2.5 text-[11px] font-semibold whitespace-nowrap active:scale-[0.96] transition ${
                                isSelected
                                  ? 'bg-[#1C1C1E] dark:bg-white text-white dark:text-[#1C1C1E]'
                                  : 'bg-black/[0.05] dark:bg-[#2C2C2E] text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
                              }`}
                            >
                              {chip.label}
                            </button>
                          );
                        })}
                      </div>

                      <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums whitespace-nowrap">
                        {countLabel}
                      </span>
                    </div>

                    {filteredFoods.length > 0 ? (
                      <>
                        <ul className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                          {visibleFoods.map((food, idx) =>
                            renderRow(`all-${food.id}`, food, idx)
                          )}
                        </ul>

                        {hasMoreResults && (
                          <p className="rounded-[12px] bg-white/80 dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-3.5 py-2.5 text-center text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums">
                            Showing first {MAX_VISIBLE_FOOD_RESULTS} of{' '}
                            {filteredFoods.length} results — type in search to
                            narrow results.
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="rounded-[16px] bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 px-5 py-8 text-center space-y-3">
                        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F2F2F7] dark:bg-[#1C1C1E] text-[#8E8E93] dark:text-[#98989D]">
                          {activeCategory === 'My Foods' && !isSearching ? (
                            <Sparkles className="h-5 w-5" strokeWidth={1.85} />
                          ) : (
                            <Search className="h-5 w-5" strokeWidth={1.85} />
                          )}
                        </div>
                        <div>
                          <p className="text-[16px] font-semibold text-[#1C1C1E] dark:text-white">
                            {activeCategory === 'My Foods' && !isSearching
                              ? 'No custom foods yet'
                              : 'No foods found'}
                          </p>
                          <p className="text-[13px] text-[#8E8E93] dark:text-[#98989D] mt-1">
                            {activeCategory === 'My Foods' && !isSearching
                              ? 'Save your homemade dishes or local drinks to log them in one tap.'
                              : `No matches for “${trimmedQuery}”${
                                  activeSource !== 'All'
                                    ? ` in ${activeSource}`
                                    : ''
                                }${
                                  activeCategory !== 'All'
                                    ? ` · ${activeCategory}`
                                    : ''
                                }.`}
                          </p>
                        </div>
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => handleOpenCreateForm(query)}
                            className="inline-flex items-center justify-center gap-1.5 min-h-11 px-4 rounded-[12px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[14px] font-semibold active:scale-[0.98] transition"
                          >
                            <Plus className="h-4 w-4" strokeWidth={2.2} />
                            Create Custom Food
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </>
              )}

              <p className="px-2 pt-1 pb-safe text-center text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                Tap a food to adjust servings, star to favorite, or tap + for
                one-tap logging.
              </p>
            </div>

            {/* Floating Pill Toast for Multi-Item One-Tap Re-Logging */}
            {toastMessage && (
              <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center z-30">
                <div
                  role="status"
                  aria-live="polite"
                  className="inline-flex max-w-full items-center gap-2 rounded-full bg-[#1C1C1E]/92 dark:bg-[#2C2C2E]/95 border border-transparent dark:border-white/15 backdrop-blur-md px-4 py-2.5 text-[13px] font-medium text-white shadow-lg animate-ios-fade"
                >
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#34C759] dark:text-[#30D158]"
                    strokeWidth={2.3}
                  />
                  <span className="truncate">{toastMessage}</span>
                </div>
              </div>
            )}
          </div>
        ) : view === 'ai' ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-6">
            <AiQuickLogView
              apiKey={geminiApiKey}
              isOnline={isOnline}
              mealLabel={activeMealLabel}
              energyUnit={energyUnit}
              initialDescription={query.trim()}
              onOpenAiCoachSetup={onOpenAiCoachSetup}
              onConfirmLogItems={handleConfirmAiEntries}
            />
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-6">
            <CustomFoodForm
              initialName={prefillName}
              mealLabel={activeMealLabel}
              dateLabel={dateLabel}
              energyUnit={energyUnit}
              onSave={handleSaveCustomFood}
            />
          </div>
        )}
        </>
      )}
    </MotionSheet>
  );
}
