import { MinistryRecord, UserPreferences } from '../types';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export const TODAY_ISO = getTodayISO();

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function getMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
}

export function parseMonthKey(key: string): { year: number; monthIndex: number } {
  const [y, m] = key.split('-').map(Number);
  return { year: y, monthIndex: m - 1 };
}

export function shiftMonthKey(key: string, delta: number): string {
  const { year, monthIndex } = parseMonthKey(key);
  const dt = new Date(year, monthIndex + delta, 1);
  return getMonthKey(dt.getFullYear(), dt.getMonth());
}

export function formatMonthShortYear(key: string): string {
  const { year, monthIndex } = parseMonthKey(key);
  return `${MONTH_SHORT[monthIndex]} ${year}`;
}

export function formatMonthFull(key: string): string {
  const { monthIndex } = parseMonthKey(key);
  return MONTH_NAMES[monthIndex];
}

export function formatMonthFullYear(key: string): string {
  const { year, monthIndex } = parseMonthKey(key);
  return `${MONTH_NAMES[monthIndex]} ${year}`;
}

export function formatRecordDate(dateStr: string): string {
  const dt = parseISODate(dateStr);
  return `${WEEKDAY_SHORT[dt.getDay()]}, ${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatFullDateWithWeekday(dateStr: string): string {
  const dt = parseISODate(dateStr);
  return `${WEEKDAY_NAMES[dt.getDay()]}, ${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatShortDateYear(dateStr: string): string {
  const dt = parseISODate(dateStr);
  return `${MONTH_SHORT[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatTimestampLabel(isoStr: string): string {
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return isoStr;
  const month = MONTH_SHORT[dt.getMonth()];
  const day = dt.getDate();
  const year = dt.getFullYear();
  let hours = dt.getHours();
  const mins = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${month} ${day}, ${year} · ${hours}:${mins} ${ampm}`;
}

export function formatDurationHM(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

export function formatDurationColon(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hrs}:${String(mins).padStart(2, '0')}`;
}

export function formatHoursDecimal(hours: number): string {
  const rounded = Math.round(hours * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatTimerHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(safe / 3600)).padStart(2, '0');
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export function formatPlannedDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} minutes`;
  if (mins === 0) return hrs === 1 ? '1 hour' : `${hrs} hours`;
  return hrs === 1 ? `1 hr ${mins} min` : `${hrs} hr ${mins} min`;
}

export function formatRelativeDayLabel(dateStr: string): string {
  const todayStr = getTodayISO();
  if (dateStr === todayStr) return 'Today';
  const today = parseISODate(todayStr);
  const target = parseISODate(dateStr);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  return `${WEEKDAY_SHORT[target.getDay()]}, ${MONTH_SHORT[target.getMonth()]} ${target.getDate()}`;
}

export function getMonthGrid(year: number, monthIndex: number): (number | null)[] {
  const firstDay = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }
  return cells;
}

export function getDaysInMonth(monthKey: string): number {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getMonthShortName(monthKey: string): string {
  const { monthIndex } = parseMonthKey(monthKey);
  return MONTH_SHORT[monthIndex];
}

/**
 * Returns the active category label shown on Home and Reports.
 */
export function getCategoryLabel(prefs: UserPreferences): string {
  if (prefs.specialArrangements === 'Missionary (Field)') {
    return 'Missionary (Field)';
  }
  if (prefs.publisherCategory === 'Publisher') {
    return 'Publisher';
  }
  if (prefs.pioneerCategory.startsWith('Auxiliary')) {
    return prefs.pioneerCategory.includes('15')
      ? 'Auxiliary Pioneer (15 hrs)'
      : 'Auxiliary Pioneer (30 hrs)';
  }
  if (prefs.pioneerCategory.startsWith('Special')) {
    return 'Special Pioneer';
  }
  return 'Regular Pioneer';
}

/**
 * Base monthly and yearly (service year) hour requirements per category.
 * Based on current Jehovah's Witnesses service arrangements:
 * - Regular Pioneer: 50 hrs/month, 600 hrs/year
 * - Auxiliary Pioneer: 30 hrs/month (standard) or 15 hrs/month (campaign/CO visit)
 * - Special Pioneer / Missionary: 130 hrs/month, 1,560 hrs/year
 * - Publisher: no hour quota (optional personal goal)
 */
export function getCategoryGoals(prefs: UserPreferences): {
  monthlyGoal: number;
  yearlyGoal: number;
  hasQuota: boolean;
} {
  if (prefs.specialArrangements === 'Missionary (Field)') {
    return { monthlyGoal: 130, yearlyGoal: 1560, hasQuota: true };
  }
  if (prefs.publisherCategory === 'Publisher') {
    const monthly = Math.max(0, prefs.customMonthlyGoal || 0);
    const yearly = Math.max(0, prefs.customYearlyGoal || monthly * 12);
    return { monthlyGoal: monthly, yearlyGoal: yearly, hasQuota: monthly > 0 || yearly > 0 };
  }
  if (prefs.pioneerCategory.includes('15')) {
    return { monthlyGoal: 15, yearlyGoal: 180, hasQuota: true };
  }
  if (prefs.pioneerCategory.includes('30')) {
    return { monthlyGoal: 30, yearlyGoal: 360, hasQuota: true };
  }
  if (prefs.pioneerCategory.startsWith('Special')) {
    return { monthlyGoal: 130, yearlyGoal: 1560, hasQuota: true };
  }
  return { monthlyGoal: 50, yearlyGoal: 600, hasQuota: true };
}

/**
 * Returns the JW Service Year range (September 1 – August 31) containing monthKey.
 */
export function getServiceYearInfo(monthKey: string): {
  startMonth: string; // e.g. 2026-09
  endMonth: string; // e.g. 2027-08
  label: string; // e.g. "2027 Service Year"
  rangeLabel: string; // e.g. "Sep 2026 – Aug 2027"
} {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const startYear = monthIndex >= 8 ? year : year - 1;
  const endYear = startYear + 1;
  return {
    startMonth: `${startYear}-09`,
    endMonth: `${endYear}-08`,
    label: `${endYear} Service Year`,
    rangeLabel: `Sep ${startYear} – Aug ${endYear}`,
  };
}

/**
 * Computes monthly goal progress including carried-forward unaccomplished hours
 * from earlier months (starting from trackingStartMonth or earliest logged record).
 */
export function calculateMonthlyProgressWithCarry(
  targetMonthKey: string,
  baseMonthlyGoal: number,
  records: MinistryRecord[],
  carryEnabled: boolean,
  trackingStartMonth: string
): {
  baseGoal: number;
  carriedForward: number;
  effectiveGoal: number;
  loggedMinutes: number;
  loggedHours: number;
  remainingHours: number;
  percent: number;
} {
  const targetMinutes = records
    .filter((r) => r.date.startsWith(targetMonthKey))
    .reduce((sum, r) => sum + r.durationMinutes, 0);
  const targetHours = targetMinutes / 60;

  let carriedForward = 0;

  if (carryEnabled && baseMonthlyGoal > 0) {
    // Determine start month: earliest of trackingStartMonth or earliest record month
    let startMonth = trackingStartMonth || targetMonthKey;
    for (const r of records) {
      const m = r.date.slice(0, 7);
      if (m < startMonth) startMonth = m;
    }

    if (startMonth < targetMonthKey) {
      let cursor = startMonth;
      let runningCarry = 0;
      let guard = 0;
      while (cursor < targetMonthKey && guard < 120) {
        const mins = records
          .filter((r) => r.date.startsWith(cursor))
          .reduce((sum, r) => sum + r.durationMinutes, 0);
        const loggedHrs = mins / 60;
        const needed = baseMonthlyGoal + runningCarry;
        runningCarry = Math.max(0, Math.round((needed - loggedHrs) * 10) / 10);
        cursor = shiftMonthKey(cursor, 1);
        guard += 1;
      }
      carriedForward = runningCarry;
    }
  }

  const effectiveGoal = Math.round((baseMonthlyGoal + carriedForward) * 10) / 10;
  const remainingHours = Math.max(0, Math.round((effectiveGoal - targetHours) * 10) / 10);
  const percent = effectiveGoal > 0 ? Math.min(100, Math.round((targetHours / effectiveGoal) * 100)) : 0;

  return {
    baseGoal: baseMonthlyGoal,
    carriedForward,
    effectiveGoal,
    loggedMinutes: targetMinutes,
    loggedHours: targetHours,
    remainingHours,
    percent,
  };
}

/**
 * Determines which month should trigger an end-of-month / start-of-month report reminder.
 * - During the last 5 days of the current month: remind for the current month.
 * - During the first 5 days of a new month: remind for the previous month (if unsubmitted).
 */
export function getDueReportReminder(todayIso: string): {
  monthKey: string;
  isEndOfMonth: boolean;
  daysLeft: number;
} | null {
  const dt = parseISODate(todayIso);
  const year = dt.getFullYear();
  const monthIndex = dt.getMonth();
  const day = dt.getDate();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysLeft = daysInMonth - day;

  if (daysLeft <= 4) {
    return {
      monthKey: getMonthKey(year, monthIndex),
      isEndOfMonth: true,
      daysLeft,
    };
  }
  if (day <= 5) {
    return {
      monthKey: shiftMonthKey(getMonthKey(year, monthIndex), -1),
      isEndOfMonth: false,
      daysLeft: 0,
    };
  }
  return null;
}

export function getMonthKeysInRange(startMonth: string, endMonth: string): string[] {
  const result: string[] = [];
  let cursor = startMonth;
  let guard = 0;
  while (cursor <= endMonth && guard < 24) {
    result.push(cursor);
    cursor = shiftMonthKey(cursor, 1);
    guard += 1;
  }
  return result;
}

/**
 * Parses either "9:00 AM", "4:30 PM", or "16:30" into 24-hour { hours, minutes }.
 */
export function parseTimeString(timeStr: string): { hours: number; minutes: number } | null {
  const trimmed = timeStr.trim();
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hours = Number(match12[1]);
    const minutes = Number(match12[2]);
    const meridiem = match12[3].toUpperCase();
    if (hours < 1 || hours > 12 || minutes < 0 || minutes > 59) return null;
    if (meridiem === 'PM' && hours !== 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    return { hours, minutes };
  }
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    const hours = Number(match24[1]);
    const minutes = Number(match24[2]);
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    return { hours, minutes };
  }
  return null;
}

export function timeInputToDisplay(time24: string): string {
  const parsed = parseTimeString(time24);
  if (!parsed) return time24;
  const ampm = parsed.hours >= 12 ? 'PM' : 'AM';
  const h = parsed.hours % 12 || 12;
  const m = String(parsed.minutes).padStart(2, '0');
  return `${h}:${m} ${ampm}`;
}

export function displayToTimeInput(displayStr: string): string {
  const parsed = parseTimeString(displayStr);
  if (!parsed) return '09:00';
  return `${String(parsed.hours).padStart(2, '0')}:${String(parsed.minutes).padStart(2, '0')}`;
}

export function getActivityTimestampMs(dateIso: string, timeStr: string): number | null {
  const parsed = parseTimeString(timeStr);
  if (!parsed) return null;
  const dt = parseISODate(dateIso);
  dt.setHours(parsed.hours, parsed.minutes, 0, 0);
  return dt.getTime();
}

export function formatReminderLabel(minutes?: number): string {
  if (minutes === undefined || minutes === 0) return 'At scheduled time';
  if (minutes === 60) return '1 hr before';
  return `${minutes} min before`;
}

