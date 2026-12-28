import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Send,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MinistryRecord } from '../types';
import {
  calculateMonthlyProgressWithCarry,
  formatDurationColon,
  formatDurationHM,
  formatHoursDecimal,
  formatMonthShortYear,
  formatRecordDate,
  formatShortDateYear,
  formatTimestampLabel,
  getCategoryGoals,
  getCategoryLabel,
  getCurrentMonthKey,
  getMonthKeysInRange,
  getServiceYearInfo,
  getTodayISO,
  shiftMonthKey,
} from '../utils/dateUtils';
import { Modal } from './Modal';

export const MinistryDetails: React.FC = () => {
  const {
    records,
    students,
    addRecord,
    updateRecord,
    deleteRecord,
    openStudentProfile,
    openSendReport,
    submittedReports,
    preferences,
    showToast,
  } = useApp();

  const currentMonthKey = getCurrentMonthKey();
  const todayIso = getTodayISO();

  const [periodMode, setPeriodMode] = useState<'monthly' | 'yearly'>(
    preferences.goalPeriod === 'yearly' || preferences.reportingScheme === 'Service Year View'
      ? 'yearly'
      : 'monthly'
  );
  const [monthKey, setMonthKey] = useState<string>(currentMonthKey);
  const [yearAnchorMonth, setYearAnchorMonth] = useState<string>(currentMonthKey);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<MinistryRecord | null>(null);
  const [formDate, setFormDate] = useState(todayIso);
  const [formHours, setFormHours] = useState(2);
  const [formMinutes, setFormMinutes] = useState(0);
  const [formIC, setFormIC] = useState(0);
  const [formRV, setFormRV] = useState(0);
  const [formBS, setFormBS] = useState(0);
  const [formNotes, setFormNotes] = useState('');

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

  const totals = useMemo(() => {
    return filteredRecords.reduce(
      (acc, r) => ({
        minutes: acc.minutes + r.durationMinutes,
        initialCalls: acc.initialCalls + r.initialCalls,
        returnVisits: acc.returnVisits + r.returnVisits,
        bibleStudies: acc.bibleStudies + r.bibleStudies,
      }),
      { minutes: 0, initialCalls: 0, returnVisits: 0, bibleStudies: 0 }
    );
  }, [filteredRecords]);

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
  const reportForSelectedMonth = submittedReports[monthKey];

  const openAdjustModal = (record?: MinistryRecord) => {
    if (record) {
      setEditingRecord(record);
      setFormDate(record.date);
      setFormHours(Math.floor(record.durationMinutes / 60));
      setFormMinutes(record.durationMinutes % 60);
      setFormIC(record.initialCalls);
      setFormRV(record.returnVisits);
      setFormBS(record.bibleStudies);
      setFormNotes(record.notes ?? '');
    } else {
      setEditingRecord(null);
      setFormDate(periodMode === 'monthly' && monthKey !== currentMonthKey ? `${monthKey}-01` : todayIso);
      setFormHours(2);
      setFormMinutes(0);
      setFormIC(0);
      setFormRV(0);
      setFormBS(0);
      setFormNotes('');
    }
    setModalOpen(true);
  };

  const handleSave = () => {
    const durationMinutes = formHours * 60 + formMinutes;
    if (editingRecord) {
      updateRecord(editingRecord.id, {
        date: formDate,
        durationMinutes: Math.max(0, durationMinutes),
        initialCalls: formIC,
        returnVisits: formRV,
        bibleStudies: formBS,
        notes: formNotes.trim() || undefined,
      });
      showToast('Ministry record updated.');
    } else {
      addRecord({
        date: formDate,
        durationMinutes: Math.max(15, durationMinutes),
        initialCalls: formIC,
        returnVisits: formRV,
        bibleStudies: formBS,
        notes: formNotes.trim() || undefined,
      });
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
          <div>
            <span className="font-label text-label-md text-on-surface-variant block">
              Ministry Hours
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {formatDurationColon(totals.minutes)}
            </span>
          </div>
          <div>
            <span className="font-label text-label-md text-on-surface-variant block">
              Bible Studies
            </span>
            <span className="font-headline text-headline-lg text-secondary tabular-nums">
              {totals.bibleStudies}
            </span>
          </div>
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
            {Math.max(0, Math.round((categoryGoals.yearlyGoal - totals.minutes / 60) * 10) / 10)} hrs remaining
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
              onClick={() => openSendReport(periodMode === 'monthly' ? monthKey : currentMonthKey)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>Send Report</span>
            </button>
            {filteredRecords.length > 0 && (
              <button
                type="button"
                onClick={() => openAdjustModal(filteredRecords[0])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Adjust</span>
              </button>
            )}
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

      {/* Record History */}
      <section aria-labelledby="history-heading" className="flex flex-col gap-gutter-sm">
        <h2 id="history-heading" className="font-title text-title-lg text-on-surface">
          Record History
        </h2>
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
                      {rec.initialCalls} {rec.initialCalls === 1 ? 'Initial call' : 'Initial calls'} ·{' '}
                      {rec.returnVisits} {rec.returnVisits === 1 ? 'Return visit' : 'Return visits'} ·{' '}
                      {rec.bibleStudies} {rec.bibleStudies === 1 ? 'Bible study' : 'Bible studies'}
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
      </section>

      {/* Bible Student Statistics */}
      <section aria-labelledby="student-stats-heading" className="flex flex-col gap-gutter-sm">
        <h2 id="student-stats-heading" className="font-title text-title-lg text-on-surface">
          Bible Student Statistics
        </h2>
        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          {activeStudents.length === 0 ? (
            <li className="px-gutter-md py-6 text-center font-body text-body-md text-on-surface-variant">
              No active Bible students recorded yet.
            </li>
          ) : (
            activeStudents.map((student) => (
              <li key={student.id}>
                <button
                  type="button"
                  onClick={() => openStudentProfile(student.id)}
                  className="w-full text-left px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-title text-title-md text-on-surface">{student.name}</p>
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                      {student.studiesRecorded}{' '}
                      {student.studiesRecorded === 1 ? 'study' : 'studies'} conducted
                      {student.lastStudyLabel ? ` · Last: ${student.lastStudyLabel}` : ''}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
                </button>
              </li>
            ))
          )}
        </ul>
      </section>

      {/* Manual Record Adjustment Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? 'Adjust Ministry Hours' : 'Add Ministry Record'}
        maxWidthClass="max-w-sm"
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
              <span className="w-10 text-center font-title text-title-lg tabular-nums">
                {formHours}
              </span>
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
                aria-label="Subtract 15 minutes"
                onClick={() => setFormMinutes((m) => (m - 15 + 60) % 60)}
                className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <Minus className="w-5 h-5" />
              </button>
              <span className="w-10 text-center font-title text-title-lg tabular-nums">
                {formMinutes}
              </span>
              <button
                type="button"
                aria-label="Add 15 minutes"
                onClick={() => setFormMinutes((m) => (m + 15) % 60)}
                className="w-10 h-10 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-gutter-sm">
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
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-sm text-on-surface-variant">Bible studies</span>
              <input
                type="number"
                min={0}
                value={formBS}
                onChange={(e) => setFormBS(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[40px] px-2.5 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums text-center"
              />
            </label>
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
    </>
  );
};
