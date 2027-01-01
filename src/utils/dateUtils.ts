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

export interface DueReportReminder {
  monthKey: string;
  isEndOfMonth: boolean;
  isOverdue: boolean;
  daysLeft: number;
}

/**
 * Determines whether to show/send a monthly report reminder.
 *
 * Rules:
 * 1. Previous month overdue: if the prior month hasn't been marked sent, keep reminding
 *    every day until it is sent or marked "Already Sent" (always shown if the user has
 *    prior-month records or started tracking in/before that month, and also during days
 *    1–15 of the new month so a fresh device at month start still surfaces it).
 * 2. End of current month: starts on the 30th (or last day of February) through the 31st
 *    and continues until sent or marked "Already Sent".
 */
export function getDueReportReminder(
  todayIso: string,
  submittedReports: Record<string, unknown> = {},
  records: MinistryRecord[] = [],
  trackingStartMonth?: string
): DueReportReminder | null {
  const dt = parseISODate(todayIso);
  const year = dt.getFullYear();
  const monthIndex = dt.getMonth();
  const day = dt.getDate();
  const currentMonthKey = getMonthKey(year, monthIndex);
  const prevMonthKey = shiftMonthKey(currentMonthKey, -1);

  const prevSent = Boolean(submittedReports[prevMonthKey]);
  if (!prevSent) {
    const hasPrevRecords = records.some((r) => r.date.startsWith(prevMonthKey));
    const startedInOrBeforePrev = Boolean(trackingStartMonth && trackingStartMonth <= prevMonthKey);
    const earlyInNewMonth = day <= 15;
    if (hasPrevRecords || startedInOrBeforePrev || earlyInNewMonth) {
      return {
        monthKey: prevMonthKey,
        isEndOfMonth: false,
        isOverdue: true,
        daysLeft: 0,
      };
    }
  }

  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const daysLeft = daysInMonth - day;
  const currentSent = Boolean(submittedReports[currentMonthKey]);

  if (!currentSent && (day >= 30 || daysLeft === 0)) {
    return {
      monthKey: currentMonthKey,
      isEndOfMonth: true,
      isOverdue: false,
      daysLeft,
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

export interface MonthlyMinutesAccounting {
  monthKey: string;
  loggedMinutes: number; // minutes logged in this month's records
  carriedInMinutes: number; // leftover minutes (<60) rolled in from prior month(s)
  availableMinutes: number; // loggedMinutes + carriedInMinutes
  reportedHours: number; // Math.floor(availableMinutes / 60) — whole hours written on report
  carriedOutMinutes: number; // availableMinutes % 60 — rolls forward to next month
}

/**
 * Computes whole reportable hours for a month while carrying leftover minutes
 * forward into the following month.
 */
export function calculateMonthlyMinutesAccounting(
  targetMonthKey: string,
  records: MinistryRecord[]
): MonthlyMinutesAccounting {
  const minutesByMonth = new Map<string, number>();
  let earliestMonth = targetMonthKey;

  for (const r of records) {
    const m = r.date.slice(0, 7);
    if (m < earliestMonth) earliestMonth = m;
    minutesByMonth.set(m, (minutesByMonth.get(m) ?? 0) + r.durationMinutes);
  }

  let runningCarry = 0;
  if (earliestMonth < targetMonthKey) {
    let cursor = earliestMonth;
    let guard = 0;
    while (cursor < targetMonthKey && guard < 180) {
      const logged = minutesByMonth.get(cursor) ?? 0;
      const available = logged + runningCarry;
      runningCarry = available % 60;
      cursor = shiftMonthKey(cursor, 1);
      guard += 1;
    }
  }

  const loggedMinutes = minutesByMonth.get(targetMonthKey) ?? 0;
  const carriedInMinutes = runningCarry;
  const availableMinutes = loggedMinutes + carriedInMinutes;
  const reportedHours = Math.floor(availableMinutes / 60);
  const carriedOutMinutes = availableMinutes % 60;

  return {
    monthKey: targetMonthKey,
    loggedMinutes,
    carriedInMinutes,
    availableMinutes,
    reportedHours,
    carriedOutMinutes,
  };
}

export interface StudentStudyPeriodStat {
  studentId: string;
  name: string;
  sessionCount: number; // total times studied during period
  lastDate: string; // YYYY-MM-DD
}

export interface PeriodBibleStudyStats {
  uniquePeopleCount: number; // countable Bible studies (unique people + unlinked manual entries)
  uniqueStudentCount: number; // unique linked students studied with
  totalSessions: number; // total study sessions conducted
  unlinkedManualCount: number; // legacy/manual counts with no student selected
  studentStats: StudentStudyPeriodStat[];
}

/**
 * Counts occurrences of each studentId in a list of student IDs.
 */
export function countStudentIds(studentIds?: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  if (!studentIds) return counts;
  for (const id of studentIds) {
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

/**
 * Converts a studentId -> count map back into a flat array (with repeats for sessions).
 */
export function expandStudentCounts(counts: Record<string, number>): string[] {
  const out: string[] = [];
  for (const [id, count] of Object.entries(counts)) {
    const safeCount = Math.max(0, Math.floor(count));
    for (let i = 0; i < safeCount; i++) {
      out.push(id);
    }
  }
  return out;
}

/**
 * Summarizes Bible studies for a set of records so that studying with the same
 * person multiple times counts as ONE Bible study for the period while still
 * tracking the exact number of times conducted.
 */
export function getBibleStudyStatsForRecords(
  records: MinistryRecord[],
  students: { id: string; name: string }[]
): PeriodBibleStudyStats {
  const nameById = new Map(students.map((s) => [s.id, s.name]));
  const map = new Map<string, StudentStudyPeriodStat>();
  let totalSessions = 0;
  let unlinkedManualCount = 0;

  for (const rec of records) {
    const ids = rec.studentIds ?? [];
    if (ids.length > 0) {
      for (const id of ids) {
        totalSessions += 1;
        const existing = map.get(id);
        if (existing) {
          existing.sessionCount += 1;
          if (rec.date > existing.lastDate) existing.lastDate = rec.date;
        } else {
          map.set(id, {
            studentId: id,
            name: nameById.get(id) ?? 'Removed student',
            sessionCount: 1,
            lastDate: rec.date,
          });
        }
      }
    } else if (rec.bibleStudies > 0) {
      unlinkedManualCount += rec.bibleStudies;
      totalSessions += rec.bibleStudies;
    }
  }

  const studentStats = Array.from(map.values()).sort(
    (a, b) => b.sessionCount - a.sessionCount || a.name.localeCompare(b.name)
  );

  return {
    uniquePeopleCount: studentStats.length + unlinkedManualCount,
    uniqueStudentCount: studentStats.length,
    totalSessions,
    unlinkedManualCount,
    studentStats,
  };
}

/**
 * Returns the Set of student IDs who have at least one study/visit recorded
 * in the specified month (YYYY-MM), checking both ministry records and student history.
 */
export function getVisitedStudentIdsForMonth(
  students: { id: string; studyHistory?: { date: string }[] }[],
  records: MinistryRecord[],
  monthKey: string
): Set<string> {
  const visited = new Set<string>();
  for (const rec of records) {
    if (!rec.date.startsWith(monthKey)) continue;
    for (const id of rec.studentIds ?? []) {
      visited.add(id);
    }
  }
  for (const student of students) {
    if (!student.studyHistory) continue;
    for (const entry of student.studyHistory) {
      if (entry.date.startsWith(monthKey)) {
        visited.add(student.id);
        break;
      }
    }
  }
  return visited;
}

/**
 * Returns active (non-archived) Bible students who have not yet been visited in monthKey.
 */
export function getUnvisitedStudentsForMonth<
  T extends { id: string; name: string; archived?: boolean; studyHistory?: { date: string }[] }
>(students: T[], records: MinistryRecord[], monthKey: string): T[] {
  const visited = getVisitedStudentIdsForMonth(students, records, monthKey);
  return students
    .filter((s) => !s.archived && !visited.has(s.id))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Returns the last ISO date (YYYY-MM-DD) of a given month (YYYY-MM).
 */
export function getLastDayOfMonthISO(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  return toISODate(year, monthIndex, lastDay);
}

/**
 * Adds whole calendar months to an ISO date (clamping day to month length).
 */
export function addMonthsISO(dateIso: string, months: number): string {
  const dt = parseISODate(dateIso);
  const targetYear = dt.getFullYear();
  const targetMonthIndex = dt.getMonth() + months;
  const normalized = new Date(targetYear, targetMonthIndex, 1);
  const lastDay = new Date(normalized.getFullYear(), normalized.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(dt.getDate(), lastDay);
  return toISODate(normalized.getFullYear(), normalized.getMonth(), clampedDay);
}

/**
 * Whole calendar day difference (toIso - fromIso) using UTC to avoid DST shifts.
 */
export function daysBetweenISO(fromIso: string, toIso: string): number {
  const a = parseISODate(fromIso);
  const b = parseISODate(toIso);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / (1000 * 60 * 60 * 24));
}

export const AUTO_DELETE_NOTICE_DAYS = 7;
export const AUTO_DELETE_MIN_NOTICE_DAYS = 2;

export function getStudentLastStudyDate(
  student: { id: string; studyHistory?: { date: string }[] },
  records: MinistryRecord[]
): string | null {
  let latest: string | null = null;
  for (const rec of records) {
    if (!rec.studentIds?.includes(student.id)) continue;
    if (!latest || rec.date > latest) latest = rec.date;
  }
  for (const entry of student.studyHistory ?? []) {
    if (!latest || entry.date > latest) latest = entry.date;
  }
  return latest;
}

export interface StudentInactivityStatus {
  referenceDate: string;
  lastStudyDate: string | null;
  threeMonthDate: string;
  sixMonthDate: string;
  daysSinceLast: number;
  daysUntilSixMonths: number;
  daysLeftBeforeDelete: number;
  isIgnored: boolean;
  isThreeMonthsInactive: boolean;
  isInAutoDeleteNotice: boolean;
  shouldAutoDelete: boolean;
}

export function getStudentInactivityStatus(
  student: {
    id: string;
    dateAdded: string;
    archived?: boolean;
    studyHistory?: { date: string }[];
    inactivityIgnoredAt?: string;
    autoDeleteNotifiedAt?: string;
  },
  records: MinistryRecord[],
  todayIso: string
): StudentInactivityStatus {
  const lastStudyDate = getStudentLastStudyDate(student, records);
  const referenceDate = lastStudyDate ?? student.dateAdded ?? todayIso;
  const threeMonthDate = addMonthsISO(referenceDate, 3);
  const sixMonthDate = addMonthsISO(referenceDate, 6);
  const daysSinceLast = Math.max(0, daysBetweenISO(referenceDate, todayIso));
  const daysUntilSixMonths = daysBetweenISO(todayIso, sixMonthDate);

  const isIgnored = Boolean(
    student.inactivityIgnoredAt && (!lastStudyDate || lastStudyDate <= student.inactivityIgnoredAt)
  );

  const isActive = !student.archived;
  const isThreeMonthsInactive = isActive && !isIgnored && todayIso >= threeMonthDate;
  const isInAutoDeleteNotice =
    isActive && !isIgnored && daysUntilSixMonths <= AUTO_DELETE_NOTICE_DAYS;

  let daysLeftBeforeDelete = daysUntilSixMonths;
  if (daysUntilSixMonths <= 0) {
    if (student.autoDeleteNotifiedAt) {
      const daysNoticed = daysBetweenISO(student.autoDeleteNotifiedAt, todayIso);
      daysLeftBeforeDelete = Math.max(0, AUTO_DELETE_MIN_NOTICE_DAYS - daysNoticed);
    } else {
      daysLeftBeforeDelete = AUTO_DELETE_MIN_NOTICE_DAYS;
    }
  }

  const shouldAutoDelete =
    isActive &&
    !isIgnored &&
    todayIso >= sixMonthDate &&
    Boolean(student.autoDeleteNotifiedAt) &&
    daysBetweenISO(student.autoDeleteNotifiedAt!, todayIso) >= AUTO_DELETE_MIN_NOTICE_DAYS;

  return {
    referenceDate,
    lastStudyDate,
    threeMonthDate,
    sixMonthDate,
    daysSinceLast,
    daysUntilSixMonths,
    daysLeftBeforeDelete,
    isIgnored,
    isThreeMonthsInactive,
    isInAutoDeleteNotice,
    shouldAutoDelete,
  };
}


