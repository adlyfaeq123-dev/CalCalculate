import type { WeightByDate, WeightGoal } from '../../types/nutrition';
import type { InsightsReport } from '../../utils/aiInsightsEngine';
import type { EnergyUnit } from '../../utils/energyUtils';
import type { WeeklyProgressSummary } from '../../utils/progress';
import { AiInsightsCard } from '../progress/AiInsightsCard';
import { BodyWeightCard } from '../progress/BodyWeightCard';
import { DailyBreakdownList } from '../progress/DailyBreakdownList';
import { ProgressHighlights } from '../progress/ProgressHighlights';
import { WeeklyCalorieChart } from '../progress/WeeklyCalorieChart';

interface ProgressTabProps {
  progress: WeeklyProgressSummary;
  dailyGoal: number;
  energyUnit: EnergyUnit;
  insightsReport: InsightsReport;
  weightGoal: WeightGoal;
  weightByDate: WeightByDate;
  todayDate: string;
  hasGeminiKey: boolean;
  isRefreshingInsights: boolean;
  aiNotice: string | null;
  onCycleWeightGoal: () => void;
  onRefreshInsights: () => void;
  onOpenLogWeight: (initialDate?: string) => void;
  onJumpToDate: (dateKey: string) => void;
}

export function ProgressTab({
  progress,
  dailyGoal,
  energyUnit,
  insightsReport,
  weightGoal,
  weightByDate,
  todayDate,
  hasGeminiKey,
  isRefreshingInsights,
  aiNotice,
  onCycleWeightGoal,
  onRefreshInsights,
  onOpenLogWeight,
  onJumpToDate,
}: ProgressTabProps) {
  return (
    <div className="space-y-4">
      <AiInsightsCard
        report={insightsReport}
        weightGoal={weightGoal}
        hasGeminiKey={hasGeminiKey}
        isRefreshing={isRefreshingInsights}
        aiNotice={aiNotice}
        onCycleWeightGoal={onCycleWeightGoal}
        onRefresh={onRefreshInsights}
      />

      <WeeklyCalorieChart
        points={progress.points}
        sevenDayAverage={progress.sevenDayAverage}
        dailyGoal={dailyGoal}
        energyUnit={energyUnit}
      />

      <BodyWeightCard
        weightByDate={weightByDate}
        weightGoal={weightGoal}
        todayDate={todayDate}
        onOpenLogWeight={onOpenLogWeight}
      />

      <ProgressHighlights
        goalStreak={progress.goalStreak}
        daysLoggedCount={progress.daysLoggedCount}
        totalWeeklyCalories={progress.totalWeeklyCalories}
        energyUnit={energyUnit}
      />

      <DailyBreakdownList
        points={progress.breakdownPoints}
        energyUnit={energyUnit}
        onSelectDay={onJumpToDate}
      />
    </div>
  );
}
