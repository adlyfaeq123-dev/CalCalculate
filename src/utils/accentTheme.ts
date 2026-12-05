export type AppAccentColor = 'blue' | 'green' | 'orange' | 'pink' | 'purple';

export interface AccentPreset {
  id: AppAccentColor;
  label: string;
  lightHex: string;
  darkHex: string;
  lightRgb: string;
  darkRgb: string;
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
    label: 'Apple Blue',
    lightHex: '#007AFF',
    darkHex: '#0A84FF',
    lightRgb: '0, 122, 255',
    darkRgb: '10, 132, 255',
    gradStart: '#007AFF',
    gradEnd: '#5856D6',
    swatchClass: 'bg-gradient-to-br from-[#2B95FF] to-[#5856D6]',
  },
  {
    id: 'green',
    label: 'Emerald',
    lightHex: '#24B44B',
    darkHex: '#30D158',
    lightRgb: '52, 199, 89',
    darkRgb: '48, 209, 88',
    gradStart: '#34C759',
    gradEnd: '#30B0C7',
    swatchClass: 'bg-gradient-to-br from-[#34C759] to-[#30B0C7]',
  },
  {
    id: 'orange',
    label: 'Sunset Orange',
    lightHex: '#FF9500',
    darkHex: '#FF9F0A',
    lightRgb: '255, 149, 0',
    darkRgb: '255, 159, 10',
    gradStart: '#FF9500',
    gradEnd: '#FF5E3A',
    swatchClass: 'bg-gradient-to-br from-[#FFB340] to-[#FF5E3A]',
  },
  {
    id: 'pink',
    label: 'Berry Pink',
    lightHex: '#FF2D55',
    darkHex: '#FF375F',
    lightRgb: '255, 45, 85',
    darkRgb: '255, 55, 95',
    gradStart: '#FF2D55',
    gradEnd: '#AF52DE',
    swatchClass: 'bg-gradient-to-br from-[#FF375F] to-[#AF52DE]',
  },
  {
    id: 'purple',
    label: 'Violet',
    lightHex: '#AF52DE',
    darkHex: '#BF5AF2',
    lightRgb: '175, 82, 222',
    darkRgb: '191, 90, 242',
    gradStart: '#AF52DE',
    gradEnd: '#5856D6',
    swatchClass: 'bg-gradient-to-br from-[#C874FF] to-[#5856D6]',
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
  root.style.setProperty('--app-accent-grad-start', preset.gradStart);
  root.style.setProperty('--app-accent-grad-end', preset.gradEnd);
}
