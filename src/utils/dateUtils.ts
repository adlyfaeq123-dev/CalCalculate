/**
 * Local-timezone date helpers using YYYY-MM-DD keys.
 * Never uses Date.prototype.toISOString() so local dates never shift off by a day.
 */

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayDateKey(): string {
  return toLocalDateKey(new Date());
}

export function parseLocalDateKey(dateKey: string): Date {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
    return new Date();
  }

  // Local noon avoids DST midnight boundary quirks
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const date = parseLocalDateKey(dateKey);
  date.setDate(date.getDate() + deltaDays);
  return toLocalDateKey(date);
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = parseLocalDateKey(value);
  return toLocalDateKey(parsed) === value;
}

export function isTodayDateKey(dateKey: string): boolean {
  return dateKey === getTodayDateKey();
}

export function isFutureDateKey(dateKey: string): boolean {
  return dateKey > getTodayDateKey();
}

export function clampToTodayDateKey(dateKey: string): string {
  const today = getTodayDateKey();
  if (!isValidDateKey(dateKey)) return today;
  return dateKey > today ? today : dateKey;
}

export interface DateHeaderMeta {
  overlineDate: string; // e.g. "THURSDAY, DEC 3"
  switcherLabel: string; // "Today", "Yesterday", or "Thu, Dec 3"
  shortDate: string; // e.g. "Dec 3"
  mealsHeading: string; // "Today's Meals", "Yesterday's Meals", or "Meals · Thu, Dec 3"
  isToday: boolean;
  isYesterday: boolean;
}

export function formatDateHeaderMeta(dateKey: string): DateHeaderMeta {
  const todayKey = getTodayDateKey();
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const target = parseLocalDateKey(dateKey);
  const today = parseLocalDateKey(todayKey);

  const isToday = dateKey === todayKey;
  const isYesterday = dateKey === yesterdayKey;
  const isDifferentYear = target.getFullYear() !== today.getFullYear();

  const overlineDate = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    ...(isDifferentYear ? { year: 'numeric' } : {}),
  })
    .format(target)
    .toUpperCase();

  const shortDate = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(target);

  const weekdayShort = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
  }).format(target);

  if (isToday) {
    return {
      overlineDate,
      switcherLabel: 'Today',
      shortDate,
      mealsHeading: "Today's Meals",
      isToday: true,
      isYesterday: false,
    };
  }

  if (isYesterday) {
    return {
      overlineDate,
      switcherLabel: 'Yesterday',
      shortDate,
      mealsHeading: "Yesterday's Meals",
      isToday: false,
      isYesterday: true,
    };
  }

  const fullShort = isDifferentYear
    ? `${weekdayShort}, ${shortDate}, ${target.getFullYear()}`
    : `${weekdayShort}, ${shortDate}`;

  return {
    overlineDate,
    switcherLabel: fullShort,
    shortDate,
    mealsHeading: `Meals · ${weekdayShort}, ${shortDate}`,
    isToday: false,
    isYesterday: false,
  };
}

/**
 * Returns `count` local YYYY-MM-DD keys in chronological order ending on `endDateKey`.
 */
export function getLastNDaysKeys(endDateKey: string, count: number): string[] {
  const keys: string[] = [];
  for (let offset = -(count - 1); offset <= 0; offset += 1) {
    keys.push(shiftDateKey(endDateKey, offset));
  }
  return keys;
}

/**
 * Formats an Apple Health uppercase date range label, e.g. "NOV 29 – DEC 5".
 */
export function formatDateRangeLabel(
  startDateKey: string,
  endDateKey: string
): string {
  const start = parseLocalDateKey(startDateKey);
  const end = parseLocalDateKey(endDateKey);
  const fmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  });

  return `${fmt.format(start)} – ${fmt.format(end)}`.toUpperCase();
}

export function getWeekdayInitial(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', { weekday: 'narrow' }).format(date);
}

export function getWeekdayShort(dateKey: string): string {
  const date = parseLocalDateKey(dateKey);
  return new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date);
}

export function formatInspectDateLabel(dateKey: string): string {
  const meta = formatDateHeaderMeta(dateKey);
  if (meta.isToday) return `Today, ${meta.shortDate}`;
  if (meta.isYesterday) return `Yesterday, ${meta.shortDate}`;
  return meta.switcherLabel;
}
