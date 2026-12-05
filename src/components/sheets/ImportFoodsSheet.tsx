import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import type { MyFCDFood } from '../../types/nutrition';
import { formatCalories, formatMacroGrams } from '../../utils/calories';
import {
  downloadSampleCsv,
  parseImportedFoodFile,
  type ImportSourceTag,
} from '../../utils/foodImportParser';
import { MotionSheet } from '../ui/MotionSheet';

interface ImportFoodsSheetProps {
  isOpen: boolean;
  existingFoods: MyFCDFood[];
  onImportFoods: (foods: MyFCDFood[]) => void;
  onClose: () => void;
}

const SOURCE_TAG_OPTIONS: { id: ImportSourceTag; label: string }[] = [
  { id: 'MyFCD', label: 'MyFCD' },
  { id: 'SG HPB', label: 'SG HPB' },
  { id: 'USDA', label: 'USDA' },
  { id: 'Imported', label: 'Imported' },
];

const BADGE_CLASSES: Record<ImportSourceTag, string> = {
  MyFCD:
    'bg-[#34C759]/10 dark:bg-[#30D158]/18 text-[#248A3D] dark:text-[#30D158]',
  'SG HPB':
    'bg-[#007AFF]/10 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]',
  USDA: 'bg-[#32ADE6]/14 dark:bg-[#64D2FF]/20 text-[#0077A3] dark:text-[#64D2FF]',
  Imported:
    'bg-[#AF52DE]/10 dark:bg-[#BF5AF2]/20 text-[#AF52DE] dark:text-[#BF5AF2]',
};

export function ImportFoodsSheet({
  isOpen,
  existingFoods,
  onImportFoods,
  onClose,
}: ImportFoodsSheetProps) {
  const [sourceTag, setSourceTag] = useState<ImportSourceTag>('Imported');
  const [rawFile, setRawFile] = useState<{
    name: string;
    content: string;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSourceTag('Imported');
      setRawFile(null);
      setIsDragging(false);
      setImportedCount(null);
    }
  }, [isOpen]);

  const preview = useMemo(() => {
    if (!rawFile) return null;
    return parseImportedFoodFile({
      content: rawFile.content,
      fileName: rawFile.name,
      sourceTag,
      existingFoods,
    });
  }, [rawFile, sourceTag, existingFoods]);

  const readSelectedFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportedCount(null);
      setRawFile({ name: file.name, content });
    };
    reader.readAsText(file);
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    readSelectedFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragging(false);
    readSelectedFile(event.dataTransfer.files?.[0]);
  };

  const handleConfirmImport = () => {
    if (!preview || preview.validFoods.length === 0) return;
    const count = preview.validFoods.length;
    onImportFoods(preview.validFoods);
    setImportedCount(count);
  };

  const previewItems = preview ? preview.validFoods.slice(0, 5) : [];

  return (
    <MotionSheet
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="import-foods-sheet-title"
      dismissLabel="Dismiss import foods sheet"
      maxHeightClass="max-h-[90dvh]"
    >
      {(startDrag) => (
        <>
          {/* Sticky Top Header */}
          <div className="shrink-0 bg-[#F2F2F7]/90 dark:bg-[#1C1C1E]/90 border-b border-black/[0.05] dark:border-white/10">
            <div
              onPointerDown={startDrag}
              className="flex justify-center pt-2.5 pb-1 cursor-grab active:cursor-grabbing touch-none"
            >
              <div className="h-[5px] w-9 rounded-full bg-black/20 dark:bg-white/25" />
            </div>

          <div className="flex items-center justify-between gap-2 px-4 py-1.5 pb-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 min-w-14 flex items-center justify-start text-[16px] font-normal text-[#8E8E93] dark:text-[#98989D] hover:text-[#1C1C1E] dark:hover:text-white active:opacity-60 transition"
            >
              {importedCount !== null ? 'Close' : 'Cancel'}
            </button>

            <h2
              id="import-foods-sheet-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-[#1C1C1E] dark:text-white whitespace-nowrap"
            >
              Import Foods
            </h2>

            <div className="min-w-14" aria-hidden="true" />
          </div>
        </div>

        {importedCount !== null ? (
          /* Success Confirmation State */
          <div className="px-4 py-8 pb-safe text-center space-y-5">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#34C759]/15 dark:bg-[#30D158]/20 text-[#34C759] dark:text-[#30D158]">
              <CheckCircle2 className="h-8 w-8" strokeWidth={2} />
            </div>
            <div>
              <h3 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#1C1C1E] dark:text-white tabular-nums">
                Imported {importedCount}{' '}
                {importedCount === 1 ? 'Food' : 'Foods'}
              </h3>
              <p className="text-[14px] text-[#8E8E93] dark:text-[#98989D] mt-1.5 max-w-xs mx-auto">
                Tagged as{' '}
                <span className="font-semibold text-[#1C1C1E] dark:text-white">
                  {sourceTag}
                </span>{' '}
                and ready to search in the Food Logger.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[16px] font-semibold active:scale-[0.98] transition"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pt-4 pb-5 space-y-4">
              {/* Source Tag Selector */}
              <section aria-label="Source badge tag" className="space-y-1.5">
                <h3 className="px-2 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                  Source Tag
                </h3>
                <div
                  role="radiogroup"
                  aria-label="Tag imported foods with source"
                  className="grid grid-cols-4 gap-1.5"
                >
                  {SOURCE_TAG_OPTIONS.map((option) => {
                    const isSelected = sourceTag === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSourceTag(option.id)}
                        className={`min-h-11 rounded-[12px] text-[13px] font-semibold active:scale-[0.97] transition ${
                          isSelected
                            ? 'bg-[#007AFF] dark:bg-[#0A84FF] text-white'
                            : 'bg-white dark:bg-[#2C2C2E] text-[#1C1C1E] dark:text-white border border-black/[0.06] dark:border-white/10'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* File Picker Card */}
              <section
                aria-label="Choose CSV or JSON file"
                className="space-y-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleFileChange}
                  aria-label="Upload CSV or JSON food file"
                  className="sr-only"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`w-full rounded-2xl border-2 border-dashed px-4 py-6 text-center active:scale-[0.99] transition ${
                    isDragging
                      ? 'border-[#007AFF] dark:border-[#0A84FF] bg-[#007AFF]/[0.06] dark:bg-[#0A84FF]/15'
                      : 'border-black/10 dark:border-white/15 bg-white dark:bg-[#2C2C2E] hover:border-[#007AFF]/40 dark:hover:border-[#0A84FF]/50'
                  }`}
                >
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#007AFF]/12 dark:bg-[#0A84FF]/20 text-[#007AFF] dark:text-[#0A84FF]">
                    {rawFile ? (
                      <FileSpreadsheet className="h-5 w-5" strokeWidth={2} />
                    ) : (
                      <Upload className="h-5 w-5" strokeWidth={2} />
                    )}
                  </div>
                  <p className="mt-2.5 text-[15px] font-semibold text-[#1C1C1E] dark:text-white truncate">
                    {rawFile ? rawFile.name : 'Choose CSV or JSON File'}
                  </p>
                  <p className="mt-1 text-[12px] text-[#8E8E93] dark:text-[#98989D]">
                    {rawFile
                      ? 'Tap to choose a different file'
                      : 'Supports MyFCD, SG HPB, or spreadsheet exports'}
                  </p>
                </button>

                {/* Sample CSV Download Helper */}
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={downloadSampleCsv}
                    className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-xl text-[13px] font-semibold text-[#007AFF] dark:text-[#0A84FF] hover:bg-[#007AFF]/[0.08] dark:hover:bg-[#0A84FF]/15 active:scale-[0.97] transition"
                  >
                    <Download className="h-4 w-4" strokeWidth={2} />
                    Download Sample CSV
                  </button>
                </div>
              </section>

              {/* Validation & Preview Section */}
              {preview && (
                <section aria-label="Import preview" className="space-y-2.5">
                  {preview.error ? (
                    <div
                      role="alert"
                      className="rounded-2xl bg-[#FF3B30]/10 dark:bg-[#FF453A]/15 border border-[#FF3B30]/20 dark:border-[#FF453A]/30 p-4 flex items-start gap-2.5"
                    >
                      <AlertCircle
                        className="h-5 w-5 shrink-0 text-[#FF3B30] dark:text-[#FF453A] mt-0.5"
                        strokeWidth={2}
                      />
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#D70015] dark:text-[#FF453A]">
                          Could not parse file
                        </p>
                        <p className="text-[13px] text-[#D70015]/85 dark:text-[#FF453A]/90 mt-0.5">
                          {preview.error}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Summary Pills Card */}
                      <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-3.5 grid grid-cols-3 divide-x divide-gray-100 dark:divide-[#38383A] text-center">
                        <div className="px-1">
                          <p className="font-display text-[20px] font-bold text-[#34C759] dark:text-[#30D158] tabular-nums leading-tight">
                            {preview.validFoods.length}
                          </p>
                          <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                            Ready
                          </p>
                        </div>
                        <div className="px-1">
                          <p className="font-display text-[20px] font-bold text-[#1C1C1E] dark:text-white tabular-nums leading-tight">
                            {preview.skippedDuplicates}
                          </p>
                          <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                            Duplicates
                          </p>
                        </div>
                        <div className="px-1">
                          <p
                            className={`font-display text-[20px] font-bold tabular-nums leading-tight ${
                              preview.skippedInvalid > 0
                                ? 'text-[#FF9500] dark:text-[#FF9F0A]'
                                : 'text-[#8E8E93] dark:text-[#98989D]'
                            }`}
                          >
                            {preview.skippedInvalid}
                          </p>
                          <p className="text-[11px] font-medium text-[#8E8E93] dark:text-[#98989D] mt-0.5">
                            Skipped
                          </p>
                        </div>
                      </div>

                      {/* First 5 Parsed Foods Preview */}
                      {previewItems.length > 0 ? (
                        <div className="space-y-1.5">
                          <div className="flex items-baseline justify-between px-2">
                            <h3 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#8E8E93] dark:text-[#98989D]">
                              Preview
                            </h3>
                            <span className="text-[11px] text-[#8E8E93] dark:text-[#98989D] tabular-nums">
                              Showing {previewItems.length} of{' '}
                              {preview.validFoods.length}
                            </span>
                          </div>

                          <ul className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 overflow-hidden">
                            {previewItems.map((item, idx) => (
                              <li key={item.id} className="px-4">
                                <div
                                  className={`flex items-center justify-between gap-2.5 py-2.5 ${
                                    idx > 0
                                      ? 'border-t border-gray-100 dark:border-[#38383A]'
                                      : ''
                                  }`}
                                >
                                  <div className="min-w-0">
                                    <p className="text-[14px] font-medium text-[#1C1C1E] dark:text-white truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] truncate">
                                      {item.servingSize}
                                    </p>
                                    <p className="text-[11px] text-[#AEAEB2] dark:text-[#636366] tabular-nums mt-0.5">
                                      P {formatMacroGrams(item.protein)} · C{' '}
                                      {formatMacroGrams(item.carbs)} · F{' '}
                                      {formatMacroGrams(item.fat)}
                                    </p>
                                  </div>
                                  <div className="shrink-0 flex flex-col items-end">
                                    <span className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white tabular-nums">
                                      {formatCalories(item.calories)} kcal
                                    </span>
                                    <span
                                      className={`mt-1 inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none ${BADGE_CLASSES[sourceTag]}`}
                                    >
                                      {sourceTag}
                                    </span>
                                  </div>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white dark:bg-[#2C2C2E] border border-black/[0.04] dark:border-white/10 p-4 text-center">
                          <p className="text-[14px] font-semibold text-[#1C1C1E] dark:text-white">
                            No new foods to import
                          </p>
                          <p className="text-[12px] text-[#8E8E93] dark:text-[#98989D] mt-1">
                            {preview.skippedDuplicates > 0
                              ? 'All valid rows already exist in your food database.'
                              : 'Check that your file has valid Name and Calories columns.'}
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </section>
              )}
            </div>

            {/* Docked Bottom Confirm Button */}
            <div className="shrink-0 bg-[#F2F2F7]/95 dark:bg-[#1C1C1E]/95 backdrop-blur-xl border-t border-black/[0.06] dark:border-white/10 px-4 pt-3 pb-safe">
              <button
                type="button"
                disabled={!preview || preview.validFoods.length === 0}
                onClick={handleConfirmImport}
                className="w-full min-h-12 rounded-[14px] bg-[#007AFF] dark:bg-[#0A84FF] text-white text-[16px] font-semibold tracking-[-0.015em] tabular-nums active:scale-[0.98] active:bg-[#0071EB] dark:active:bg-[#1A8FFF] disabled:opacity-35 disabled:pointer-events-none transition"
              >
                {preview && preview.validFoods.length > 0
                  ? `Import ${preview.validFoods.length} ${
                      preview.validFoods.length === 1 ? 'Food' : 'Foods'
                    }`
                  : 'Select a File to Import'}
              </button>
            </div>
          </>
        )}
        </>
      )}
    </MotionSheet>
  );
}
