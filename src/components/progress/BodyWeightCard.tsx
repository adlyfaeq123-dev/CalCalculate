import { useId, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Plus, Scale, TrendingDown, TrendingUp } from 'lucide-react';
import type { WeightByDate, WeightGoal } from '../../types/nutrition';
import { formatDateHeaderMeta } from '../../utils/dateUtils';
import { hapticLight, hapticTap } from '../../utils/haptics';
import { playTap } from '../../utils/soundEffects';
import {
  buildSmoothSvgPath,
  formatSignedWeightDelta,
  formatWeightKg,
  getWeightDeltaTone,
  getWeightTrendSummary,
  type WeightRangeDays,
} from '../../utils/weightUtils';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface BodyWeightCardProps {
  weightByDate: WeightByDate;
  weightGoal: WeightGoal;
  todayDate: string;
  onOpenLogWeight: (initialDate?: string) => void;
}

const RANGE_OPTIONS: { days: WeightRangeDays; label: string }[] = [
  { days: 7, label: '7D' },
  { days: 30, label: '30D' },
];

const SVG_WIDTH = 320;
const SVG_HEIGHT = 128;
const PAD_LEFT = 14;
const PAD_RIGHT = 44;
const PAD_TOP = 16;
const PAD_BOTTOM = 16;

export function BodyWeightCard({
  weightByDate,
  weightGoal,
  todayDate,
  onOpenLogWeight,
}: BodyWeightCardProps) {
  const lineGradientId = useId();
  const areaGradientId = useId();
  const [rangeDays, setRangeDays] = useState<WeightRangeDays>(7);
  const [inspectedDateKey, setInspectedDateKey] = useState<string | null>(null);

  const trend = useMemo(
    () => getWeightTrendSummary(weightByDate, rangeDays, todayDate),
    [weightByDate, rangeDays, todayDate]
  );

  const inspectedPoint = useMemo(
    () =>
      inspectedDateKey
        ? trend.points.find((pt) => pt.dateKey === inspectedDateKey) ?? null
        : null,
    [trend.points, inspectedDateKey]
  );

  const deltaTone = getWeightDeltaTone(trend.deltaKg, weightGoal);

  const deltaPillStyle =
    deltaTone === 'aligned'
      ? 'bg-[#34C759]/14 dark:bg-[#30D158]/20 text-[#1E8E3E] dark:text-[#30D158]'
      : deltaTone === 'opposite'
        ? 'bg-[#FF9500]/14 dark:bg-[#FF9F0A]/20 text-[#B25000] dark:text-[#FFB340]'
        : 'bg-black/[0.06] dark:bg-white/10 text-[#636366] dark:text-[#AEAEB2]';

  // Compute SVG geometry for smoothed trend line when 2+ points exist
  const chartGeometry = useMemo(() => {
    if (trend.points.length < 2) {
      return null;
    }

    const plotW = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
    const plotH = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;

    const rawMin = trend.minWeightKg ?? 0;
    const rawMax = trend.maxWeightKg ?? 0;
    const spread = rawMax - rawMin;
    const padding = spread < 0.6 ? 0.5 : spread * 0.22;
    const domainMin = Math.floor((rawMin - padding) * 10) / 10;
    const domainMax = Math.ceil((rawMax + padding) * 10) / 10;
    const domainSpan = Math.max(0.5, domainMax - domainMin);

    const firstDayIdx = trend.points[0].dayIndex;
    const lastDayIdx = trend.points[trend.points.length - 1].dayIndex;
    const xSpan = Math.max(1, lastDayIdx - firstDayIdx);

    const coords = trend.points.map((pt) => {
      const xRatio = (pt.dayIndex - firstDayIdx) / xSpan;
      const yRatio = (pt.weightKg - domainMin) / domainSpan;
      return {
        point: pt,
        x: PAD_LEFT + xRatio * plotW,
        y: PAD_TOP + (1 - yRatio) * plotH,
      };
    });

    const linePath = buildSmoothSvgPath(coords);
    const baselineY = SVG_HEIGHT - PAD_BOTTOM;
    const firstCoord = coords[0];
    const lastCoord = coords[coords.length - 1];
    const areaPath = `${linePath} L ${lastCoord.x.toFixed(2)} ${baselineY.toFixed(2)} L ${firstCoord.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

    return {
      coords,
      linePath,
      areaPath,
      baselineY,
      domainMin,
      domainMax,
      domainMid: Math.round(((domainMin + domainMax) / 2) * 10) / 10,
    };
  }, [trend]);

  const handleToggleRange = (days: WeightRangeDays) => {
    if (days === rangeDays) return;
    hapticLight();
    playTap();
    setRangeDays(days);
    setInspectedDateKey(null);
  };

  const handleSelectPoint = (dateKey: string) => {
    hapticTap();
    playTap();
    setInspectedDateKey((prev) => (prev === dateKey ? null : dateKey));
  };

  const latestDateMeta = trend.latestOverall
    ? formatDateHeaderMeta(trend.latestOverall.dateKey)
    : null;

  const displayedWeight = inspectedPoint
    ? inspectedPoint.weightKg
    : trend.latestOverall?.weightKg ?? null;

  return (
    <section
      aria-label="Body weight trend"
      onClick={() => {
        if (inspectedDateKey) setInspectedDateKey(null);
      }}
      className="glass-card rounded-2xl p-4 sm:p-5 overflow-hidden transition-colors duration-200"
    >
      <div aria-hidden="true" className="glass-sheen" />
      {/* Ambient Glass Wash (Light: Forest Green · Dark: Electric Blue) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(27,67,50,0.08),transparent_58%),radial-gradient(ellipse_at_bottom_right,rgba(236,72,153,0.05),transparent_55%)] dark:bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,0.16),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(59,130,246,0.10),transparent_55%)]"
      />

      <div className="relative z-10 space-y-3.5">
        {/* Header Row: Scale Badge + Title | 7D/30D Toggle + "+ Log" Pill */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#1B4332]/12 dark:bg-[#3B82F6]/20 border border-[#143A2C]/15 dark:border-[#3B82F6]/20 text-[#143A2C] dark:text-[#60A5FA] shadow-[0_0_10px_rgba(20,58,44,0.1)] dark:shadow-[0_0_12px_rgba(37,99,235,0.2)]">
              <Scale className="h-[16px] w-[16px]" strokeWidth={2} />
            </div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white leading-tight truncate">
              Body Weight
            </h2>
          </div>

          <div
            className="flex items-center gap-1.5 shrink-0"
            onClick={(event) => event.stopPropagation()}
          >
            <div
              role="radiogroup"
              aria-label="Weight trend time range"
              className="inline-flex items-center rounded-[9px] bg-[#767680]/12 dark:bg-[#767680]/26 p-0.5"
            >
              {RANGE_OPTIONS.map((option) => {
                const isSelected = rangeDays === option.days;
                return (
                  <button
                    key={option.days}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleToggleRange(option.days)}
                    className={`min-h-7 px-2 rounded-[7px] text-[11px] font-semibold tracking-[-0.01em] transition active:scale-95 ${
                      isSelected
                        ? 'bg-white dark:bg-[#636366] text-[#1C1C1E] dark:text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                        : 'text-[#636366] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.93 }}
              transition={{ type: 'spring', stiffness: 450, damping: 26 }}
              onClick={() => {
                hapticTap();
                onOpenLogWeight(inspectedPoint?.dateKey ?? todayDate);
              }}
              aria-label="Log body weight"
              className="inline-flex items-center gap-0.5 min-h-8 px-2.5 rounded-full accent-gradient-btn text-white text-[12px] font-semibold whitespace-nowrap hover:brightness-105 transition"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Log</span>
            </motion.button>
          </div>
        </div>

        {/* Key Metrics Strip: Current / Inspected Weight | Trend Change Pill */}
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <p
              className={`text-[11px] font-semibold uppercase tracking-[0.04em] leading-tight transition-colors ${
                inspectedPoint
                  ? 'accent-text'
                  : 'text-[#8E8E93] dark:text-[#98989D]'
              }`}
            >
              {inspectedPoint
                ? `${inspectedPoint.shortLabel} · ${formatWeightKg(inspectedPoint.weightKg)} kg`
                : latestDateMeta
                  ? `Latest · ${latestDateMeta.switcherLabel}`
                  : 'Current Weight'}
            </p>

            <div className="flex items-baseline gap-1 mt-1">
              {displayedWeight !== null ? (
                <>
                  <AnimatedNumber
                    value={displayedWeight}
                    format={(val) => formatWeightKg(val)}
                    className="font-display text-[30px] font-bold tracking-[-0.03em] text-[#1C1C1E] dark:text-white leading-none whitespace-nowrap"
                  />
                  <span className="text-[14px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
                    kg
                  </span>
                </>
              ) : (
                <span className="font-display text-[28px] font-bold tracking-[-0.03em] text-[#AEAEB2] dark:text-[#636366] leading-none">
                  — kg
                </span>
              )}
            </div>
          </div>

          <div
            className="flex flex-col items-end shrink-0"
            onClick={(event) => event.stopPropagation()}
          >
            {inspectedPoint ? (
              <button
                type="button"
                onClick={() => {
                  hapticTap();
                  onOpenLogWeight(inspectedPoint.dateKey);
                }}
                className="inline-flex items-center rounded-full accent-bg-soft border accent-border-soft px-2.5 py-1 text-[11px] font-semibold accent-text active:scale-95 transition"
              >
                Edit {inspectedPoint.shortLabel}
              </button>
            ) : trend.deltaKg !== null ? (
              <>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums whitespace-nowrap ${deltaPillStyle}`}
                >
                  {trend.deltaKg < -0.04 ? (
                    <TrendingDown className="h-3.5 w-3.5" strokeWidth={2.3} />
                  ) : trend.deltaKg > 0.04 ? (
                    <TrendingUp className="h-3.5 w-3.5" strokeWidth={2.3} />
                  ) : null}
                  {formatSignedWeightDelta(trend.deltaKg)}
                </span>
                <span className="text-[10.5px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-1">
                  {rangeDays}D change
                </span>
              </>
            ) : (
              <span className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                {trend.points.length === 1 ? '1 entry logged' : 'No entries yet'}
              </span>
            )}
          </div>
        </div>

        {/* Smoothed SVG Trend Line Chart vs Empty / 1-Entry Prompt */}
        {chartGeometry ? (
          <div>
            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                className="w-full h-[132px] overflow-visible select-none"
                role="img"
                aria-label={`Body weight trend over ${rangeDays} days`}
              >
                <defs>
                  <linearGradient
                    id={lineGradientId}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="var(--weight-line-start)" />
                    <stop offset="55%" stopColor="var(--weight-line-mid)" />
                    <stop offset="100%" stopColor="var(--weight-line-end)" />
                  </linearGradient>

                  <linearGradient
                    id={areaGradientId}
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="var(--weight-area-top)" stopOpacity="0.28" />
                    <stop offset="55%" stopColor="var(--weight-area-mid)" stopOpacity="0.10" />
                    <stop offset="100%" stopColor="var(--weight-area-mid)" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Subtle Horizontal Dashed Gridlines + Right-Aligned Scale Labels */}
                {[
                  { y: PAD_TOP, label: formatWeightKg(chartGeometry.domainMax) },
                  {
                    y: (PAD_TOP + chartGeometry.baselineY) / 2,
                    label: formatWeightKg(chartGeometry.domainMid),
                  },
                  {
                    y: chartGeometry.baselineY,
                    label: formatWeightKg(chartGeometry.domainMin),
                  },
                ].map((tick, idx) => (
                  <g key={idx}>
                    <line
                      x1={PAD_LEFT}
                      y1={tick.y}
                      x2={SVG_WIDTH - PAD_RIGHT}
                      y2={tick.y}
                      stroke="currentColor"
                      strokeDasharray={idx === 2 ? undefined : '3 4'}
                      className="text-black/[0.08] dark:text-white/[0.1]"
                      strokeWidth={1}
                    />
                    <text
                      x={SVG_WIDTH - PAD_RIGHT + 8}
                      y={tick.y + 3.5}
                      fontSize="9.5"
                      fontWeight="600"
                      className="fill-[#8E8E93] dark:fill-[#98989D] tabular-nums"
                    >
                      {tick.label}
                    </text>
                  </g>
                ))}

                {/* Translucent Gradient Area Fill */}
                <motion.path
                  key={`area-${rangeDays}-${chartGeometry.areaPath}`}
                  d={chartGeometry.areaPath}
                  fill={`url(#${areaGradientId})`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.35 }}
                />

                {/* Smooth Gradient Trend Curve */}
                <motion.path
                  key={`line-${rangeDays}-${chartGeometry.linePath}`}
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke={`url(#${lineGradientId})`}
                  strokeWidth={2.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0, opacity: 0.6 }}
                  animate={{ pathLength: 1, opacity: 1 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    filter: 'drop-shadow(0 3px 9px rgba(59, 130, 246, 0.42))',
                  }}
                />

                {/* Vertical Guide Line for Inspected Point */}
                {inspectedPoint &&
                  (() => {
                    const activeCoord = chartGeometry.coords.find(
                      (c) => c.point.dateKey === inspectedPoint.dateKey
                    );
                    if (!activeCoord) return null;
                    return (
                      <line
                        x1={activeCoord.x}
                        y1={PAD_TOP}
                        x2={activeCoord.x}
                        y2={chartGeometry.baselineY}
                        stroke="var(--weight-dot)"
                        strokeOpacity={0.5}
                        strokeWidth={1.25}
                        strokeDasharray="3 3"
                      />
                    );
                  })()}

                {/* Interactive Glowing Data Dots */}
                {chartGeometry.coords.map(({ point, x, y }, idx) => {
                  const isInspected = inspectedDateKey === point.dateKey;
                  const isLast = idx === chartGeometry.coords.length - 1;
                  return (
                    <g
                      key={point.dateKey}
                      className="cursor-pointer focus:outline-none"
                      role="button"
                      tabIndex={0}
                      aria-label={`${point.shortLabel}: ${formatWeightKg(point.weightKg)} kg`}
                      aria-pressed={isInspected}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleSelectPoint(point.dateKey);
                      }}
                      onMouseEnter={() => setInspectedDateKey(point.dateKey)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          handleSelectPoint(point.dateKey);
                        }
                      }}
                    >
                      {/* Outer Glow Halo */}
                      <motion.circle
                        cx={x}
                        cy={y}
                        r={isInspected ? 9 : isLast ? 7 : 0}
                        fill="var(--weight-dot)"
                        initial={false}
                        animate={{
                          r: isInspected ? 9.5 : isLast ? 6.5 : 0,
                          opacity: isInspected ? 0.32 : isLast ? 0.2 : 0,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 26,
                        }}
                      />

                      {/* Crisp Glowing Dot */}
                      <motion.circle
                        cx={x}
                        cy={y}
                        r={isInspected ? 5.2 : isLast ? 4.2 : 3.4}
                        fill={isInspected ? 'var(--weight-dot)' : '#FFFFFF'}
                        stroke={isInspected ? '#FFFFFF' : 'var(--weight-dot)'}
                        strokeWidth={isInspected ? 2.2 : 2}
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{
                          scale: isInspected ? 1.25 : 1,
                          opacity: 1,
                        }}
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 26,
                        }}
                        style={{ transformOrigin: `${x}px ${y}px` }}
                      />

                      {/* Generous Transparent Touch Target */}
                      <circle cx={x} cy={y} r={16} fill="transparent" />
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Bottom Date Axis Labels */}
            <div className="mt-1 flex items-center justify-between pr-9 pl-1 text-[10.5px] font-medium text-[#8E8E93] dark:text-[#98989D] tabular-nums">
              <span>{trend.points[0].shortLabel}</span>
              <span className="text-[10px] text-[#AEAEB2] dark:text-[#636366]">
                {trend.points.length} logs · tap point to inspect
              </span>
              <span>{trend.points[trend.points.length - 1].shortLabel}</span>
            </div>
          </div>
        ) : (
          <div className="rounded-[14px] bg-black/[0.03] dark:bg-white/[0.05] border border-black/[0.04] dark:border-white/[0.07] px-4 py-4 text-center space-y-2">
            <p className="text-[13.5px] font-semibold text-[#1C1C1E] dark:text-white">
              Log at least 2 days to see your trend line
            </p>
            <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] leading-snug">
              {trend.points.length === 1
                ? `Logged ${formatWeightKg(trend.points[0].weightKg)} kg on ${trend.points[0].shortLabel}. Add one more day to plot your ${rangeDays}D curve.`
                : 'Track your daily scale weight in 1 tap—automatically synced with your Profile BMI and AI Insights.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
