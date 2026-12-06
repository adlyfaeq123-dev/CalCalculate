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
      <div className="glass-card rounded-2xl p-4 flex flex-col justify-between min-h-[112px] overflow-hidden transition-colors duration-200">
        <div className="flex items-center gap-1.5">
          <Flame
            className={`h-[14px] w-[14px] shrink-0 ${
              goalStreak > 0
                ? 'text-[#E11D74] dark:text-[#F97316]'
                : 'text-[#5C7267] dark:text-[#8E8E93]'
            }`}
            strokeWidth={2}
          />
          <span
            className={`text-[11px] font-semibold uppercase tracking-[0.06em] truncate ${
              goalStreak > 0
                ? 'text-[#E11D74] dark:text-[#F97316]'
                : 'text-[#5C7267] dark:text-[#8E8E93]'
            }`}
          >
            Goal Streak
          </span>
        </div>

        <div className="mt-2.5">
          <p className="font-display text-[26px] font-semibold tracking-tight text-[#143A2C] dark:text-[#F5F5F7] tabular-nums leading-none">
            {goalStreak}{' '}
            <span className="text-[14px] font-medium text-[#5C7267] dark:text-[#8E8E93]">
              {streakLabel}
            </span>
          </p>
          <p className="text-[12px] text-[#5C7267] dark:text-[#8E8E93] mt-1.5 leading-tight">
            {goalStreak > 0 ? 'Within daily goal' : 'Log within goal'}
          </p>
        </div>
      </div>

      {/* Days Logged Card */}
      <div className="glass-card rounded-2xl p-4 flex flex-col justify-between min-h-[112px] overflow-hidden transition-colors duration-200">
        <div className="flex items-center gap-1.5">
          <CalendarCheck2
            className="h-[14px] w-[14px] shrink-0 text-[#143A2C] dark:text-[#2563EB]"
            strokeWidth={2}
          />
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#143A2C] dark:text-[#2563EB] truncate">
            Days Logged
          </span>
        </div>

        <div className="mt-2.5">
          <p className="font-display text-[26px] font-semibold tracking-tight text-[#143A2C] dark:text-[#F5F5F7] tabular-nums leading-none">
            {daysLoggedCount}{' '}
            <span className="text-[14px] font-medium text-[#5C7267] dark:text-[#8E8E93]">
              / 7 Days
            </span>
          </p>
          <p className="text-[12px] text-[#5C7267] dark:text-[#8E8E93] tabular-nums mt-1.5 leading-tight truncate">
            {totalWeeklyCalories > 0
              ? `${formatEnergy(totalWeeklyCalories, energyUnit)} total`
              : 'No meals this week'}
          </p>
        </div>
      </div>
    </section>
  );
}
