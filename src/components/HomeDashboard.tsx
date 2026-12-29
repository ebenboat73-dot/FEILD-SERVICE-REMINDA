import React, { useMemo, useState } from 'react';
import {
  BellRing,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  History,
  Play,
  Send,
  Settings,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PioneerCategory, PublisherCategory, SpecialArrangement } from '../types';
import {
  calculateMonthlyMinutesAccounting,
  calculateMonthlyProgressWithCarry,
  formatHoursDecimal,
  formatMonthFull,
  formatMonthFullYear,
  formatMonthShortYear,
  formatRelativeDayLabel,
  formatReminderLabel,
  formatShortDateYear,
  formatTimerHMS,
  getBibleStudyStatsForRecords,
  getCategoryGoals,
  getCategoryLabel,
  getCurrentMonthKey,
  getDueReportReminder,
  getLastDayOfMonthISO,
  getMonthKeysInRange,
  getMonthShortName,
  getServiceYearInfo,
  getTodayISO,
  getUnvisitedStudentsForMonth,
  parseISODate,
  shiftMonthKey,
  timeInputToDisplay,
} from '../utils/dateUtils';
import { Modal } from './Modal';
import { PWAInstallButton } from './PWAInstallButton';

const DURATION_OPTIONS: { label: string; minutes: number }[] = [
  { label: '30 minutes', minutes: 30 },
  { label: '1 hour', minutes: 60 },
  { label: '1 hr 30 min', minutes: 90 },
  { label: '2 hours', minutes: 120 },
  { label: '2 hr 30 min', minutes: 150 },
  { label: '3 hours', minutes: 180 },
  { label: '3 hr 30 min', minutes: 210 },
  { label: '4 hours', minutes: 240 },
  { label: '4 hr 30 min', minutes: 270 },
  { label: '5 hours', minutes: 300 },
  { label: '5 hr 30 min', minutes: 330 },
  { label: '6 hours', minutes: 360 },
];

const CHECKPOINT_DAYS = [1, 7, 14, 21, 28];
const X_COORDS = [36, 104, 172, 240, 304];

function getActivityDotColor(type: 'ministry' | 'study' | 'visit'): string {
  if (type === 'ministry') return 'bg-primary';
  if (type === 'study') return 'bg-secondary';
  return 'bg-tertiary';
}

export const HomeDashboard: React.FC = () => {
  const {
    records,
    students,
    activities,
    addActivity,
    updateStudent,
    preferences,
    updatePreferences,
    submittedReports,
    setView,
    navigateToCalendarDate,
    openDetailsBibleStudents,
    openSendReport,
    dismissReminder,
    dismissUnvisitedReminder,
    timer,
    getElapsedSeconds,
    startTimer,
    showToast,
  } = useApp();

  const todayIso = getTodayISO();
  const currentMonthKey = getCurrentMonthKey();
  const chartMonthOptions = useMemo(
    () => [currentMonthKey, shiftMonthKey(currentMonthKey, -1), shiftMonthKey(currentMonthKey, -2)],
    [currentMonthKey]
  );

  const [chartMonthKey, setChartMonthKey] = useState<string>(currentMonthKey);
  const [selectedPointIdx, setSelectedPointIdx] = useState<number>(4);
  const [timerSetupOpen, setTimerSetupOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [unvisitedModalOpen, setUnvisitedModalOpen] = useState(false);
  const [quickSchedStudentId, setQuickSchedStudentId] = useState<string | null>(null);
  const [quickSchedDate, setQuickSchedDate] = useState<string>(todayIso);
  const [quickSchedTime, setQuickSchedTime] = useState<string>('16:00');
  const [plannedMinutes, setPlannedMinutes] = useState<number>(120);

  const categoryLabel = getCategoryLabel(preferences);
  const categoryGoals = getCategoryGoals(preferences);
  const serviceYear = getServiceYearInfo(currentMonthKey);
  const isYearly = preferences.goalPeriod === 'yearly';

  const monthlyStats = useMemo(() => {
    const filtered = records.filter((r) => r.date.startsWith(currentMonthKey));
    const initialCalls = filtered.reduce((sum, r) => sum + r.initialCalls, 0);
    const returnVisits = filtered.reduce((sum, r) => sum + r.returnVisits, 0);
    const studyStats = getBibleStudyStatsForRecords(filtered, students);
    const minuteAccounting = calculateMonthlyMinutesAccounting(currentMonthKey, records);
    const progress = calculateMonthlyProgressWithCarry(
      currentMonthKey,
      categoryGoals.monthlyGoal,
      records,
      preferences.carryForwardUnaccomplished,
      preferences.trackingStartMonth
    );
    return {
      ...progress,
      initialCalls,
      returnVisits,
      bibleStudies: studyStats.uniquePeopleCount,
      minuteAccounting,
    };
  }, [
    records,
    students,
    currentMonthKey,
    categoryGoals.monthlyGoal,
    preferences.carryForwardUnaccomplished,
    preferences.trackingStartMonth,
  ]);

  const yearlyStats = useMemo(() => {
    const syMonths = getMonthKeysInRange(serviceYear.startMonth, serviceYear.endMonth);
    const monthSet = new Set(syMonths);
    const filtered = records.filter((r) => monthSet.has(r.date.slice(0, 7)));
    const loggedMinutes = filtered.reduce((sum, r) => sum + r.durationMinutes, 0);
    const loggedHours = loggedMinutes / 60;
    const initialCalls = filtered.reduce((sum, r) => sum + r.initialCalls, 0);
    const returnVisits = filtered.reduce((sum, r) => sum + r.returnVisits, 0);
    const studyStats = getBibleStudyStatsForRecords(filtered, students);
    const effectiveGoal = categoryGoals.yearlyGoal;
    const remainingHours = Math.max(0, Math.round((effectiveGoal - loggedHours) * 10) / 10);
    const percent =
      effectiveGoal > 0 ? Math.min(100, Math.round((loggedHours / effectiveGoal) * 100)) : 0;
    return {
      loggedHours,
      effectiveGoal,
      remainingHours,
      percent,
      initialCalls,
      returnVisits,
      bibleStudies: studyStats.uniquePeopleCount,
    };
  }, [records, students, serviceYear.startMonth, serviceYear.endMonth, categoryGoals.yearlyGoal]);

  const activeStats = isYearly
    ? {
        heading: serviceYear.label,
        subtitle:
          categoryGoals.yearlyGoal > 0
            ? `${categoryLabel} · ${categoryGoals.yearlyGoal} hrs/year (${serviceYear.rangeLabel})`
            : `${categoryLabel} · ${serviceYear.rangeLabel}`,
        hoursLabel: formatHoursDecimal(yearlyStats.loggedHours),
        bibleStudies: yearlyStats.bibleStudies,
        initialCalls: yearlyStats.initialCalls,
        returnVisits: yearlyStats.returnVisits,
        percent: yearlyStats.percent,
        remainingHours: yearlyStats.remainingHours,
        hasGoal: categoryGoals.yearlyGoal > 0,
        carryNote: null as string | null,
      }
    : {
        heading: `${formatMonthFull(currentMonthKey)} Progress`,
        subtitle:
          categoryGoals.monthlyGoal > 0
            ? `${categoryLabel} · ${categoryGoals.monthlyGoal} hrs/month`
            : `${categoryLabel} · No monthly hour requirement`,
        hoursLabel: formatHoursDecimal(monthlyStats.minuteAccounting.availableMinutes / 60),
        bibleStudies: monthlyStats.bibleStudies,
        initialCalls: monthlyStats.initialCalls,
        returnVisits: monthlyStats.returnVisits,
        percent: monthlyStats.percent,
        remainingHours: monthlyStats.remainingHours,
        hasGoal: monthlyStats.effectiveGoal > 0,
        carryNote: [
          monthlyStats.carriedForward > 0
            ? `+${formatHoursDecimal(monthlyStats.carriedForward)} hrs goal carried forward (${formatHoursDecimal(monthlyStats.effectiveGoal)} hrs total)`
            : null,
          monthlyStats.minuteAccounting.carriedOutMinutes > 0
            ? `Report: ${monthlyStats.minuteAccounting.reportedHours} hrs · ${monthlyStats.minuteAccounting.carriedOutMinutes}m carries to next month`
            : null,
        ]
          .filter(Boolean)
          .join(' · ') || null,
      };

  // Real cumulative chart series derived strictly from user-logged records
  const chartData = useMemo(() => {
    const monthRecords = records.filter((r) => r.date.startsWith(chartMonthKey));
    const shortMonth = getMonthShortName(chartMonthKey);
    const hoursArr: number[] = [];
    const studiesArr: number[] = [];

    for (const day of CHECKPOINT_DAYS) {
      const upToDay = monthRecords.filter((r) => Number(r.date.slice(8, 10)) <= day);
      const mins = upToDay.reduce((sum, r) => sum + r.durationMinutes, 0);
      const bs = getBibleStudyStatsForRecords(upToDay, students).uniquePeopleCount;
      hoursArr.push(Math.round((mins / 60) * 10) / 10);
      studiesArr.push(bs);
    }

    const baseScale = Math.max(categoryGoals.monthlyGoal, ...hoursArr, 10);
    const yMax = Math.ceil(baseScale / 10) * 10;

    const hoursPts = hoursArr.map((h, i) => ({
      x: X_COORDS[i],
      y: Math.round((110 - (h / yMax) * 90) * 10) / 10,
      val: h,
    }));

    const maxStudiesScale = Math.max(10, ...studiesArr);
    const studiesPts = studiesArr.map((s, i) => ({
      x: X_COORDS[i],
      y: Math.round((110 - (s / maxStudiesScale) * 40) * 10) / 10,
      val: s,
    }));

    return {
      labels: CHECKPOINT_DAYS.map((d) => `${shortMonth} ${d}`),
      hoursArr,
      studiesArr,
      hoursPts,
      studiesPts,
      yMax,
      yMid: Math.round(yMax / 2),
      hoursLine: hoursPts.map((p) => `${p.x},${p.y}`).join(' '),
      studiesLine: studiesPts.map((p) => `${p.x},${p.y}`).join(' '),
      hasAnyData: monthRecords.length > 0,
    };
  }, [records, students, chartMonthKey, categoryGoals.monthlyGoal]);

  const upcomingActivities = useMemo(() => {
    return [...activities]
      .filter((a) => !a.completed && a.date >= todayIso)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
      .slice(0, 3);
  }, [activities, todayIso]);

  // Automatic end-of-month / start-of-month report reminder
  const dueReminder = getDueReportReminder(todayIso);
  const dueReportAlreadySent = dueReminder ? Boolean(submittedReports[dueReminder.monthKey]) : false;
  const showReminderBanner =
    preferences.notifications.monthlyReportReminders &&
    dueReminder !== null &&
    !dueReportAlreadySent &&
    preferences.dismissedReminderMonth !== dueReminder.monthKey;

  const currentMonthReportSent = Boolean(submittedReports[currentMonthKey]);
  const activeIdx = Math.min(selectedPointIdx, chartData.labels.length - 1);

  // Post-20th unvisited Bible students reminder
  const dayOfMonth = parseISODate(todayIso).getDate();
  const lastDayOfMonth = getLastDayOfMonthISO(currentMonthKey);
  const unvisitedStudents = useMemo(
    () => getUnvisitedStudentsForMonth(students, records, currentMonthKey),
    [students, records, currentMonthKey]
  );
  const showUnvisitedBanner =
    preferences.notifications.bibleStudyReminders &&
    dayOfMonth > 20 &&
    unvisitedStudents.length > 0 &&
    preferences.dismissedUnvisitedReminderMonth !== currentMonthKey;

  const handleQuickScheduleVisit = (studentId: string, studentName: string, location: string) => {
    const displayTime = timeInputToDisplay(quickSchedTime);
    addActivity({
      date: quickSchedDate,
      time: displayTime,
      title: `Bible Study with ${studentName}`,
      type: 'study',
      studentId,
      location: location || undefined,
      reminderMinutes: preferences.notifications.defaultReminderMinutes,
      completed: false,
    });
    updateStudent(studentId, {
      nextStudyLabel: `${quickSchedDate === todayIso ? 'Today' : quickSchedDate} · ${displayTime}`,
    });
    setQuickSchedStudentId(null);
    showToast(`Visit scheduled with ${studentName}.`);
  };

  return (
    <>
      {/* Header */}
      <header className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-primary-container text-on-primary-container shrink-0">
            <Sun className="w-[22px] h-[22px] fill-current" />
          </span>
          <div className="min-w-0">
            <p className="font-label text-label-md text-on-surface-variant truncate">
              {categoryLabel} · {formatMonthFullYear(currentMonthKey)}
            </p>
            <h1 className="font-headline text-headline-md text-on-surface">Field Service</h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setView('settings')}
          aria-label="Open settings"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low transition-colors shrink-0"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* Active Timer Resume Banner */}
      {timer.isActive && (
        <button
          type="button"
          onClick={() => setView('timer')}
          className="w-full bg-secondary-container border border-outline-variant rounded-lg p-gutter-md flex items-center justify-between gap-gutter-sm hover:opacity-95 transition-opacity text-left"
        >
          <div className="flex items-center gap-gutter-sm">
            <Timer className="w-5 h-5 text-on-secondary-container shrink-0" />
            <div>
              <p className="font-title text-title-md text-on-secondary-container">
                Active ministry session {timer.isPaused ? '(Paused)' : 'running'}
              </p>
              <p className="font-mono text-label-md text-on-secondary-container tabular-nums">
                {formatTimerHMS(getElapsedSeconds())} elapsed · Tap to return
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-on-secondary-container shrink-0" />
        </button>
      )}

      {/* Automatic End-of-Month Report Reminder */}
      {showReminderBanner && dueReminder && (
        <article className="bg-tertiary-container border border-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="flex items-start gap-gutter-sm">
              <BellRing className="w-[22px] h-[22px] text-on-tertiary-container mt-0.5 shrink-0" />
              <div>
                <h2 className="font-title text-title-md text-on-tertiary-container">
                  Monthly Report Reminder
                </h2>
                <p className="font-body text-body-md text-on-tertiary-container text-pretty">
                  {dueReminder.isEndOfMonth
                    ? `It's the end of ${formatMonthFull(dueReminder.monthKey)}. Remember to submit your field service report.`
                    : `Please remember to submit your field service report for ${formatMonthFull(dueReminder.monthKey)}.`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissReminder(dueReminder.monthKey)}
              aria-label="Dismiss reminder"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-tertiary-container hover:bg-surface-container-lowest/60 transition-colors shrink-0"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>
          <div className="flex items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setView('details')}
              className="px-gutter-md py-2 rounded-md bg-surface-container-lowest text-on-surface font-label text-label-md border border-outline-variant hover:bg-surface-container-low transition-colors"
            >
              Review Report
            </button>
            <button
              type="button"
              onClick={() => openSendReport(dueReminder.monthKey)}
              className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-md bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity"
            >
              <Send className="w-4 h-4" />
              <span>Send Report</span>
            </button>
          </div>
        </article>
      )}

      {/* Post-20th Unvisited Bible Students Reminder */}
      {showUnvisitedBanner && (
        <article className="bg-error-container/50 border border-error/30 rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="flex items-start gap-gutter-sm min-w-0">
              <BellRing className="w-[22px] h-[22px] text-error mt-0.5 shrink-0" />
              <div className="min-w-0">
                <h2 className="font-title text-title-md text-error">
                  Unvisited Bible Students ({unvisitedStudents.length})
                </h2>
                <p className="font-body text-body-md text-on-surface text-pretty">
                  It&apos;s past the 20th — these students haven&apos;t been visited yet in{' '}
                  {formatMonthFull(currentMonthKey)}. Meet them before{' '}
                  {formatShortDateYear(lastDayOfMonth)}:
                </p>
                <p className="font-label text-label-md text-error mt-1">
                  {unvisitedStudents
                    .slice(0, 4)
                    .map((s) => s.name)
                    .join(', ')}
                  {unvisitedStudents.length > 4 ? ` + ${unvisitedStudents.length - 4} more` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissUnvisitedReminder(currentMonthKey)}
              aria-label="Dismiss unvisited students reminder"
              className="inline-flex items-center justify-center w-8 h-8 rounded-full text-error hover:bg-surface-container-lowest/60 transition-colors shrink-0"
            >
              <X className="w-[18px] h-[18px]" />
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
            <button
              type="button"
              onClick={() => setView('students')}
              className="px-gutter-md py-2 rounded-md bg-surface-container-lowest text-on-surface font-label text-label-md border border-outline-variant hover:bg-surface-container-low transition-colors"
            >
              View Students
            </button>
            <button
              type="button"
              onClick={() => {
                setQuickSchedDate(todayIso);
                setQuickSchedTime('16:00');
                setQuickSchedStudentId(unvisitedStudents[0]?.id ?? null);
                setUnvisitedModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-gutter-md py-2 rounded-md bg-error text-on-error font-label text-label-md hover:opacity-95 transition-opacity"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Schedule Visits</span>
            </button>
          </div>
        </article>
      )}

      {/* Monthly / Yearly Progress Card */}
      <section aria-labelledby="progress-heading">
        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <h2 id="progress-heading" className="font-title text-title-lg text-on-surface">
                {activeStats.heading}
              </h2>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="font-body text-body-md text-secondary hover:underline text-left"
              >
                {activeStats.subtitle} · Change
              </button>
            </div>

            {/* Monthly / Yearly Goal Toggle */}
            <div className="flex items-center gap-1 p-1 bg-surface-container-low border border-outline-variant rounded-md shrink-0">
              <button
                type="button"
                onClick={() => updatePreferences({ goalPeriod: 'monthly' })}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                  !isYearly
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => updatePreferences({ goalPeriod: 'yearly' })}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                  isYearly
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Yearly
              </button>
            </div>
          </header>

          <div className="flex flex-wrap items-baseline justify-between gap-x-gutter-lg gap-y-gutter-xs">
            <div className="flex flex-wrap items-baseline gap-x-gutter-lg gap-y-gutter-xs">
              <div className="flex items-baseline gap-1.5">
                <span className="font-display text-display-lg-mobile text-on-surface tabular-nums">
                  {activeStats.hoursLabel}
                </span>
                <span className="font-body text-body-lg text-on-surface-variant">hours</span>
              </div>
              <button
                type="button"
                onClick={() => openDetailsBibleStudents(isYearly ? 'yearly' : 'monthly')}
                aria-label="View recorded Bible students in Details"
                className="flex items-baseline gap-1.5 rounded-md px-1.5 -mx-1.5 py-0.5 hover:bg-secondary-container/60 transition-colors cursor-pointer text-left"
              >
                <span className="font-display text-display-lg-mobile text-secondary tabular-nums underline decoration-secondary/40 decoration-2 underline-offset-4">
                  {activeStats.bibleStudies}
                </span>
                <span className="font-body text-body-lg text-on-surface-variant">
                  {activeStats.bibleStudies === 1 ? 'Bible study' : 'Bible studies'}
                </span>
              </button>
            </div>

            {activeStats.hasGoal && (
              <span className="font-label text-label-md text-on-positive-container shrink-0 tabular-nums px-3 py-1 rounded-full bg-positive-container">
                {activeStats.percent}% of goal
              </span>
            )}
          </div>

          <div className="flex flex-col gap-gutter-xs">
            {activeStats.hasGoal && (
              <div
                className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden"
                role="progressbar"
                aria-valuenow={activeStats.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`${isYearly ? 'Yearly' : 'Monthly'} ministry hours progress`}
              >
                <div
                  className="h-full rounded-full bg-positive transition-transform duration-300 origin-left"
                  style={{ transform: `scaleX(${activeStats.percent / 100})` }}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between font-label text-label-md text-on-surface-variant gap-2">
              <span className="tabular-nums">
                {activeStats.initialCalls} Initial calls · {activeStats.returnVisits} Return visits
              </span>
              {activeStats.hasGoal && (
                <span className="tabular-nums shrink-0">
                  {activeStats.remainingHours === 0
                    ? 'Goal reached'
                    : `${formatHoursDecimal(activeStats.remainingHours)} hrs remaining`}
                </span>
              )}
            </div>

            {activeStats.carryNote && (
              <p className="font-label text-label-sm text-on-tertiary-container bg-tertiary-container/70 rounded-sm px-2.5 py-1.5 tabular-nums mt-0.5">
                {activeStats.carryNote}
              </p>
            )}
          </div>

          {/* Direct Send Report Footer */}
          <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
              {currentMonthReportSent ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-positive shrink-0" />
                  <span>{formatMonthFull(currentMonthKey)} report sent</span>
                </>
              ) : (
                <span>{formatMonthFull(currentMonthKey)} report not sent yet</span>
              )}
            </span>
            <button
              type="button"
              onClick={() => openSendReport(currentMonthKey)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>Send Report</span>
            </button>
          </div>
        </article>
      </section>

      {/* Ministry Recording Section */}
      <section aria-label="Ministry recording">
        <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-sm shadow-sm grid grid-cols-[1fr_1.4fr] items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setView('details')}
            className="flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-md py-2.5 rounded-md bg-surface-container-low text-on-surface font-label text-label-lg hover:bg-surface-container transition-colors whitespace-nowrap"
          >
            <History className="w-5 h-5 text-secondary shrink-0" />
            <span>Records</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (timer.isActive) {
                setView('timer');
              } else {
                setTimerSetupOpen(true);
              }
            }}
            className={`inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-md py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap ${
              !timer.isActive ? 'btn-start-pulse' : ''
            }`}
          >
            <Play className="w-5 h-5 fill-current shrink-0" />
            <span>{timer.isActive ? 'Resume Timer' : 'Start Ministry'}</span>
          </button>
        </div>
      </section>

      {/* Cumulative Progress Chart (Exactly TWO lines) */}
      <section aria-labelledby="chart-heading">
        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div className="min-w-0">
              <h2 id="chart-heading" className="font-title text-title-md text-on-surface">
                Cumulative Progress
              </h2>
              <p className="font-label text-label-md text-on-surface-variant tabular-nums">
                {chartData.hasAnyData
                  ? `${chartData.labels[activeIdx]}: ${chartData.hoursArr[activeIdx]} hrs · ${chartData.studiesArr[activeIdx]} ${chartData.studiesArr[activeIdx] === 1 ? 'study' : 'studies'}`
                  : 'No records logged for this month yet'}
              </p>
            </div>
            <label className="sr-only" htmlFor="period-select">
              Reporting period
            </label>
            <select
              id="period-select"
              value={chartMonthKey}
              onChange={(e) => {
                setChartMonthKey(e.target.value);
                setSelectedPointIdx(4);
              }}
              className="rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-md py-1.5 pl-3 pr-7 cursor-pointer"
            >
              {chartMonthOptions.map((key) => (
                <option key={key} value={key}>
                  {formatMonthShortYear(key)}
                </option>
              ))}
            </select>
          </header>

          {/* Legend */}
          <div className="flex items-center gap-gutter-md">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-secondary inline-block" />
              <span className="font-label text-label-md text-on-surface">Ministry Hours</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-full bg-primary inline-block" />
              <span className="font-label text-label-md text-on-surface">Bible Studies</span>
            </div>
          </div>

          {/* Two-Line Interactive SVG Chart */}
          <div className="w-full pt-1">
            <svg
              viewBox="0 0 320 140"
              className="w-full h-40 overflow-visible"
              role="img"
              aria-label="Cumulative progress chart showing Ministry Hours and Bible Studies"
            >
              <line x1="28" y1="20" x2="310" y2="20" stroke="#E5E2DC" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="28" y1="65" x2="310" y2="65" stroke="#E5E2DC" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="28" y1="110" x2="310" y2="110" stroke="#E5E2DC" strokeWidth="1" />

              <text x="20" y="24" textAnchor="end" className="fill-on-surface-variant text-[10px] font-label tabular-nums">
                {chartData.yMax}
              </text>
              <text x="20" y="69" textAnchor="end" className="fill-on-surface-variant text-[10px] font-label tabular-nums">
                {chartData.yMid}
              </text>
              <text x="20" y="114" textAnchor="end" className="fill-on-surface-variant text-[10px] font-label tabular-nums">
                0
              </text>

              {CHECKPOINT_DAYS.map((day, idx) => (
                <text
                  key={day}
                  x={X_COORDS[idx]}
                  y="128"
                  textAnchor="middle"
                  className="fill-on-surface-variant text-[10px] font-label tabular-nums"
                >
                  {day}
                </text>
              ))}

              <polyline
                fill="none"
                stroke="#277C78"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartData.hoursLine}
              />
              <polyline
                fill="none"
                stroke="#F9844A"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={chartData.studiesLine}
              />

              {chartData.hoursPts.map((pt, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <circle
                    key={`h-${idx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5.5 : 4}
                    fill="#277C78"
                    stroke={isSelected ? '#FFFFFF' : 'none'}
                    strokeWidth={isSelected ? 2 : 0}
                    className="cursor-pointer"
                    onClick={() => setSelectedPointIdx(idx)}
                    onMouseEnter={() => setSelectedPointIdx(idx)}
                  />
                );
              })}
              {chartData.studiesPts.map((pt, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <circle
                    key={`s-${idx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSelected ? 5.5 : 4}
                    fill="#F9844A"
                    stroke={isSelected ? '#FFFFFF' : 'none'}
                    strokeWidth={isSelected ? 2 : 0}
                    className="cursor-pointer"
                    onClick={() => setSelectedPointIdx(idx)}
                    onMouseEnter={() => setSelectedPointIdx(idx)}
                  />
                );
              })}
            </svg>
          </div>
        </article>
      </section>

      {/* Upcoming Activities */}
      <section aria-labelledby="upcoming-heading" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between">
          <h2 id="upcoming-heading" className="font-title text-title-lg text-on-surface">
            Upcoming Activities
          </h2>
          <button
            type="button"
            onClick={() => setView('calendar')}
            className="font-label text-label-lg text-secondary hover:underline"
          >
            View All
          </button>
        </div>

        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          {upcomingActivities.length === 0 ? (
            <li className="px-gutter-md py-6 text-center">
              <p className="font-body text-body-md text-on-surface-variant mb-2">
                No upcoming activities scheduled yet.
              </p>
              <button
                type="button"
                onClick={() => navigateToCalendarDate(todayIso)}
                className="font-label text-label-md text-secondary hover:underline"
              >
                Schedule your first activity
              </button>
            </li>
          ) : (
            upcomingActivities.map((act) => (
              <li key={act.id}>
                <button
                  type="button"
                  onClick={() => navigateToCalendarDate(act.date)}
                  className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
                >
                  <div className="flex items-center gap-gutter-sm min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getActivityDotColor(act.type)}`} />
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-on-surface truncate">{act.title}</p>
                      <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                        {formatRelativeDayLabel(act.date)} {act.time} · Reminder:{' '}
                        {formatReminderLabel(
                          act.reminderMinutes ?? preferences.notifications.defaultReminderMinutes
                        )}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
                </button>
              </li>
            ))
          )}
        </ul>
      </section>

      {/* Add App to Home Screen at bottom of Home */}
      <PWAInstallButton variant="card" />

      {/* Quick Category & Goal Modal */}
      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title="Publisher Category & Goal"
        maxWidthClass="max-w-sm"
      >
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-md text-on-surface">Select your category</span>
            <div className="grid grid-cols-2 gap-2">
              {(['Publisher', 'Pioneer'] as PublisherCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    updatePreferences({
                      publisherCategory: cat,
                      specialArrangements:
                        preferences.specialArrangements === 'Missionary (Field)'
                          ? 'None'
                          : preferences.specialArrangements,
                    })
                  }
                  className={`min-h-[44px] rounded-md font-label text-label-md border transition-colors ${
                    preferences.publisherCategory === cat &&
                    preferences.specialArrangements !== 'Missionary (Field)'
                      ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                      : 'border-outline-variant bg-surface-container-lowest text-on-surface'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {preferences.publisherCategory === 'Pioneer' && (
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Pioneer arrangement</span>
              {(
                [
                  { id: 'Auxiliary (15 hrs)', sub: '15 hrs/mo · 180 hrs/yr' },
                  { id: 'Auxiliary (30 hrs)', sub: '30 hrs/mo · 360 hrs/yr' },
                  { id: 'Regular (50 hrs)', sub: '50 hrs/mo · 600 hrs/yr' },
                  { id: 'Special (130 hrs)', sub: '130 hrs/mo · 1,560 hrs/yr' },
                ] as { id: PioneerCategory; sub: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    updatePreferences({
                      pioneerCategory: opt.id,
                      specialArrangements:
                        preferences.specialArrangements === 'Missionary (Field)'
                          ? 'None'
                          : preferences.specialArrangements,
                    })
                  }
                  className={`w-full text-left min-h-[46px] px-3 py-2 rounded-md border transition-colors flex items-center justify-between gap-2 ${
                    preferences.pioneerCategory === opt.id &&
                    preferences.specialArrangements !== 'Missionary (Field)'
                      ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                      : 'border-outline-variant bg-surface-container-lowest text-on-surface'
                  }`}
                >
                  <span className="font-label text-label-md">{opt.id}</span>
                  <span className="font-label text-label-sm opacity-80 tabular-nums">{opt.sub}</span>
                </button>
              ))}
            </div>
          )}

          {preferences.publisherCategory === 'Publisher' && (
            <div className="grid grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Personal monthly goal
                </span>
                <input
                  type="number"
                  min={0}
                  value={preferences.customMonthlyGoal}
                  onChange={(e) =>
                    updatePreferences({
                      customMonthlyGoal: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  placeholder="0 (optional)"
                  className="min-h-[42px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Personal yearly goal
                </span>
                <input
                  type="number"
                  min={0}
                  value={preferences.customYearlyGoal}
                  onChange={(e) =>
                    updatePreferences({
                      customYearlyGoal: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  placeholder="0 (optional)"
                  className="min-h-[42px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
                />
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              updatePreferences({
                specialArrangements:
                  preferences.specialArrangements === 'Missionary (Field)'
                    ? ('None' as SpecialArrangement)
                    : ('Missionary (Field)' as SpecialArrangement),
              })
            }
            className={`w-full text-left min-h-[44px] px-3 rounded-md border flex items-center justify-between transition-colors ${
              preferences.specialArrangements === 'Missionary (Field)'
                ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                : 'border-outline-variant bg-surface-container-lowest text-on-surface'
            }`}
          >
            <span className="font-label text-label-md">Missionary (Field)</span>
            <span className="font-label text-label-sm opacity-80 tabular-nums">130 hrs/mo</span>
          </button>

          <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer">
            <span className="font-body text-body-md text-on-surface">
              Carry forward unaccomplished hours
            </span>
            <input
              type="checkbox"
              checked={preferences.carryForwardUnaccomplished}
              onChange={(e) =>
                updatePreferences({ carryForwardUnaccomplished: e.target.checked })
              }
              className="fs-checkbox w-5 h-5 rounded border-outline-variant"
            />
          </label>

          <button
            type="button"
            onClick={() => setCategoryModalOpen(false)}
            className="w-full min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-lg"
          >
            Done
          </button>
        </div>
      </Modal>

      {/* Ministry Timer Setup Modal */}
      <Modal
        open={timerSetupOpen}
        onClose={() => setTimerSetupOpen(false)}
        title="How long do you plan to be in the ministry?"
      >
        <div
          className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm mb-gutter-lg"
          role="radiogroup"
          aria-label="Planned ministry duration"
        >
          {DURATION_OPTIONS.map((opt) => {
            const selected = plannedMinutes === opt.minutes;
            return (
              <button
                key={opt.minutes}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPlannedMinutes(opt.minutes)}
                className={`min-h-[44px] px-3 py-2 rounded-md font-label text-label-md transition-colors whitespace-nowrap ${
                  selected
                    ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                    : 'border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => {
            setTimerSetupOpen(false);
            startTimer(plannedMinutes);
          }}
          className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[48px] px-gutter-lg py-3 rounded-md bg-primary text-on-primary font-label text-label-lg shadow-sm hover:opacity-95 transition-opacity"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>Start Ministry</span>
        </button>
      </Modal>
      {/* Quick Schedule Unvisited Students Modal */}
      <Modal
        open={unvisitedModalOpen}
        onClose={() => setUnvisitedModalOpen(false)}
        title="Schedule Unvisited Students"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-gutter-sm">
          <p className="font-body text-body-md text-on-surface-variant">
            Choose a student to plan a visit before {formatShortDateYear(lastDayOfMonth)}.
          </p>
          <ul className="divide-y divide-outline-variant rounded-md border border-outline-variant bg-surface-container-lowest max-h-80 overflow-y-auto">
            {unvisitedStudents.map((stu) => {
              const isOpen = quickSchedStudentId === stu.id;
              return (
                <li key={stu.id} className="p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-error truncate">{stu.name}</p>
                      {stu.nextStudyLabel ? (
                        <p className="font-label text-label-sm text-secondary tabular-nums">
                          Scheduled: {stu.nextStudyLabel}
                        </p>
                      ) : (
                        <p className="font-label text-label-sm text-on-surface-variant">
                          Not visited yet this month
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setQuickSchedStudentId(isOpen ? null : stu.id);
                        setQuickSchedDate(todayIso);
                      }}
                      className="px-3 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md shrink-0"
                    >
                      {isOpen ? 'Close' : 'Schedule'}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="bg-surface-container-low rounded-md p-2.5 flex flex-col gap-2">
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="date"
                          min={todayIso}
                          max={lastDayOfMonth}
                          value={quickSchedDate}
                          onChange={(e) => setQuickSchedDate(e.target.value)}
                          className="min-h-[40px] px-2.5 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
                        />
                        <input
                          type="time"
                          value={quickSchedTime}
                          onChange={(e) => setQuickSchedTime(e.target.value)}
                          className="min-h-[40px] px-2.5 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleQuickScheduleVisit(stu.id, stu.name, stu.location)}
                        className="min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-md"
                      >
                        Add to Calendar
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setUnvisitedModalOpen(false);
                navigateToCalendarDate(todayIso);
              }}
              className="px-4 py-2 rounded-md bg-surface-container-low text-on-surface font-label text-label-md"
            >
              Open Calendar
            </button>
            <button
              type="button"
              onClick={() => setUnvisitedModalOpen(false)}
              className="px-4 py-2 rounded-md bg-secondary text-on-secondary font-label text-label-md"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};
