export type EnergyUnit = 'kcal' | 'kJ';

export const KCAL_TO_KJ = 4.184;

export const VALID_ENERGY_UNITS: EnergyUnit[] = ['kcal', 'kJ'];

export const GOAL_CONFIG_BY_UNIT: Record<
  EnergyUnit,
  {
    min: number;
    max: number;
    step: number;
    presets: number[];
    maxDigits: number;
    placeholder: string;
  }
> = {
  kcal: {
    min: 800,
    max: 6000,
    step: 50,
    presets: [1500, 1800, 2000, 2200, 2500],
    maxDigits: 4,
    placeholder: '2000',
  },
  kJ: {
    min: 3347,
    max: 25104,
    step: 200,
    presets: [6300, 7500, 8400, 9200, 10500],
    maxDigits: 5,
    placeholder: '8400',
  },
};

export const CUSTOM_FOOD_MAX_ENERGY: Record<EnergyUnit, number> = {
  kcal: 10000,
  kJ: 41840,
};

/**
 * Converts an internal kcal value to a rounded display integer in the active unit.
 */
export function toDisplayEnergy(kcal: number, unit: EnergyUnit): number {
  if (!Number.isFinite(kcal)) return 0;
  return unit === 'kJ' ? Math.round(kcal * KCAL_TO_KJ) : Math.round(kcal);
}

/**
 * Converts a user-entered energy value in `unit` back to internal `kcal`.
 */
export function toKcal(value: number, unit: EnergyUnit): number {
  if (!Number.isFinite(value)) return 0;
  return unit === 'kJ' ? value / KCAL_TO_KJ : value;
}

/**
 * Formats an internal kcal value as a comma-separated display number (without unit suffix).
 */
export function formatEnergyNumber(kcal: number, unit: EnergyUnit): string {
  return Math.abs(toDisplayEnergy(kcal, unit)).toLocaleString('en-US');
}

/**
 * Formats an internal kcal value with commas and unit suffix (e.g. "1,850 kcal" or "7,740 kJ").
 */
export function formatEnergy(kcal: number, unit: EnergyUnit): string {
  return `${formatEnergyNumber(kcal, unit)} ${unit}`;
}

/**
 * Formats a signed delta in kcal into the active unit (e.g. "-500 kcal" or "-2,092 kJ").
 */
export function formatSignedEnergyDelta(
  deltaKcal: number,
  unit: EnergyUnit
): string {
  const converted = toDisplayEnergy(deltaKcal, unit);
  const sign = converted > 0 ? '+' : converted < 0 ? '-' : '';
  return `${sign}${Math.abs(converted).toLocaleString('en-US')} ${unit}`;
}

/**
 * Formats a recommended energy range from kcal bounds (e.g. "400–550 kcal" or "1,674–2,301 kJ").
 */
export function formatEnergyRange(
  minKcal: number,
  maxKcal: number,
  unit: EnergyUnit
): string {
  return `${formatEnergyNumber(minKcal, unit)}–${formatEnergyNumber(maxKcal, unit)} ${unit}`;
}

export function getNextEnergyUnit(current: EnergyUnit): EnergyUnit {
  return current === 'kcal' ? 'kJ' : 'kcal';
}
