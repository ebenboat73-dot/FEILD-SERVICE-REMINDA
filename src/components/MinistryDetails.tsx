import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MinistryRecord } from '../types';
import {
  calculateMonthlyMinutesAccounting,
  calculateMonthlyProgressWithCarry,
  countStudentIds,
  expandStudentCounts,
  formatDurationColon,
  formatDurationHM,
  formatHoursDecimal,
  formatMonthShortYear,
  formatRecordDate,
  formatShortDateYear,
  formatTimestampLabel,
  getBibleStudyStatsForRecords,
  getCategoryGoals,
  getCategoryLabel,
  getCurrentMonthKey,
  getLastDayOfMonthISO,
  getMonthKeysInRange,
  getServiceYearInfo,
  getTodayISO,
  getVisitedStudentIdsForMonth,
  parseISODate,
  shiftMonthKey,
} from '../utils/dateUtils';
import { findExactStudentMatch } from '../utils/studentUtils';
import { Modal } from './Modal';
import { PWAInstallButton } from './PWAInstallButton';
import { StudentNameInput } from './StudentNameInput';

export const MinistryDetails: React.FC = () => {
  const {
    records,
    students,
    addStudent,
    addRecord,
    updateRecord,
    deleteRecord,
    recordStudiesForStudents,
    syncRecordStudies,
    openStudentProfile,
    detailsNavRequest,
    clearDetailsNavRequest,
    openSendReport,
    submittedReports,
    preferences,
    showToast,
  } = useApp();

  const currentMonthKey = getCurrentMonthKey();
  const todayIso = getTodayISO();
  const isAfter15th = parseISODate(todayIso).getDate() > 15;
  const visitedCurrentMonth = useMemo(
    () => getVisitedStudentIdsForMonth(students, records, currentMonthKey),
    [students, records, currentMonthKey]
  );

  const [periodMode, setPeriodMode] = useState<'monthly' | 'yearly'>(
    preferences.goalPeriod === 'yearly' || preferences.reportingScheme === 'Service Year View'
      ? 'yearly'
      : 'monthly'
  );
  const [analyticsTab, setAnalyticsTab] = useState<'records' | 'students'>('records');
  const [monthKey, setMonthKey] = useState<string>(currentMonthKey);
  const [yearAnchorMonth, setYearAnchorMonth] = useState<string>(currentMonthKey);
  const analyticsSectionRef = useRef<HTMLElement | null>(null);

  const scrollToBibleStudentsTab = () => {
    setAnalyticsTab('students');
    window.setTimeout(() => {
      analyticsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  useEffect(() => {
    if (!detailsNavRequest) return;
    if (detailsNavRequest.period) {
      setPeriodMode(detailsNavRequest.period);
    }
    setAnalyticsTab(detailsNavRequest.tab);
    clearDetailsNavRequest();
    window.setTimeout(() => {
      analyticsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  }, [detailsNavRequest, clearDetailsNavRequest]);

  // Add / Adjust Ministry Record Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MinistryRecord | null>(null);
  const [formDate, setFormDate] = useState(todayIso);
  const [formHours, setFormHours] = useState(1);
  const [formMinutes, setFormMinutes] = useState(0);
  const [formIC, setFormIC] = useState(0);
  const [formRV, setFormRV] = useState(0);
  const [formStudentCounts, setFormStudentCounts] = useState<Record<string, number>>({});
  const [formLegacyManualBS, setFormLegacyManualBS] = useState(0);
  const [formNotes, setFormNotes] = useState('');
  const [addingInlineStudent, setAddingInlineStudent] = useState(false);
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentLocation, setNewStudentLocation] = useState('');

  // Dedicated "Add Studies" Modal
  const [studyModalOpen, setStudyModalOpen] = useState(false);
  const [studyDate, setStudyDate] = useState(todayIso);
  const [studySearch, setStudySearch] = useState('');
  const [studyPickerCounts, setStudyPickerCounts] = useState<Record<string, number>>({});
  const [studyAddNewOpen, setStudyAddNewOpen] = useState(false);
  const [studyNewName, setStudyNewName] = useState('');
  const [studyNewLocation, setStudyNewLocation] = useState('');
  const [studyNotes, setStudyNotes] = useState('');

  // Adjust Total Hours Modal
  const [totalHoursModalOpen, setTotalHoursModalOpen] = useState(false);
  const [adjustTotalHours, setAdjustTotalHours] = useState(0);
  const [adjustTotalMinutes, setAdjustTotalMinutes] = useState(0);

  const serviceYear = useMemo(() => getServiceYearInfo(yearAnchorMonth), [yearAnchorMonth]);
  const categoryLabel = getCategoryLabel(preferences);
  const categoryGoals = getCategoryGoals(preferences);

  const filteredRecords = useMemo(() => {
    if (periodMode === 'monthly') {
      return [...records]
        .filter((r) => r.date.startsWith(monthKey))
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    }
    const syMonths = new Set(getMonthKeysInRange(serviceYear.startMonth, serviceYear.endMonth));
    return [...records]
      .filter((r) => syMonths.has(r.date.slice(0, 7)))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [records, periodMode, monthKey, serviceYear.startMonth, serviceYear.endMonth]);

  const studyStats = useMemo(
    () => getBibleStudyStatsForRecords(filteredRecords, students),
    [filteredRecords, students]
  );

  // Study stats specifically for the month of studyDate (inside Add Studies modal)
  const studyDateMonthKey = studyDate.slice(0, 7);
  const existingCountsForStudyMonth = useMemo(() => {
    const monthRecs = records.filter((r) => r.date.startsWith(studyDateMonthKey));
    const stats = getBibleStudyStatsForRecords(monthRecs, students);
    const map = new Map<string, number>();
    for (const st of stats.studentStats) {
      map.set(st.studentId, st.sessionCount);
    }
    return map;
  }, [records, students, studyDateMonthKey]);

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        minutes: acc.minutes + r.durationMinutes,
        initialCalls: acc.initialCalls + r.initialCalls,
        returnVisits: acc.returnVisits + r.returnVisits,
      }),
      { minutes: 0, initialCalls: 0, returnVisits: 0 }
    );
  }, [filteredRecords]);

  const minuteAccounting = useMemo(
    () => calculateMonthlyMinutesAccounting(monthKey, records),
    [monthKey, records]
  );

  const monthlyCarry = useMemo(
    () =>
      calculateMonthlyProgressWithCarry(
        monthKey,
        categoryGoals.monthlyGoal,
        records,
        preferences.carryForwardUnaccomplished,
        preferences.trackingStartMonth
      ),
    [
      monthKey,
      categoryGoals.monthlyGoal,
      records,
      preferences.carryForwardUnaccomplished,
      preferences.trackingStartMonth,
    ]
  );

  const recentMeta = useMemo(() => {
    if (records.length === 0) return null;
    const byDate = [...records].sort((a, b) => b.date.localeCompare(a.date));
    const byCreated = [...records].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return {
      lastMinistryDate: byDate[0].date,
      lastAddedAt: byCreated[0].createdAt,
    };
  }, [records]);

  const activeStudents = useMemo(() => students.filter((s) => !s.archived), [students]);
  const studentNameMap = useMemo(
    () => new Map(students.map((s) => [s.id, s.name])),
    [students]
  );
  const reportForSelectedMonth = submittedReports[monthKey];

  const filteredStudyModalStudents = useMemo(() => {
    const q = studySearch.trim().toLowerCase();
    if (!q) return activeStudents;
    return activeStudents.filter(
      (s) => s.name.toLowerCase().includes(q) || s.location.toLowerCase().includes(q)
    );
  }, [activeStudents, studySearch]);

  const selectedUniqueStudentCount = useMemo(
    () => Object.values(formStudentCounts).filter((c) => c > 0).length,
    [formStudentCounts]
  );
  const selectedTotalSessions = useMemo(
    () => Object.values(formStudentCounts).reduce((sum, c) => sum + c, 0),
    [formStudentCounts]
  );

  const studyModalSummary = useMemo(() => {
    let totalSessions = 0;
    let newPeopleForMonth = 0;
    let repeatPeople = 0;
    for (const [id, count] of Object.entries(studyPickerCounts)) {
      if (count <= 0) continue;
      totalSessions += count;
      if ((existingCountsForStudyMonth.get(id) ?? 0) > 0) {
        repeatPeople += 1;
      } else {
        newPeopleForMonth += 1;
      }
    }
    return { totalSessions, newPeopleForMonth, repeatPeople };
  }, [studyPickerCounts, existingCountsForStudyMonth]);

  const openAdjustModal = (record?: MinistryRecord) => {
    setAddingInlineStudent(false);
    setNewStudentName('');
    setNewStudentLocation('');
    if (record) {
      setEditingRecord(record);
      setFormDate(record.date);
      setFormHours(Math.floor(record.durationMinutes / 60));
      setFormMinutes(record.durationMinutes % 60);
      setFormIC(record.initialCalls);
      setFormRV(record.returnVisits);
      const hasLinked = Boolean(record.studentIds && record.studentIds.length > 0);
      setFormStudentCounts(hasLinked ? countStudentIds(record.studentIds) : {});
      setFormLegacyManualBS(hasLinked ? 0 : record.bibleStudies);
      setFormNotes(record.notes ?? '');
    } else {
      setEditingRecord(null);
      setFormDate(
        periodMode === 'monthly' && monthKey !== currentMonthKey ? `${monthKey}-01` : todayIso
      );
      setFormHours(1);
      setFormMinutes(0);
      setFormIC(0);
      setFormRV(0);
      setFormStudentCounts({});
      setFormLegacyManualBS(0);
      setFormNotes('');
    }
    setModalOpen(true);
  };

  const currentDisplayedTotalMinutes =
    periodMode === 'monthly' ? minuteAccounting.availableMinutes : totals.minutes;
  const minAdjustableTotalMinutes =
    periodMode === 'monthly' ? minuteAccounting.carriedInMinutes : 0;

  const openAdjustTotalHoursModal = () => {
    setAdjustTotalHours(Math.floor(currentDisplayedTotalMinutes / 60));
    setAdjustTotalMinutes(currentDisplayedTotalMinutes % 60);
    setTotalHoursModalOpen(true);
  };

  const handleSaveTotalHours = () => {
    const requestedTotal = Math.max(
      minAdjustableTotalMinutes,
      adjustTotalHours * 60 + adjustTotalMinutes
    );
    const delta = requestedTotal - currentDisplayedTotalMinutes;

    if (delta === 0) {
      setTotalHoursModalOpen(false);
      return;
    }

    if (delta > 0) {
      let targetDate = todayIso;
      if (periodMode === 'monthly') {
        targetDate = monthKey === currentMonthKey ? todayIso : getLastDayOfMonthISO(monthKey);
      } else {
        const syMonths = getMonthKeysInRange(serviceYear.startMonth, serviceYear.endMonth);
        if (!syMonths.includes(currentMonthKey)) {
          targetDate = getLastDayOfMonthISO(serviceYear.endMonth);
        }
      }
      addRecord({
        date: targetDate,
        durationMinutes: delta,
        initialCalls: 0,
        returnVisits: 0,
        bibleStudies: 0,
        notes: 'Total hours adjustment',
      });
    } else {
      let toSubtract = Math.abs(delta);
      // Prefer adjusting prior adjustment-only records first, then newest records
      const prioritized = [...filteredRecords].sort((a, b) => {
        const aAdj = a.notes === 'Total hours adjustment' ? 0 : 1;
        const bAdj = b.notes === 'Total hours adjustment' ? 0 : 1;
        if (aAdj !== bAdj) return aAdj - bAdj;
        return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
      });

      for (const rec of prioritized) {
        if (toSubtract <= 0) break;
        if (rec.durationMinutes <= 0) continue;
        const take = Math.min(rec.durationMinutes, toSubtract);
        const remaining = rec.durationMinutes - take;
        toSubtract -= take;

        const isEmptyAdjustment =
          rec.notes === 'Total hours adjustment' &&
          remaining === 0 &&
          rec.initialCalls === 0 &&
          rec.returnVisits === 0 &&
          rec.bibleStudies === 0 &&
          (!rec.studentIds || rec.studentIds.length === 0);

        if (isEmptyAdjustment) {
          deleteRecord(rec.id);
        } else {
          updateRecord(rec.id, { durationMinutes: remaining });
        }
      }
    }

    setTotalHoursModalOpen(false);
    showToast(`Total hours updated to ${formatDurationColon(requestedTotal)}.`);
  };

  const openAddStudiesModal = () => {
    setStudyDate(
      periodMode === 'monthly' && monthKey !== currentMonthKey ? `${monthKey}-01` : todayIso
    );
    setStudySearch('');
    setStudyPickerCounts({});
    setStudyAddNewOpen(false);
    setStudyNewName('');
    setStudyNewLocation('');
    setStudyNotes('');
    setStudyModalOpen(true);
  };

  const incrementCount = (
    setter: React.Dispatch<React.SetStateAction<Record<string, number>>>,
    studentId: string
  ) => {
    setter((prev) => ({ ...prev, [studentId]: (prev[studentId] ?? 0) + 1 }));
  };

  const decrementCount = (
    setter: React.Dispatch<React.SetStateAction<Record<string, number>>>,
    studentId: string
  ) => {
    setter((prev) => {
      const nextCount = (prev[studentId] ?? 0) - 1;
      const next = { ...prev };
      if (nextCount <= 0) delete next[studentId];
      else next[studentId] = nextCount;
      return next;
    });
  };

  const handleInlineAddStudent = () => {
    const trimmed = newStudentName.trim();
    if (!trimmed) return;
    const duplicate = findExactStudentMatch(trimmed, students);
    if (duplicate) {
      showToast(
        `${duplicate.name} already exists${duplicate.archived ? ' (archived)' : ''}.`
      );
      return;
    }
    const created = addStudent({
      name: trimmed,
      contact: '',
      location: newStudentLocation.trim(),
      notes: '',
    });
    setFormStudentCounts((prev) => ({ ...prev, [created.id]: 1 }));
    setNewStudentName('');
    setNewStudentLocation('');
    setAddingInlineStudent(false);
    showToast(`Added ${created.name} to Bible Students.`);
  };

  const handleStudyModalAddNew = () => {
    const trimmed = studyNewName.trim();
    if (!trimmed) return;
    const duplicate = findExactStudentMatch(trimmed, students);
    if (duplicate) {
      showToast(
        `${duplicate.name} already exists${duplicate.archived ? ' (archived)' : ''}.`
      );
      return;
    }
    const created = addStudent({
      name: trimmed,
      contact: '',
      location: studyNewLocation.trim(),
      notes: '',
    });
    setStudyPickerCounts((prev) => ({ ...prev, [created.id]: 1 }));
    setStudyNewName('');
    setStudyNewLocation('');
    setStudyAddNewOpen(false);
    showToast(`Added ${created.name} to Bible Students.`);
  };

  const handleSaveStudiesOnly = () => {
    const expandedIds = expandStudentCounts(studyPickerCounts);
    if (expandedIds.length === 0) return;

    const uniqueIdsInBatch = new Set(expandedIds).size;
    const created = addRecord({
      date: studyDate,
      durationMinutes: 0,
      initialCalls: 0,
      returnVisits: 0,
      bibleStudies: uniqueIdsInBatch,
      studentIds: expandedIds,
      notes: studyNotes.trim() || undefined,
    });
    recordStudiesForStudents(expandedIds, studyDate, studyNotes, created.id);
    setStudyModalOpen(false);
    if (studyModalSummary.newPeopleForMonth > 0) {
      showToast(
        `Saved! +${studyModalSummary.newPeopleForMonth} new Bible ${
          studyModalSummary.newPeopleForMonth === 1 ? 'study' : 'studies'
        } added to dashboard.`
      );
    } else {
      showToast(
        `Updated study ${studyModalSummary.totalSessions === 1 ? 'count' : 'counts'} for this month.`
      );
    }
  };

  const handleSave = () => {
    const durationMinutes = Math.max(0, formHours * 60 + formMinutes);
    const expandedIds = expandStudentCounts(formStudentCounts);
    const uniqueCountForRecord =
      expandedIds.length > 0 ? selectedUniqueStudentCount : formLegacyManualBS;

    if (editingRecord) {
      updateRecord(editingRecord.id, {
        date: formDate,
        durationMinutes,
        initialCalls: formIC,
        returnVisits: formRV,
        bibleStudies: uniqueCountForRecord,
        studentIds: expandedIds.length > 0 ? expandedIds : undefined,
        notes: formNotes.trim() || undefined,
      });
      syncRecordStudies(editingRecord.id, expandedIds, formDate, formNotes);
      showToast('Ministry record updated.');
    } else {
      const created = addRecord({
        date: formDate,
        durationMinutes,
        initialCalls: formIC,
        returnVisits: formRV,
        bibleStudies: uniqueCountForRecord,
        studentIds: expandedIds.length > 0 ? expandedIds : undefined,
        notes: formNotes.trim() || undefined,
      });
      if (expandedIds.length > 0) {
        recordStudiesForStudents(expandedIds, formDate, formNotes, created.id);
      }
      showToast('Ministry record added.');
    }
    setModalOpen(false);
  };

  const handleDelete = () => {
    if (!editingRecord) return;
    deleteRecord(editingRecord.id);
    setModalOpen(false);
    showToast('Record removed.');
  };

  const formatRecordStudiesSummary = (rec: MinistryRecord): string => {
    const ids = rec.studentIds ?? [];
    if (ids.length === 0) {
      return `${rec.bibleStudies} ${rec.bibleStudies === 1 ? 'Bible study' : 'Bible studies'}`;
    }
    const counts = countStudentIds(ids);
    const parts = Object.entries(counts).map(([id, cnt]) => {
      const name = studentNameMap.get(id) ?? 'Student';
      return cnt > 1 ? `${name} (${cnt}×)` : name;
    });
    return parts.join(', ');
  };

  const prevMonthShort = formatMonthShortYear(shiftMonthKey(monthKey, -1)).split(' ')[0];
  const nextMonthShort = formatMonthShortYear(shiftMonthKey(monthKey, 1)).split(' ')[0];

  return (
    <>
      {/* Header & Period Selector */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Ministry Details</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            {periodMode === 'monthly'
              ? `${categoryLabel} · Monthly summary`
              : `${categoryLabel} · ${serviceYear.rangeLabel}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="flex items-center gap-1 p-1 bg-surface-container-low border border-outline-variant rounded-md">
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              className={`px-2.5 py-1 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                periodMode === 'monthly'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('yearly')}
              className={`px-2.5 py-1 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                periodMode === 'yearly'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Yearly
            </button>
          </div>

          <div className="flex items-center gap-1 bg-surface-container-lowest border border-outline-variant rounded-md p-1">
            <button
              type="button"
              aria-label={periodMode === 'monthly' ? 'Previous month' : 'Previous service year'}
              onClick={() => {
                if (periodMode === 'monthly') {
                  setMonthKey((k) => shiftMonthKey(k, -1));
                } else {
                  setYearAnchorMonth((k) => shiftMonthKey(k, -12));
                }
              }}
              className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:bg-surface-container-low transition-colors"
            >
              <ChevronLeft className="w-[18px] h-[18px]" />
            </button>
            <span className="px-2 font-label text-label-md text-on-surface tabular-nums whitespace-nowrap">
              {periodMode === 'monthly' ? formatMonthShortYear(monthKey) : serviceYear.label}
            </span>
            <button
              type="button"
              aria-label={periodMode === 'monthly' ? 'Next month' : 'Next service year'}
              onClick={() => {
                if (periodMode === 'monthly') {
                  setMonthKey((k) => shiftMonthKey(k, 1));
                } else {
                  setYearAnchorMonth((k) => shiftMonthKey(k, 12));
                }
              }}
              className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:bg-surface-container-low transition-colors"
            >
              <ChevronRight className="w-[18px] h-[18px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Totals Summary Card */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-md">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
          <button
            type="button"
            onClick={openAdjustTotalHoursModal}
            aria-label="Adjust total hours recorded"
            className="text-left rounded-md px-1.5 -mx-1.5 py-0.5 hover:bg-surface-container-low transition-colors cursor-pointer"
          >
            <span className="font-label text-label-md text-on-surface-variant block">
              Ministry Hours
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums underline decoration-outline-variant decoration-2 underline-offset-4">
              {periodMode === 'monthly'
                ? formatDurationColon(minuteAccounting.availableMinutes)
                : formatDurationColon(totals.minutes)}
            </span>
          </button>
          <button
            type="button"
            onClick={scrollToBibleStudentsTab}
            aria-label="Open Bible Students list beside Record History"
            className="text-left rounded-md px-1.5 -mx-1.5 py-0.5 hover:bg-secondary-container/60 transition-colors cursor-pointer"
          >
            <span className="font-label text-label-md text-on-surface-variant block">
              Bible Studies
            </span>
            <span className="font-headline text-headline-lg text-secondary tabular-nums underline decoration-secondary/40 decoration-2 underline-offset-4">
              {studyStats.uniquePeopleCount}
            </span>
            {studyStats.totalSessions > studyStats.uniquePeopleCount && (
              <span className="font-label text-label-sm text-on-surface-variant block tabular-nums">
                {studyStats.totalSessions} times conducted
              </span>
            )}
          </button>
          <div>
            <span className="font-label text-label-md text-on-surface-variant block">
              Initial Calls
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {totals.initialCalls}
            </span>
          </div>
          <div>
            <span className="font-label text-label-md text-on-surface-variant block">
              Return Visits
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {totals.returnVisits}
            </span>
          </div>
        </div>

        {/* Whole-hour report rollover note */}
        {periodMode === 'monthly' &&
          (minuteAccounting.availableMinutes > 0 || minuteAccounting.carriedInMinutes > 0) && (
            <p className="font-label text-label-sm text-on-surface-variant bg-surface-container-low rounded-sm px-3 py-1.5 tabular-nums">
              Reportable:{' '}
              <strong className="text-on-surface">
                {minuteAccounting.reportedHours}{' '}
                {minuteAccounting.reportedHours === 1 ? 'hr' : 'hrs'}
              </strong>
              {minuteAccounting.carriedInMinutes > 0
                ? ` · +${minuteAccounting.carriedInMinutes}m from ${prevMonthShort}`
                : ''}
              {minuteAccounting.carriedOutMinutes > 0
                ? ` · ${minuteAccounting.carriedOutMinutes}m carries to ${nextMonthShort}`
                : ''}
            </p>
          )}

        {/* Carryover or Yearly goal indicator */}
        {periodMode === 'monthly' && monthlyCarry.effectiveGoal > 0 && (
          <p className="font-label text-label-sm text-on-surface-variant bg-surface-container-low rounded-sm px-3 py-1.5 tabular-nums">
            Goal: {formatHoursDecimal(monthlyCarry.baseGoal)} hrs
            {monthlyCarry.carriedForward > 0
              ? ` + ${formatHoursDecimal(monthlyCarry.carriedForward)} hrs carried forward = ${formatHoursDecimal(monthlyCarry.effectiveGoal)} hrs`
              : ''}
            {' · '}
            {monthlyCarry.remainingHours === 0
              ? 'Goal reached'
              : `${formatHoursDecimal(monthlyCarry.remainingHours)} hrs remaining`}
          </p>
        )}

        {periodMode === 'yearly' && categoryGoals.yearlyGoal > 0 && (
          <p className="font-label text-label-sm text-on-surface-variant bg-surface-container-low rounded-sm px-3 py-1.5 tabular-nums">
            Yearly Goal: {categoryGoals.yearlyGoal} hrs ({serviceYear.rangeLabel}) ·{' '}
            {Math.max(0, Math.round((categoryGoals.yearlyGoal - totals.minutes / 60) * 10) / 10)}{' '}
            hrs remaining
          </p>
        )}

        <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col sm:flex-row sm:items-center gap-x-gutter-md gap-y-1">
            {periodMode === 'monthly' && reportForSelectedMonth && (
              <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-positive-container">
                <CheckCircle2 className="w-3.5 h-3.5 text-positive" />
                <span>Report sent</span>
              </span>
            )}
            {recentMeta ? (
              <>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  Last ministry: {formatShortDateYear(recentMeta.lastMinistryDate)}
                </span>
                <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  Last added: {formatTimestampLabel(recentMeta.lastAddedAt)}
                </span>
              </>
            ) : (
              <span className="font-label text-label-sm text-on-surface-variant">
                No records logged yet
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openAddStudiesModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary text-on-secondary font-label text-label-md hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Add Studies</span>
            </button>
            <button
              type="button"
              onClick={() => openSendReport(periodMode === 'monthly' ? monthKey : currentMonthKey)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>Send Report</span>
            </button>
            <button
              type="button"
              onClick={openAdjustTotalHoursModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Adjust</span>
            </button>
            <button
              type="button"
              onClick={() => openAdjustModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Record</span>
            </button>
          </div>
        </div>
      </article>

      {/* Data Analytics Toggle: Record History vs Bible Students */}
      <section
        ref={analyticsSectionRef}
        aria-label="Ministry analytics"
        className="flex flex-col gap-gutter-sm scroll-mt-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-1 p-1 bg-surface-container-low border border-outline-variant rounded-md">
            <button
              type="button"
              onClick={() => setAnalyticsTab('records')}
              className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                analyticsTab === 'records'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Record History ({filteredRecords.length})
            </button>
            <button
              type="button"
              onClick={() => setAnalyticsTab('students')}
              className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                analyticsTab === 'students'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Bible Students ({studyStats.uniquePeopleCount})
            </button>
          </div>

          {analyticsTab === 'students' && (
            <button
              type="button"
              onClick={openAddStudiesModal}
              className="inline-flex items-center gap-1 font-label text-label-md text-secondary hover:underline whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Studies</span>
            </button>
          )}
        </div>

        {analyticsTab === 'records' ? (
          <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
            {filteredRecords.length === 0 ? (
              <li className="px-gutter-md py-8 text-center">
                <p className="font-body text-body-md text-on-surface-variant mb-2">
                  No ministry records for{' '}
                  {periodMode === 'monthly' ? formatMonthShortYear(monthKey) : serviceYear.label}.
                </p>
                <button
                  type="button"
                  onClick={() => openAdjustModal()}
                  className="font-label text-label-md text-secondary hover:underline"
                >
                  Add your first record
                </button>
              </li>
            ) : (
              filteredRecords.map((rec) => (
                <li key={rec.id}>
                  <button
                    type="button"
                    onClick={() => openAdjustModal(rec)}
                    className="w-full text-left px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-on-surface">
                        {formatRecordDate(rec.date)}
                      </p>
                      <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                        {rec.initialCalls}{' '}
                        {rec.initialCalls === 1 ? 'Initial call' : 'Initial calls'} ·{' '}
                        {rec.returnVisits}{' '}
                        {rec.returnVisits === 1 ? 'Return visit' : 'Return visits'} ·{' '}
                        {formatRecordStudiesSummary(rec)}
                      </p>
                    </div>
                    <span className="font-label text-label-lg text-secondary tabular-nums shrink-0">
                      {formatDurationHM(rec.durationMinutes)}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="font-label text-label-sm text-on-surface-variant">
              Each person counts as 1 Bible study for{' '}
              {periodMode === 'monthly' ? formatMonthShortYear(monthKey) : serviceYear.label}, with
              total times conducted shown beside each name.
            </p>
            <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
              {studyStats.studentStats.length === 0 && studyStats.unlinkedManualCount === 0 ? (
                <li className="px-gutter-md py-8 text-center">
                  <p className="font-body text-body-md text-on-surface-variant mb-2">
                    No Bible studies recorded for{' '}
                    {periodMode === 'monthly' ? formatMonthShortYear(monthKey) : serviceYear.label}.
                  </p>
                  <button
                    type="button"
                    onClick={openAddStudiesModal}
                    className="font-label text-label-md text-secondary hover:underline"
                  >
                    Tap Add Studies to choose or add students
                  </button>
                </li>
              ) : (
                <>
                  {studyStats.studentStats.map((stat) => (
                    <li key={stat.studentId}>
                      <button
                        type="button"
                        onClick={() => {
                          if (studentNameMap.has(stat.studentId)) {
                            openStudentProfile(stat.studentId);
                          }
                        }}
                        className="w-full text-left px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-on-surface">{stat.name}</p>
                          <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                            1 Bible study · Last: {formatShortDateYear(stat.lastDate)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-label text-label-md text-secondary tabular-nums">
                            {stat.sessionCount} {stat.sessionCount === 1 ? 'time' : 'times'}
                          </span>
                          <ChevronRight className="w-5 h-5 text-on-surface-variant" />
                        </div>
                      </button>
                    </li>
                  ))}
                  {studyStats.unlinkedManualCount > 0 && (
                    <li className="px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm">
                      <div className="min-w-0">
                        <p className="font-title text-title-md text-on-surface">
                          Other Bible {studyStats.unlinkedManualCount === 1 ? 'study' : 'studies'}
                        </p>
                        <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                          Entered without selecting a student
                        </p>
                      </div>
                      <span className="font-label text-label-md text-on-surface-variant tabular-nums">
                        {studyStats.unlinkedManualCount}
                      </span>
                    </li>
                  )}
                </>
              )}
            </ul>
          </div>
        )}
      </section>

      {/* Install App Card */}
      <PWAInstallButton variant="card" />

      {/* Dedicated "Add Studies" Multi-Select Modal */}
      <Modal
        open={studyModalOpen}
        onClose={() => setStudyModalOpen(false)}
        title="Add Bible Studies"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-2">
            <label className="flex-1 flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Date</span>
              <input
                type="date"
                value={studyDate}
                onChange={(e) => setStudyDate(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={() => setStudyAddNewOpen((v) => !v)}
              className="mt-5 inline-flex items-center gap-1.5 min-h-[42px] px-3 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add New</span>
            </button>
          </div>

          {studyAddNewOpen && (
            <div className="bg-surface-container-low rounded-md p-2.5 flex flex-col gap-2">
              <StudentNameInput
                value={studyNewName}
                onChange={setStudyNewName}
                students={students}
                placeholder="New student name *"
                selectActionLabel="Select"
                inputClassName="w-full min-h-[40px] px-3 rounded-md bg-surface-container-lowest border font-body text-body-md"
                onSelectExisting={(existing) => {
                  incrementCount(setStudyPickerCounts, existing.id);
                  setStudyNewName('');
                  setStudyNewLocation('');
                  setStudyAddNewOpen(false);
                  showToast(`Selected ${existing.name}.`);
                }}
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={studyNewLocation}
                  onChange={(e) => setStudyNewLocation(e.target.value)}
                  placeholder="Location (optional)"
                  className="flex-1 min-h-[40px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                />
                <button
                  type="button"
                  onClick={handleStudyModalAddNew}
                  className="min-h-[40px] px-3 rounded-md bg-secondary text-on-secondary font-label text-label-md shrink-0"
                >
                  Save
                </button>
              </div>
            </div>
          )}

          {activeStudents.length > 4 && (
            <label className="relative flex items-center">
              <span className="sr-only">Search students</span>
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={studySearch}
                onChange={(e) => setStudySearch(e.target.value)}
                placeholder="Search students"
                className="w-full min-h-[40px] pl-9 pr-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              />
            </label>
          )}

          <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-0.5">
            {filteredStudyModalStudents.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant bg-surface-container-low rounded-md px-3 py-4 text-center">
                {activeStudents.length === 0
                  ? 'No Bible students yet. Tap "Add New" above to add one.'
                  : 'No students match your search.'}
              </p>
            ) : (
              filteredStudyModalStudents.map((student) => {
                const alreadyThisMonth = existingCountsForStudyMonth.get(student.id) ?? 0;
                const addingNow = studyPickerCounts[student.id] ?? 0;
                const totalAfter = alreadyThisMonth + addingNow;
                return (
                  <div
                    key={student.id}
                    className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2.5 transition-colors ${
                      addingNow > 0
                        ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                        : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => incrementCount(setStudyPickerCounts, student.id)}
                      className="flex-1 text-left min-w-0"
                    >
                      <p
                        className={`font-label text-label-md truncate ${
                          isAfter15th &&
                          addingNow === 0 &&
                          !visitedCurrentMonth.has(student.id) &&
                          studyDateMonthKey === currentMonthKey
                            ? 'text-error'
                            : ''
                        }`}
                      >
                        {student.name}
                      </p>
                      <p className="font-label text-label-sm opacity-80 tabular-nums">
                        {addingNow > 0
                          ? alreadyThisMonth > 0
                            ? `Already counted · ${alreadyThisMonth}× → ${totalAfter}× this month`
                            : `New on dashboard · ${addingNow} ${addingNow === 1 ? 'time' : 'times'}`
                          : alreadyThisMonth > 0
                            ? `Already recorded (${alreadyThisMonth}×) · Tap to add time`
                            : 'Tap to add to this month'}
                      </p>
                    </button>

                    {addingNow > 0 && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Remove one study for ${student.name}`}
                          onClick={() => decrementCount(setStudyPickerCounts, student.id)}
                          className="w-8 h-8 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-6 text-center font-label text-label-md tabular-nums">
                          +{addingNow}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add one more study for ${student.name}`}
                          onClick={() => incrementCount(setStudyPickerCounts, student.id)}
                          className="w-8 h-8 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-on-surface-variant">
              Notes (optional)
            </span>
            <input
              type="text"
              value={studyNotes}
              onChange={(e) => setStudyNotes(e.target.value)}
              placeholder="Optional note for this study log"
              className="w-full min-h-[40px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>

          {studyModalSummary.totalSessions > 0 && (
            <p className="font-label text-label-sm text-on-surface-variant bg-surface-container-low rounded-sm px-3 py-2 tabular-nums">
              {studyModalSummary.totalSessions}{' '}
              {studyModalSummary.totalSessions === 1 ? 'session' : 'sessions'} selected
              {studyModalSummary.newPeopleForMonth > 0
                ? ` · +${studyModalSummary.newPeopleForMonth} new Bible ${studyModalSummary.newPeopleForMonth === 1 ? 'study' : 'studies'} joins dashboard`
                : ''}
              {studyModalSummary.repeatPeople > 0
                ? ` · ${studyModalSummary.repeatPeople} already counted (increases times only)`
                : ''}
            </p>
          )}

          <button
            type="button"
            disabled={studyModalSummary.totalSessions === 0}
            onClick={handleSaveStudiesOnly}
            className="w-full min-h-[48px] px-gutter-lg py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity disabled:opacity-45"
          >
            Save Studies
          </button>
        </div>
      </Modal>

      {/* Manual Record Adjustment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? 'Adjust Ministry Record' : 'Add Ministry Record'}
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Date</span>
            <input
              type="date"
              value={formDate}
              onChange={(e) => setFormDate(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
            />
          </label>

          <div className="flex items-center justify-between bg-surface-container-low rounded-md p-gutter-sm">
            <span className="font-label text-label-lg text-on-surface">Hours</span>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                aria-label="Subtract 1 hour"
                onClick={() => setFormHours((h) => Math.max(0, h - 1))}
                className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <Minus className="w-5 h-5" />
              </button>
              <input
                type="number"
                min={0}
                value={formHours}
                onChange={(e) => setFormHours(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                aria-label="Hours"
                className="w-16 min-h-[40px] px-2 rounded-md bg-surface-container-lowest border border-outline-variant text-center font-title text-title-lg tabular-nums"
              />
              <button
                type="button"
                aria-label="Add 1 hour"
                onClick={() => setFormHours((h) => h + 1)}
                className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between bg-surface-container-low rounded-md p-gutter-sm">
            <span className="font-label text-label-lg text-on-surface">Minutes</span>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                aria-label="Subtract 5 minutes"
                onClick={() => setFormMinutes((m) => (m - 5 + 60) % 60)}
                className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <Minus className="w-5 h-5" />
              </button>
              <span className="w-10 text-center font-title text-title-lg tabular-nums">
                {formMinutes}
              </span>
              <button
                type="button"
                aria-label="Add 5 minutes"
                onClick={() => setFormMinutes((m) => (m + 5) % 60)}
                className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Initial calls</span>
              <input
                type="number"
                min={0}
                value={formIC}
                onChange={(e) => setFormIC(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[40px] px-2.5 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums text-center"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Return visits</span>
              <input
                type="number"
                min={0}
                value={formRV}
                onChange={(e) => setFormRV(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[40px] px-2.5 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums text-center"
              />
            </label>
          </div>

          {/* Bible Studies Picker inside Record Modal */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-on-surface">
                Bible studies ({selectedUniqueStudentCount}
                {selectedTotalSessions > selectedUniqueStudentCount
                  ? ` · ${selectedTotalSessions} times`
                  : ''}
                )
              </span>
              <button
                type="button"
                onClick={() => setAddingInlineStudent((v) => !v)}
                className="inline-flex items-center gap-1 font-label text-label-sm text-secondary hover:underline whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add new student</span>
              </button>
            </div>

            {addingInlineStudent && (
              <div className="bg-surface-container-low rounded-md p-2.5 flex flex-col gap-2">
                <StudentNameInput
                  value={newStudentName}
                  onChange={setNewStudentName}
                  students={students}
                  placeholder="Student name *"
                  selectActionLabel="Select"
                  inputClassName="w-full min-h-[40px] px-3 rounded-md bg-surface-container-lowest border font-body text-body-md"
                  onSelectExisting={(existing) => {
                    incrementCount(setFormStudentCounts, existing.id);
                    setNewStudentName('');
                    setNewStudentLocation('');
                    setAddingInlineStudent(false);
                    showToast(`Selected ${existing.name}.`);
                  }}
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newStudentLocation}
                    onChange={(e) => setNewStudentLocation(e.target.value)}
                    placeholder="Location (optional)"
                    className="flex-1 min-h-[40px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
                  />
                  <button
                    type="button"
                    onClick={handleInlineAddStudent}
                    className="min-h-[40px] px-3 rounded-md bg-secondary text-on-secondary font-label text-label-md shrink-0"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-0.5">
              {activeStudents.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant bg-surface-container-low rounded-md px-3 py-3 text-center">
                  No Bible students yet. Tap &ldquo;Add new student&rdquo; above to create one.
                </p>
              ) : (
                activeStudents.map((student) => {
                  const count = formStudentCounts[student.id] ?? 0;
                  return (
                    <div
                      key={student.id}
                      className={`flex items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors ${
                        count > 0
                          ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                          : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => incrementCount(setFormStudentCounts, student.id)}
                        className="flex-1 text-left min-w-0 py-0.5"
                      >
                        <p
                          className={`font-label text-label-md truncate ${
                            isAfter15th &&
                            count === 0 &&
                            !visitedCurrentMonth.has(student.id)
                              ? 'text-error'
                              : ''
                          }`}
                        >
                          {student.name}
                        </p>
                        <p className="font-label text-label-sm opacity-80 tabular-nums">
                          {count === 0
                            ? 'Tap to record study'
                            : `1 Bible study · ${count} ${count === 1 ? 'time' : 'times'} (tap to add)`}
                        </p>
                      </button>

                      {count > 0 && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            aria-label={`Remove one study for ${student.name}`}
                            onClick={() => decrementCount(setFormStudentCounts, student.id)}
                            className="w-8 h-8 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span className="w-6 text-center font-label text-label-md tabular-nums">
                            {count}
                          </span>
                          <button
                            type="button"
                            aria-label={`Add one more study for ${student.name}`}
                            onClick={() => incrementCount(setFormStudentCounts, student.id)}
                            className="w-8 h-8 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {formLegacyManualBS > 0 && selectedUniqueStudentCount === 0 && (
              <label className="flex items-center justify-between gap-2 bg-tertiary-container/60 rounded-md px-3 py-2">
                <span className="font-label text-label-sm text-on-tertiary-container">
                  Previously entered count (no student linked)
                </span>
                <input
                  type="number"
                  min={0}
                  value={formLegacyManualBS}
                  onChange={(e) => setFormLegacyManualBS(Math.max(0, Number(e.target.value) || 0))}
                  className="w-16 min-h-[34px] px-2 rounded-sm bg-surface-container-lowest border border-outline-variant text-center font-label text-label-md tabular-nums"
                />
              </label>
            )}
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Notes (optional)</span>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Optional summary"
              className="w-full px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>

          <div className="flex flex-col gap-gutter-xs pt-1">
            <button
              type="button"
              onClick={handleSave}
              className="w-full min-h-[48px] px-gutter-lg py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              {editingRecord ? 'Save Adjustment' : 'Save Record'}
            </button>
            {editingRecord && (
              <button
                type="button"
                onClick={handleDelete}
                className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-md text-error font-label text-label-md hover:bg-error-container/50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Record</span>
              </button>
            )}
          </div>
        </div>
      </Modal>

      {/* Adjust Total Hours Modal */}
      <Modal
        open={totalHoursModalOpen}
        onClose={() => setTotalHoursModalOpen(false)}
        title={`Adjust Total Hours · ${periodMode === 'monthly' ? formatMonthShortYear(monthKey) : serviceYear.label}`}
        maxWidthClass="max-w-sm"
      >
        {(() => {
          const requestedTotal = adjustTotalHours * 60 + adjustTotalMinutes;
          const clampedTotal = Math.max(minAdjustableTotalMinutes, requestedTotal);
          const delta = clampedTotal - currentDisplayedTotalMinutes;
          const belowMin = requestedTotal < minAdjustableTotalMinutes;
          return (
            <div className="flex flex-col gap-gutter-md">
              <div className="bg-surface-container-low rounded-md px-3 py-2.5 flex items-center justify-between">
                <span className="font-label text-label-md text-on-surface-variant">
                  Current total
                </span>
                <span className="font-title text-title-lg text-on-surface tabular-nums">
                  {formatDurationColon(currentDisplayedTotalMinutes)}
                </span>
              </div>

              <div className="flex items-center justify-between bg-surface-container-low rounded-md p-gutter-sm">
                <span className="font-label text-label-lg text-on-surface">Total Hours</span>
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    aria-label="Subtract 1 hour from total"
                    onClick={() => setAdjustTotalHours((h) => Math.max(0, h - 1))}
                    className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={adjustTotalHours}
                    onChange={(e) =>
                      setAdjustTotalHours(Math.max(0, Math.floor(Number(e.target.value) || 0)))
                    }
                    aria-label="Total hours"
                    className="w-16 min-h-[40px] px-2 rounded-md bg-surface-container-lowest border border-outline-variant text-center font-title text-title-lg tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Add 1 hour to total"
                    onClick={() => setAdjustTotalHours((h) => h + 1)}
                    className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between bg-surface-container-low rounded-md p-gutter-sm">
                <span className="font-label text-label-lg text-on-surface">Minutes</span>
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    aria-label="Subtract 5 minutes from total"
                    onClick={() => setAdjustTotalMinutes((m) => (m - 5 + 60) % 60)}
                    className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <span className="w-10 text-center font-title text-title-lg tabular-nums">
                    {adjustTotalMinutes}
                  </span>
                  <button
                    type="button"
                    aria-label="Add 5 minutes to total"
                    onClick={() => setAdjustTotalMinutes((m) => (m + 5) % 60)}
                    className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {periodMode === 'monthly' && minuteAccounting.carriedInMinutes > 0 && (
                <p className="font-label text-label-sm text-on-surface-variant">
                  Includes {minuteAccounting.carriedInMinutes}m carried in from {prevMonthShort}.
                  Minimum for {formatMonthShortYear(monthKey)} is{' '}
                  {formatDurationHM(minuteAccounting.carriedInMinutes)}.
                </p>
              )}

              {belowMin && (
                <p className="font-label text-label-sm text-error">
                  Will be set to {formatDurationColon(minAdjustableTotalMinutes)} (cannot subtract
                  carried-in minutes from {prevMonthShort}).
                </p>
              )}

              <p className="font-label text-label-sm text-on-surface-variant bg-surface-container-low rounded-sm px-3 py-2 tabular-nums">
                {delta === 0
                  ? 'No change to total hours.'
                  : delta > 0
                    ? `Adjustment: +${formatDurationHM(delta)} (new total ${formatDurationColon(clampedTotal)})`
                    : `Adjustment: -${formatDurationHM(Math.abs(delta))} (new total ${formatDurationColon(clampedTotal)})`}
              </p>

              <button
                type="button"
                onClick={handleSaveTotalHours}
                className="w-full min-h-[48px] px-gutter-lg py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
              >
                Save Total Hours
              </button>
            </div>
          );
        })()}
      </Modal>
    </>
  );
};
