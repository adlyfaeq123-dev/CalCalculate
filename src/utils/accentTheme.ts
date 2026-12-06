export type AppAccentColor = 'blue' | 'green' | 'orange' | 'pink' | 'purple';

export interface AccentPreset {
  id: AppAccentColor;
  label: string;
  lightHex: string;
  darkHex: string;
  lightRgb: string;
  darkRgb: string;
  lightGradStart?: string;
  lightGradEnd?: string;
  gradStart: string;
  gradEnd: string;
  swatchClass: string;
}

export const VALID_APP_ACCENTS: AppAccentColor[] = [
  'blue',
  'green',
  'orange',
  'pink',
  'purple',
];

export const APP_ACCENT_PRESETS: AccentPreset[] = [
  {
    id: 'blue',
    label: 'Editorial Default',
    lightHex: '#143A2C',
    darkHex: '#2563EB',
    lightRgb: '20, 58, 44',
    darkRgb: '37, 99, 235',
    lightGradStart: '#143A2C',
    lightGradEnd: '#143A2C',
    gradStart: '#2563EB',
    gradEnd: '#2563EB',
    swatchClass: 'bg-[#143A2C] dark:bg-[#2563EB]',
  },
  {
    id: 'green',
    label: 'Forest',
    lightHex: '#15803D',
    darkHex: '#22C55E',
    lightRgb: '21, 128, 61',
    darkRgb: '34, 197, 94',
    gradStart: '#16A34A',
    gradEnd: '#16A34A',
    swatchClass: 'bg-[#16A34A]',
  },
  {
    id: 'orange',
    label: 'Tangerine',
    lightHex: '#EA580C',
    darkHex: '#F97316',
    lightRgb: '234, 88, 12',
    darkRgb: '249, 115, 22',
    gradStart: '#F97316',
    gradEnd: '#F97316',
    swatchClass: 'bg-[#F97316]',
  },
  {
    id: 'pink',
    label: 'Rose',
    lightHex: '#E11D74',
    darkHex: '#EC4899',
    lightRgb: '225, 29, 116',
    darkRgb: '236, 72, 153',
    gradStart: '#E11D74',
    gradEnd: '#E11D74',
    swatchClass: 'bg-[#E11D74]',
  },
  {
    id: 'purple',
    label: 'Indigo',
    lightHex: '#6D28D9',
    darkHex: '#8B5CF6',
    lightRgb: '109, 40, 217',
    darkRgb: '139, 92, 246',
    gradStart: '#7C3AED',
    gradEnd: '#7C3AED',
    swatchClass: 'bg-[#7C3AED]',
  },
];

export function getAccentPreset(id: AppAccentColor): AccentPreset {
  return (
    APP_ACCENT_PRESETS.find((preset) => preset.id === id) ??
    APP_ACCENT_PRESETS[0]
  );
}

export function applyAccentToDocument(
  accent: AppAccentColor,
  isDark: boolean
): void {
  if (typeof document === 'undefined') return;
  const preset = getAccentPreset(accent);
  const root = document.documentElement;
  root.style.setProperty(
    '--app-accent',
    isDark ? preset.darkHex : preset.lightHex
  );
  root.style.setProperty(
    '--app-accent-rgb',
    isDark ? preset.darkRgb : preset.lightRgb
  );
  root.style.setProperty(
    '--app-accent-grad-start',
    isDark ? preset.gradStart : (preset.lightGradStart ?? preset.gradStart)
  );
  root.style.setProperty(
    '--app-accent-grad-end',
    isDark ? preset.gradEnd : (preset.lightGradEnd ?? preset.gradEnd)
  );
}
