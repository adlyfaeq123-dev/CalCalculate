import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  FileJson,
  FileSpreadsheet,
  Info,
} from 'lucide-react';
import {
  exportHealthConnectJSON,
  exportHealthCSV,
  getExportRangeStats,
  type HealthExportRange,
  type HealthExportResult,
} from '../../services/healthTransfer';
import type { MealsByDate } from '../../types/nutrition';
import { formatCalories, formatMacroGrams } from '../../utils/calories';
import { MotionSheet } from '../ui/MotionSheet';

interface HealthConnectExportSheetProps {
  isOpen: boolean;
  mealsByDate: MealsByDate;
  todayDate: string;
  onClose: () => void;
}

const RANGE_OPTIONS: { id: HealthExportRange; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: 'all', label: 'All History' },
];

export function HealthConnectExportSheet({
  isOpen,
  mealsByDate,
  todayDate,
  onClose,
}: HealthConnectExportSheetProps) {
  const [range, setRange] = useState<HealthExportRange>('today');
  const [lastExport, setLastExport] = useState<{
    format: 'CSV' | 'JSON';
    result: HealthExportResult;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setLastExport(null);
    }
  }, [isOpen]);

  const stats = useMemo(
    () => getExportRangeStats(mealsByDate, range, todayDate),
    [mealsByDate, range, todayDate]
  );

  const hasEntries = stats.entryCount > 0;

  const handleExportCsv = () => {
    if (!hasEntries) return;
    const result = exportHealthCSV(mealsByDate, range, todayDate);
    setLastExport({ format: 'CSV', result });
  };

  const handleExportJson = () => {
    if (!hasEntries) return;
    const result = exportHealthConnectJSON(mealsByDate, range, todayDate);
    setLastExport({ format: 'JSON', result });
  };

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="health-connect-sheet-title"
      dismissLabel="Dismiss Health Connect export"
      maxHeightClass="max-h-[90dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Header */}
          <div className="shrink-0 bg-[#F2F2F7]/90 dark:bg-[#1C1C1E]/90 border-b border-black/[0.05] dark:border-white/10">
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
            </div>

          <div className="flex items-center justify-between gap-2 px-4 py-1.5 pb-2.5">
            <div className="w-11 shrink-0" aria-hidden="true" />
            <h2
              id="health-connect-sheet-title"
              className="flex-1 min-w-0 text-center text-[15px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white truncate"
            >
              Health Connect &amp; Samsung
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-11 shrink-0 flex items-center justify-end text-[16px] font-semibold text-[#007AFF] dark:text-[#0A84FF] active:opacity-60 transition"
            >
              Done
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-safe space-y-4">
          {/* Header Banner */}
          <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#34C759]/12 dark:bg-[#30D158]/20 text-[#34C759] dark:text-[#30D158]">
              <Activity className="h-5 w-5" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                Standardized Health Export
              </p>
              <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 leading-snug">
                Download Android Health Connect{' '}
                <code className="font-mono text-[11px]">NutritionRecord</code>{' '}
                JSON or clean CSV files.
              </p>
            </div>
          </div>

          {/* Export Range Selector */}
          <section aria-label="Export range" className="space-y-1.5">
            <div className="flex items-center justify-between px-2">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                Export Range
              </h3>
              <span className="text-[11px] font-semibold uppercase tracking-[0.03em] text-[#8E8E93] dark:text-[#98989D]">
                {stats.rangeLabel}
              </span>
            </div>

            <div
              role="radiogroup"
              aria-label="Health export date range"
              className="grid grid-cols-3 gap-0.5 rounded-[10px] bg-[#767680]/12 dark:bg-[#767680]/24 p-0.5"
            >
              {RANGE_OPTIONS.map((option) => {
                const isSelected = range === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setRange(option.id);
                      setLastExport(null);
                    }}
                    className={`min-h-9 rounded-[8px] px-2 text-[13px] font-semibold tracking-[-0.01em] transition active:scale-[0.98] ${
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
          </section>

          {/* Range Preview Card */}
          <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <p className="text-[12px] font-medium text-[#8E8E93] dark:text-[#98989D]">
                  Ready to Export
                </p>
                <p className="text-[22px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white tabular-nums leading-tight mt-0.5">
                  {stats.entryCount}{' '}
                  <span className="text-[14px] font-semibold text-[#8E8E93] dark:text-[#98989D]">
                    {stats.entryCount === 1 ? 'record' : 'records'}
                  </span>
                </p>
              </div>
              <span className="rounded-full bg-[#F2F2F7] dark:bg-[#1C1C1E] px-2.5 py-1 text-[12px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums">
                {stats.dayCount} {stats.dayCount === 1 ? 'day' : 'days'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1.5 rounded-[12px] bg-[#F2F2F7]/85 dark:bg-[#1C1C1E] px-2 py-2.5 text-center">
              <div>
                <p className="text-[13px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums leading-tight">
                  {formatCalories(stats.totalCalories)}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                  kcal
                </p>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF] tabular-nums leading-tight">
                  {formatMacroGrams(stats.totalProtein)}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                  Protein
                </p>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#FF9500] dark:text-[#FF9F0A] tabular-nums leading-tight">
                  {formatMacroGrams(stats.totalCarbs)}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                  Carbs
                </p>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#AF52DE] dark:text-[#BF5AF2] tabular-nums leading-tight">
                  {formatMacroGrams(stats.totalFat)}
                </p>
                <p className="text-[10px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                  Fat
                </p>
              </div>
            </div>
          </div>

          {/* Export Confirmation Banner */}
          {lastExport && (
            <div
              role="status"
              className="rounded-2xl bg-[#34C759]/12 dark:bg-[#30D158]/18 border border-[#34C759]/25 dark:border-[#30D158]/30 px-3.5 py-3 flex items-start gap-2.5"
            >
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#34C759] dark:text-[#30D158] mt-0.5"
                strokeWidth={2.2}
              />
              <div className="min-w-0 text-[12px] text-[#248A3D] dark:text-[#30D158] leading-snug">
                <p className="font-semibold">
                  Downloaded {lastExport.format} ({lastExport.result.recordCount}{' '}
                  {lastExport.result.recordCount === 1 ? 'record' : 'records'})
                </p>
                <p className="truncate opacity-85 font-mono text-[11px] mt-0.5">
                  {lastExport.result.filename}
                </p>
              </div>
            </div>
          )}

          {/* Export Action Cards */}
          <section aria-label="Export formats" className="space-y-2.5">
            <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
              Export Formats
            </h3>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={!hasEntries}
                onClick={handleExportCsv}
                className="w-full rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.05] dark:border-white/10 p-3.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.04] active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                    <FileSpreadsheet className="h-5 w-5" strokeWidth={1.9} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                      Export Health CSV
                    </p>
                    <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                      ISO timestamp, meal type, kcal &amp; macros
                    </p>
                  </div>
                </div>
                <Download
                  className="h-5 w-5 shrink-0 text-[#007AFF] dark:text-[#0A84FF]"
                  strokeWidth={2}
                />
              </button>

              <button
                type="button"
                disabled={!hasEntries}
                onClick={handleExportJson}
                className="w-full rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.05] dark:border-white/10 p-3.5 flex items-center justify-between gap-3 text-left hover:bg-black/[0.015] dark:hover:bg-white/[0.04] active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#34C759]/12 dark:bg-[#30D158]/20 text-[#34C759] dark:text-[#30D158]">
                    <FileJson className="h-5 w-5" strokeWidth={1.9} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-semibold text-[#1C1C1E] dark:text-white leading-tight">
                      Export Health Connect JSON
                    </p>
                    <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-0.5 truncate">
                      Android Health Connect NutritionRecord schema
                    </p>
                  </div>
                </div>
                <Download
                  className="h-5 w-5 shrink-0 text-[#34C759] dark:text-[#30D158]"
                  strokeWidth={2}
                />
              </button>
            </div>

            {!hasEntries && (
              <p className="px-2 text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                No logged foods found in this range. Try selecting Last 7 Days
                or All History.
              </p>
            )}
          </section>

          {/* Samsung Health Guidance Info Box */}
          <section aria-label="Samsung Health sync guidance" className="pb-4">
            <div className="rounded-2xl bg-[#007AFF]/[0.07] dark:bg-[#0A84FF]/[0.12] border border-[#007AFF]/15 dark:border-[#0A84FF]/25 p-4 space-y-2">
              <div className="flex items-center gap-2 text-[#007AFF] dark:text-[#0A84FF]">
                <Info className="h-4 w-4 shrink-0" strokeWidth={2.1} />
                <h3 className="text-[13px] font-semibold">
                  Syncing with Samsung Health
                </h3>
              </div>
              <p className="text-[12px] text-[#1C1C1E]/85 dark:text-[#EBEBF5]/85 leading-relaxed">
                On Android, <strong>Samsung Health</strong> automatically syncs
                nutrition records stored in{' '}
                <strong>Google Health Connect</strong>:
              </p>
              <ol className="space-y-1 text-[12px] text-[#1C1C1E]/80 dark:text-[#EBEBF5]/80 pl-4 list-decimal leading-relaxed">
                <li>
                  Open <strong>Samsung Health</strong> → tap{' '}
                  <strong>⋮ Settings</strong> → <strong>Health Connect</strong>.
                </li>
                <li>
                  Enable <strong>Nutrition</strong> permissions (Read &amp;
                  Write).
                </li>
                <li>
                  Import your exported{' '}
                  <code className="font-mono text-[11px]">
                    NutritionRecord
                  </code>{' '}
                  JSON or CSV via Health Connect — calories &amp; macros appear
                  in Samsung Health automatically.
                </li>
              </ol>
            </div>
          </section>
        </div>
        </>
      )}
    </MotionSheet>
  );
}
