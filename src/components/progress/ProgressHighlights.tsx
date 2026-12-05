import { CalendarCheck2, Flame } from 'lucide-react';
import { formatEnergy, type EnergyUnit } from '../../utils/energyUtils';

interface ProgressHighlightsProps {
  goalStreak: number;
  daysLoggedCount: number;
  totalWeeklyCalories: number;
  energyUnit: EnergyUnit;
}

export function ProgressHighlights({
  goalStreak,
  daysLoggedCount,
  totalWeeklyCalories,
  energyUnit,
}: ProgressHighlightsProps) {
  const streakLabel = goalStreak === 1 ? 'Day' : 'Days';

  return (
    <section aria-label="Weekly highlights" className="grid grid-cols-2 gap-3">
      {/* Goal Streak Card */}
      <div className="glass-card rounded-2xl p-4 flex flex-col justify-between min-h-[116px] overflow-hidden transition-colors duration-200">
        <div aria-hidden="true" className="glass-sheen" />
        <div className="relative z-10 flex items-center gap-1.5">
          <Flame
            className={`h-[16px] w-[16px] shrink-0 ${
              goalStreak > 0
                ? 'text-[#FF9500] dark:text-[#FF9F0A]'
                : 'text-[#8E8E93] dark:text-[#98989D]'
            }`}
            strokeWidth={2}
          />
          <span
            className={`text-[13px] font-semibold tracking-[-0.01em] truncate ${
              goalStreak > 0
                ? 'text-[#FF9500] dark:text-[#FF9F0A]'
                : 'text-[#8E8E93] dark:text-[#98989D]'
            }`}
          >
            Goal Streak
          </span>
        </div>

        <div className="mt-2.5">
          <p className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#1C1C1E] dark:text-white tabular-nums leading-none">
            {goalStreak}{' '}
            <span className="text-[15px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
              {streakLabel}
            </span>
          </p>
          <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-1.5 leading-tight">
            {goalStreak > 0 ? 'Within daily goal' : 'Log within goal'}
          </p>
        </div>
      </div>

      {/* Days Logged Card */}
      <div className="glass-card rounded-2xl p-4 flex flex-col justify-between min-h-[116px] overflow-hidden transition-colors duration-200">
        <div aria-hidden="true" className="glass-sheen" />
        <div className="relative z-10 flex items-center gap-1.5">
          <CalendarCheck2
            className="h-[16px] w-[16px] shrink-0 text-[#007AFF] dark:text-[#0A84FF]"
            strokeWidth={2}
          />
          <span className="text-[13px] font-semibold tracking-[-0.01em] text-[#007AFF] dark:text-[#0A84FF] truncate">
            Days Logged
          </span>
        </div>

        <div className="mt-2.5">
          <p className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#1C1C1E] dark:text-white tabular-nums leading-none">
            {daysLoggedCount}{' '}
            <span className="text-[15px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
              / 7 Days
            </span>
          </p>
          <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] tabular-nums mt-1.5 leading-tight truncate">
            {totalWeeklyCalories > 0
              ? `${formatEnergy(totalWeeklyCalories, energyUnit)} total`
              : 'No meals this week'}
          </p>
        </div>
      </div>
    </section>
  );
}
