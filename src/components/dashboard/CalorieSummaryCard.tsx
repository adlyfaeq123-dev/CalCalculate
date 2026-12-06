import { motion } from 'framer-motion';
import { Flame, Pencil } from 'lucide-react';
import type { CalorieStatus, CalorieSummary } from '../../types/nutrition';
import {
  formatEnergy,
  toDisplayEnergy,
  type EnergyUnit,
} from '../../utils/energyUtils';
import { hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import { AnimatedNumber } from '../ui/AnimatedNumber';
import { CalorieRing } from './CalorieRing';

interface CalorieSummaryCardProps {
  summary: CalorieSummary;
  energyUnit: EnergyUnit;
  onEditGoal: () => void;
  onToggleEnergyUnit: () => void;
}

const STATUS_STYLE: Record<
  CalorieStatus,
  {
    label: string;
    accentText: string;
    pillBg: string;
    dotBg: string;
  }
> = {
  'on-track': {
    label: 'On Track',
    accentText: 'text-[#EC4899] dark:text-[#F97316]',
    pillBg:
      'bg-[#1B4332]/12 dark:bg-[#3B82F6]/20 text-[#143A2C] dark:text-[#60A5FA]',
    dotBg: 'bg-[#1B4332] dark:bg-[#3B82F6]',
  },
  approaching: {
    label: 'Near Limit',
    accentText: 'text-[#EC4899] dark:text-[#F97316]',
    pillBg:
      'bg-[#EC4899]/14 dark:bg-[#F97316]/20 text-[#DB2777] dark:text-[#FB923C]',
    dotBg: 'bg-[#EC4899] dark:bg-[#F97316]',
  },
  exceeded: {
    label: 'Over Limit',
    accentText: 'text-[#DC2626] dark:text-[#F87171]',
    pillBg:
      'bg-[#EF4444]/14 dark:bg-[#EF4444]/20 text-[#DC2626] dark:text-[#F87171]',
    dotBg: 'bg-[#EF4444] dark:bg-[#F87171]',
  },
};

export function CalorieSummaryCard({
  summary,
  energyUnit,
  onEditGoal,
  onToggleEnergyUnit,
}: CalorieSummaryCardProps) {
  const style = STATUS_STYLE[summary.status];
  const isExceeded = summary.status === 'exceeded';

  const takenDisplay = Math.abs(toDisplayEnergy(summary.taken, energyUnit));
  const remainingDisplay = Math.abs(
    toDisplayEnergy(isExceeded ? summary.overBy : summary.remaining, energyUnit)
  );
  const goalDisplay = Math.abs(toDisplayEnergy(summary.goal, energyUnit));

  const macroRows = [
    {
      id: 'protein',
      label: 'Protein',
      taken: summary.macros.taken.protein,
      target: summary.macros.targets.protein,
      barColor:
        'bg-gradient-to-r from-[#2D6A4F] to-[#1B4332] dark:from-[#2563EB] dark:to-[#60A5FA] shadow-[0_0_6px_rgba(27,67,50,0.3)] dark:shadow-[0_0_8px_rgba(59,130,246,0.45)]',
      pillClass:
        'bg-[#1B4332]/12 dark:bg-[#3B82F6]/20 text-[#143A2C] dark:text-[#60A5FA]',
    },
    {
      id: 'carbs',
      label: 'Carbs',
      taken: summary.macros.taken.carbs,
      target: summary.macros.targets.carbs,
      barColor:
        'bg-gradient-to-r from-[#EC4899] to-[#FF2D87] dark:from-[#F97316] dark:to-[#FB923C] shadow-[0_0_6px_rgba(236,72,153,0.35)] dark:shadow-[0_0_8px_rgba(249,115,22,0.45)]',
      pillClass:
        'bg-[#EC4899]/14 dark:bg-[#F97316]/20 text-[#DB2777] dark:text-[#FB923C]',
    },
    {
      id: 'fat',
      label: 'Fat',
      taken: summary.macros.taken.fat,
      target: summary.macros.targets.fat,
      barColor:
        'bg-gradient-to-r from-[#52796F] to-[#3D5A52] dark:from-[#60A5FA]/80 dark:to-[#94A3B8] shadow-[0_0_5px_rgba(82,121,111,0.28)] dark:shadow-[0_0_6px_rgba(148,163,184,0.35)]',
      pillClass:
        'bg-[#52796F]/14 dark:bg-[#94A3B8]/18 text-[#4A6358] dark:text-[#94A3B8]',
    },
  ];

  return (
    <section
      aria-label="Daily calorie summary"
      className="glass-card rounded-[22px] p-5 overflow-hidden transition-colors duration-200"
    >
      {/* Subtle Glossy Specular Top Highlight */}
      <div aria-hidden="true" className="glass-sheen" />

      <div className="relative z-10">
        {/* Apple Health Card Header */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-1.5 min-w-0">
            <Flame
              className={`h-[17px] w-[17px] shrink-0 ${style.accentText}`}
              strokeWidth={2}
            />
            <span
              className={`text-[15px] font-semibold tracking-[-0.015em] whitespace-nowrap ${style.accentText}`}
            >
              Calories
            </span>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-semibold whitespace-nowrap tabular-nums ${style.pillBg}`}
          >
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${style.dotBg}`}
            />
            {style.label} · {summary.percentage}%
          </span>
        </div>

        {/* Apple Fitness Circular Ring */}
        <div className="flex justify-center py-1">
          <CalorieRing
            progress={summary.ringProgress}
            remaining={summary.remaining}
            overBy={summary.overBy}
            status={summary.status}
            energyUnit={energyUnit}
            onToggleEnergyUnit={onToggleEnergyUnit}
          />
        </div>

        {/* Three Key Energy Figures with Rolling Counters & Hairline Dividers */}
        <div className="mt-5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08] grid grid-cols-3 divide-x divide-black/[0.06] dark:divide-white/[0.08]">
          <div className="flex flex-col items-center justify-center text-center px-1 py-1">
            <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
              Taken
            </span>
            <AnimatedNumber
              value={takenDisplay}
              className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white whitespace-nowrap mt-0.5 leading-tight"
            />
            <button
              type="button"
              onClick={() => {
                hapticTap();
                playTap();
                onToggleEnergyUnit();
              }}
              aria-label={`Toggle energy unit, currently ${energyUnit}`}
              className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] hover:text-[#007AFF] dark:hover:text-[#0A84FF] px-1.5 rounded active:scale-95 transition mt-0.5"
            >
              {energyUnit}
            </button>
          </div>

          <div className="flex flex-col items-center justify-center text-center px-1 py-1">
            <span className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] whitespace-nowrap">
              {isExceeded ? 'Over Goal' : 'Remaining'}
            </span>
            <AnimatedNumber
              value={remainingDisplay}
              format={(val) =>
                `${isExceeded ? '+' : ''}${Math.round(val).toLocaleString('en-US')}`
              }
              className={`font-display text-[19px] font-bold tracking-[-0.02em] whitespace-nowrap mt-0.5 leading-tight ${style.accentText}`}
            />
            <button
              type="button"
              onClick={() => {
                hapticTap();
                playTap();
                onToggleEnergyUnit();
              }}
              aria-label={`Toggle energy unit, currently ${energyUnit}`}
              className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] hover:text-[#007AFF] dark:hover:text-[#0A84FF] px-1.5 rounded active:scale-95 transition mt-0.5"
            >
              {energyUnit}
            </button>
          </div>

          <div className="flex items-center justify-center px-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              transition={{ type: 'spring', stiffness: 450, damping: 28 }}
              onClick={() => {
                hapticTap();
                playTap();
                onEditGoal();
              }}
              aria-label={`Edit Daily Goal, currently ${formatEnergy(summary.goal, energyUnit)}`}
              className="w-full min-h-14 flex flex-col items-center justify-center text-center rounded-[12px] py-1 px-1.5 hover:bg-black/[0.03] dark:hover:bg-white/[0.06] transition-colors"
            >
              <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D] whitespace-nowrap">
                Goal
                <Pencil
                  className="h-[11px] w-[11px] shrink-0 text-[#007AFF] dark:text-[#0A84FF]"
                  strokeWidth={2.1}
                />
              </span>
              <AnimatedNumber
                value={goalDisplay}
                className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white whitespace-nowrap mt-0.5 leading-tight"
              />
              <span className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                {energyUnit}
              </span>
            </motion.button>
          </div>
        </div>

        {/* Apple-Style Staggered Spring Mini Macro Progress Bars */}
        <div
          aria-label="Daily macronutrients"
          className="mt-3.5 pt-3.5 border-t border-black/[0.06] dark:border-white/[0.08] grid grid-cols-3 gap-3"
        >
          {macroRows.map((macro, idx) => {
            const percent =
              macro.target > 0
                ? Math.min(Math.max((macro.taken / macro.target) * 100, 0), 100)
                : 0;

            return (
              <div key={macro.id} className="min-w-0">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-semibold leading-none ${macro.pillClass}`}
                >
                  {macro.label}
                </span>

                <div
                  role="progressbar"
                  aria-label={`${macro.label}: ${macro.taken}g of ${macro.target}g`}
                  aria-valuenow={macro.taken}
                  aria-valuemin={0}
                  aria-valuemax={macro.target}
                  className="mt-2 h-2 w-full rounded-full bg-black/[0.06] dark:bg-white/10 overflow-hidden"
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percent}%` }}
                    transition={{
                      type: 'spring',
                      stiffness: 260,
                      damping: 28,
                      delay: idx * 0.055,
                    }}
                    className={`h-full rounded-full ${macro.barColor}`}
                  />
                </div>

                <p className="mt-1.5 text-[12px] tabular-nums leading-tight whitespace-nowrap">
                  <AnimatedNumber
                    value={macro.taken}
                    format={(val) => `${Math.round(val)}g`}
                    className="font-semibold text-[#1C1C1E] dark:text-white"
                  />
                  <span className="text-[#8E8E93] dark:text-[#98989D]">
                    {' '}
                    / {macro.target}g
                  </span>
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
