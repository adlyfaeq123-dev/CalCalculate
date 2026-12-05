import { ChevronRight } from 'lucide-react';
import {
  formatEnergy,
  formatEnergyNumber,
  type EnergyUnit,
} from '../../utils/energyUtils';
import type { DailyProgressPoint } from '../../utils/progress';

interface DailyBreakdownListProps {
  points: DailyProgressPoint[]; // Most recent first
  energyUnit: EnergyUnit;
  onSelectDay: (dateKey: string) => void;
}

export function DailyBreakdownList({
  points,
  energyUnit,
  onSelectDay,
}: DailyBreakdownListProps) {
  return (
    <section aria-label="Daily breakdown" className="space-y-2.5">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white">
          Daily Breakdown
        </h2>
        <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
          Tap to open
        </span>
      </div>

      <div className="glass-card rounded-2xl overflow-hidden transition-colors duration-200">
        {points.map((point, idx) => {
          let statusText = 'No logs';
          let statusColor = 'text-[#8E8E93] dark:text-[#98989D]';
          let dotColor = 'bg-[#D1D1D6] dark:bg-[#48484A]';

          if (point.hasLogs) {
            if (point.withinGoal) {
              statusText = `${formatEnergy(point.remaining, energyUnit)} left`;
              statusColor = 'text-[#248A3D] dark:text-[#30D158]';
              dotColor = 'bg-[#34C759] dark:bg-[#30D158]';
            } else {
              statusText = `${formatEnergy(point.overBy, energyUnit)} over`;
              statusColor = 'text-[#FF3B30] dark:text-[#FF453A]';
              dotColor = 'bg-[#FF3B30] dark:bg-[#FF453A]';
            }
          }

          return (
            <div key={point.dateKey} className="pl-4 pr-3">
              <button
                type="button"
                onClick={() => onSelectDay(point.dateKey)}
                className={`w-full min-h-[58px] flex items-center justify-between gap-3 py-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.04] active:scale-[0.985] active:bg-black/[0.03] dark:active:bg-white/[0.08] transition ${
                  idx > 0 ? 'border-t border-gray-100 dark:border-[#38383A]' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full shrink-0 ${dotColor}`}
                  />
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium tracking-[-0.01em] text-[#1C1C1E] dark:text-white truncate leading-tight">
                      {point.listLabel}
                    </p>
                    <p
                      className={`text-[12px] font-medium tabular-nums mt-0.5 leading-tight ${statusColor}`}
                    >
                      {statusText}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`text-[15px] font-semibold tabular-nums whitespace-nowrap ${
                      point.hasLogs
                        ? 'text-[#1C1C1E] dark:text-white'
                        : 'text-[#8E8E93] dark:text-[#98989D]'
                    }`}
                  >
                    {formatEnergyNumber(point.calories, energyUnit)}
                    <span className="text-[12px] font-normal text-[#8E8E93] dark:text-[#98989D] ml-1">
                      {energyUnit}
                    </span>
                  </span>
                  <ChevronRight
                    className="h-4 w-4 text-[#C7C7CC] dark:text-[#48484A]"
                    strokeWidth={2.1}
                  />
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
