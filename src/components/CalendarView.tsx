import React, { useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CalendarPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ActivityType, ReminderInterval, ScheduledActivity } from '../types';
import {
  displayToTimeInput,
  formatDurationHM,
  formatFullDateWithWeekday,
  formatMonthShortYear,
  formatRelativeDayLabel,
  formatReminderLabel,
  getMonthGrid,
  getTodayISO,
  parseMonthKey,
  shiftMonthKey,
  timeInputToDisplay,
  toISODate,
} from '../utils/dateUtils';
import { downloadActivityAsICS } from '../utils/calendarExport';
import { Modal } from './Modal';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dotClassForType(type: ActivityType): string {
  if (type === 'ministry') return 'bg-primary';
  if (type === 'study') return 'bg-secondary';
  return 'bg-tertiary';
}

export const CalendarView: React.FC = () => {
  const {
    records,
    activities,
    students,
    selectedCalendarDate,
    setSelectedCalendarDate,
    addActivity,
    updateActivity,
    toggleActivityCompleted,
    deleteActivity,
    clearCompletedActivities,
    preferences,
    openStudentProfile,
    notificationPermission,
    openNotificationPrompt,
    requestPhoneNotifications,
    showToast,
  } = useApp();

  const todayIso = getTodayISO();
  const [monthKey, setMonthKey] = useState<string>(selectedCalendarDate.slice(0, 7));
  const { year, monthIndex } = parseMonthKey(monthKey);
  const grid = useMemo(() => getMonthGrid(year, monthIndex), [year, monthIndex]);

  // Schedule / Edit Activity Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ScheduledActivity | null>(null);
  const [formType, setFormType] = useState<ActivityType>('ministry');
  const [formTitle, setFormTitle] = useState('Field Ministry');
  const [formDate, setFormDate] = useState(selectedCalendarDate);
  const [formTime, setFormTime] = useState('09:00');
  const [formEndTime, setFormEndTime] = useState('');
  const [formStudentId, setFormStudentId] = useState('');
  const [formLocation, setFormLocation] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [formReminder, setFormReminder] = useState<ReminderInterval>(
    preferences.notifications.defaultReminderMinutes
  );
  const [formRecurring, setFormRecurring] = useState<'none' | 'weekly'>('none');

  const activeStudents = useMemo(() => students.filter((s) => !s.archived), [students]);

  const selectedRecords = useMemo(
    () => records.filter((r) => r.date === selectedCalendarDate),
    [records, selectedCalendarDate]
  );

  const selectedMetrics = useMemo(() => {
    return selectedRecords.reduce(
      (acc, r) => ({
        minutes: acc.minutes + r.durationMinutes,
        initialCalls: acc.initialCalls + r.initialCalls,
        returnVisits: acc.returnVisits + r.returnVisits,
        bibleStudies: acc.bibleStudies + r.bibleStudies,
      }),
      { minutes: 0, initialCalls: 0, returnVisits: 0, bibleStudies: 0 }
    );
  }, [selectedRecords]);

  const selectedUpcoming = useMemo(
    () =>
      activities
        .filter((a) => a.date === selectedCalendarDate && !a.completed)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [activities, selectedCalendarDate]
  );

  const selectedCompleted = useMemo(
    () =>
      activities
        .filter((a) => a.date === selectedCalendarDate && Boolean(a.completed))
        .sort((a, b) => a.time.localeCompare(b.time)),
    [activities, selectedCalendarDate]
  );

  const allCompletedActivities = useMemo(
    () =>
      activities
        .filter((a) => Boolean(a.completed))
        .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time)),
    [activities]
  );

  const relatedStudents = useMemo(() => {
    const ids = new Set<string>();
    for (const r of selectedRecords) {
      r.studentIds?.forEach((id) => ids.add(id));
    }
    for (const a of [...selectedUpcoming, ...selectedCompleted]) {
      if (a.studentId) ids.add(a.studentId);
    }
    return students.filter((s) => ids.has(s.id));
  }, [selectedRecords, selectedUpcoming, selectedCompleted, students]);

  const getIndicatorsForDate = (dateIso: string) => {
    const hasRecord = records.some((r) => r.date === dateIso);
    const hasCompleted = activities.some((a) => a.date === dateIso && a.completed);
    const dayActs = activities.filter((a) => a.date === dateIso && !a.completed);
    const dots: { key: string; className: string }[] = [];
    if (hasRecord || hasCompleted) dots.push({ key: 'done', className: 'bg-positive' });
    if (dayActs.some((a) => a.type === 'ministry')) dots.push({ key: 'min', className: 'bg-primary' });
    if (dayActs.some((a) => a.type === 'study')) dots.push({ key: 'stu', className: 'bg-secondary' });
    if (dayActs.some((a) => a.type === 'visit')) dots.push({ key: 'vis', className: 'bg-tertiary' });
    return dots;
  };

  const openNewActivity = () => {
    setEditingActivity(null);
    setFormType('ministry');
    setFormTitle('Field Ministry');
    setFormDate(selectedCalendarDate);
    setFormTime('09:00');
    setFormEndTime('');
    setFormStudentId(activeStudents[0]?.id ?? '');
    setFormLocation('');
    setFormNotes('');
    setFormReminder(preferences.notifications.defaultReminderMinutes);
    setFormRecurring('none');
    setModalOpen(true);
  };

  const openEditActivity = (act: ScheduledActivity) => {
    setEditingActivity(act);
    setFormType(act.type);
    setFormTitle(act.title);
    setFormDate(act.date);
    setFormTime(displayToTimeInput(act.time));
    setFormEndTime(act.endTime ? displayToTimeInput(act.endTime) : '');
    setFormStudentId(act.studentId ?? '');
    setFormLocation(act.location ?? '');
    setFormNotes(act.notes ?? '');
    setFormReminder(act.reminderMinutes ?? preferences.notifications.defaultReminderMinutes);
    setFormRecurring(act.recurring ?? 'none');
    setModalOpen(true);
  };

  const handleSaveActivity = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedTitle =
      formTitle.trim() ||
      (formType === 'study'
        ? `Bible Study${formStudentId ? ` with ${students.find((s) => s.id === formStudentId)?.name ?? ''}` : ''}`
        : formType === 'visit'
          ? 'Return Visit'
          : 'Field Ministry');

    const payload = {
      date: formDate,
      time: timeInputToDisplay(formTime || '09:00'),
      endTime: formEndTime ? timeInputToDisplay(formEndTime) : undefined,
      title: resolvedTitle,
      type: formType,
      studentId: formType === 'study' ? formStudentId || undefined : undefined,
      location: formLocation.trim() || undefined,
      notes: formNotes.trim() || undefined,
      reminderMinutes: formReminder,
      recurring: formRecurring,
    };

    if (editingActivity) {
      updateActivity(editingActivity.id, payload);
      showToast('Scheduled activity updated.');
    } else {
      addActivity({ ...payload, completed: false });
      showToast(`Scheduled with reminder (${formatReminderLabel(formReminder).toLowerCase()}).`);
    }
    setSelectedCalendarDate(formDate);
    setMonthKey(formDate.slice(0, 7));
    setModalOpen(false);
  };

  const handleDeleteActivity = () => {
    if (!editingActivity) return;
    deleteActivity(editingActivity.id);
    setModalOpen(false);
    showToast('Scheduled activity removed.');
  };

  const handleCompleteToggle = (act: ScheduledActivity) => {
    toggleActivityCompleted(act.id);
    showToast(act.completed ? 'Moved back to scheduled activities.' : 'Moved to completed schedules.');
  };

  const handleQuickDelete = (id: string) => {
    deleteActivity(id);
    showToast('Completed schedule deleted.');
  };

  const handleExportToPhoneCalendar = (act: ScheduledActivity) => {
    const ok = downloadActivityAsICS(act, preferences.notifications.defaultReminderMinutes);
    if (ok) {
      showToast('Calendar file saved. Open it to add the alarm to your phone calendar.');
    } else {
      showToast('Could not export this activity time to your phone calendar.');
    }
  };

  return (
    <>
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Calendar</h1>
          <p className="font-body text-body-md text-on-surface-variant text-balance">
            Ministry days, reminders, and completed schedules
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <div className="flex items-center gap-1 bg-surface-container-lowest border border-outline-variant rounded-md p-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setMonthKey((k) => shiftMonthKey(k, -1))}
              className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:bg-surface-container-low transition-colors"
            >
              <ChevronLeft className="w-[18px] h-[18px]" />
            </button>
            <span className="px-2 font-label text-label-md text-on-surface tabular-nums whitespace-nowrap">
              {formatMonthShortYear(monthKey)}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setMonthKey((k) => shiftMonthKey(k, 1))}
              className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-on-surface-variant hover:bg-surface-container-low transition-colors"
            >
              <ChevronRight className="w-[18px] h-[18px]" />
            </button>
          </div>
          <button
            type="button"
            onClick={openNewActivity}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 rounded-md bg-primary text-on-primary font-label text-label-md shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Schedule</span>
          </button>
        </div>
      </header>

      {/* Phone Notifications Prompt Banner */}
      {notificationPermission === 'default' && (
        <div className="bg-primary-container/60 border border-primary/25 rounded-lg px-gutter-md py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <BellRing className="w-4 h-4 text-primary shrink-0" />
            <p className="font-body text-body-sm text-on-surface">
              Allow phone notifications so reminders reach you outside the app.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void requestPhoneNotifications()}
            className="px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-label-sm hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
          >
            Allow
          </button>
        </div>
      )}
      {notificationPermission === 'denied' && (
        <div className="bg-surface-container-low border border-outline-variant rounded-lg px-gutter-md py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <BellOff className="w-4 h-4 text-error shrink-0" />
            <p className="font-label text-label-sm text-on-surface-variant">
              Phone notifications are blocked in browser settings.
            </p>
          </div>
          <button
            type="button"
            onClick={openNotificationPrompt}
            className="font-label text-label-sm text-secondary hover:underline whitespace-nowrap shrink-0"
          >
            How to enable
          </button>
        </div>
      )}

      {/* Monthly Calendar Card */}
      <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-md">
        <div className="grid grid-cols-7 text-center">
          {WEEKDAYS.map((day) => (
            <span key={day} className="font-label text-label-sm text-on-surface-variant py-1">
              {day}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-y-2 text-center">
          {grid.map((dayNum, idx) => {
            if (dayNum === null) {
              return <span key={`empty-${idx}`} />;
            }
            const iso = toISODate(year, monthIndex, dayNum);
            const selected = iso === selectedCalendarDate;
            const dots = getIndicatorsForDate(iso);
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedCalendarDate(iso)}
                className={`flex flex-col items-center justify-center h-11 rounded-md transition-colors ${
                  selected
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <span className="font-label text-label-md tabular-nums">{dayNum}</span>
                {dots.length > 0 && (
                  <div className="flex items-center gap-0.5 mt-0.5">
                    {dots.slice(0, 3).map((d) => (
                      <span key={d.key} className={`w-1.5 h-1.5 rounded-full ${d.className}`} />
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Indicator Legend */}
        <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center gap-x-gutter-md gap-y-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-positive" />
            <span className="font-label text-label-sm text-on-surface-variant">Completed</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span className="font-label text-label-sm text-on-surface-variant">Ministry</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-secondary" />
            <span className="font-label text-label-sm text-on-surface-variant">Bible study</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-tertiary" />
            <span className="font-label text-label-sm text-on-surface-variant">Other visit</span>
          </div>
        </div>
      </article>

      {/* Selected Date Details Card */}
      <section aria-labelledby="selected-date-heading">
        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-sm">
          <header className="flex items-center justify-between gap-2">
            <h2 id="selected-date-heading" className="font-title text-title-lg text-on-surface">
              {formatFullDateWithWeekday(selectedCalendarDate)}
            </h2>
            {selectedCalendarDate === todayIso && (
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm shrink-0">
                Today
              </span>
            )}
          </header>

          <p className="font-body text-body-md text-on-surface-variant tabular-nums">
            {selectedMetrics.minutes > 0 ? formatDurationHM(selectedMetrics.minutes) : '0 hrs'} logged ·{' '}
            {selectedMetrics.initialCalls} {selectedMetrics.initialCalls === 1 ? 'Initial call' : 'Initial calls'} ·{' '}
            {selectedMetrics.returnVisits} {selectedMetrics.returnVisits === 1 ? 'Return visit' : 'Return visits'} ·{' '}
            {selectedMetrics.bibleStudies} {selectedMetrics.bibleStudies === 1 ? 'Bible study' : 'Bible studies'}
          </p>

          {/* Upcoming / Active Scheduled Activities for Selected Date */}
          <div className="pt-gutter-xs flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-surface">
                Scheduled Activities ({selectedUpcoming.length})
              </span>
              <button
                type="button"
                onClick={openNewActivity}
                className="font-label text-label-sm text-secondary hover:underline"
              >
                + Add activity
              </button>
            </div>

            {selectedUpcoming.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant py-1">
                No pending scheduled activities for this day.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-outline-variant/60">
                {selectedUpcoming.map((act) => (
                  <li key={act.id} className="flex items-center justify-between gap-2 py-2">
                    <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleCompleteToggle(act)}
                        aria-label={`Mark ${act.title} complete`}
                        title="Mark as completed"
                        className="w-5 h-5 rounded-sm border border-outline bg-surface-container-lowest hover:bg-positive-container hover:border-positive flex items-center justify-center shrink-0 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => openEditActivity(act)}
                        className="text-left min-w-0 flex-1 hover:opacity-80 transition-opacity"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${dotClassForType(act.type)}`} />
                          <span className="font-body text-body-md text-on-surface tabular-nums truncate">
                            {act.time}
                            {act.endTime ? `–${act.endTime}` : ''} – {act.title}
                          </span>
                        </div>
                        <p className="font-label text-label-sm text-on-surface-variant pl-3.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="inline-flex items-center gap-1 text-secondary">
                            <Bell className="w-3 h-3" />
                            {formatReminderLabel(act.reminderMinutes ?? preferences.notifications.defaultReminderMinutes)}
                          </span>
                          {act.location && <span>· {act.location}</span>}
                          {act.recurring === 'weekly' && <span>· Weekly</span>}
                        </p>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleExportToPhoneCalendar(act)}
                      aria-label={`Save ${act.title} to phone calendar`}
                      title="Save alarm to phone calendar (.ics)"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-md text-secondary hover:bg-secondary-container/60 transition-colors shrink-0"
                    >
                      <CalendarPlus className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {relatedStudents.length > 0 && (
            <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center gap-2">
              <span className="font-label text-label-sm text-on-surface-variant">
                Bible students:
              </span>
              {relatedStudents.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => openStudentProfile(stu.id)}
                  className="font-label text-label-sm text-secondary hover:underline"
                >
                  {stu.name}
                </button>
              ))}
            </div>
          )}
        </article>
      </section>

      {/* Completed Schedules Section (All Completed Items — Easy to Restore or Delete) */}
      <section aria-labelledby="completed-schedules-heading" className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 id="completed-schedules-heading" className="font-title text-title-lg text-on-surface">
            Completed Schedules ({allCompletedActivities.length})
          </h2>
          {allCompletedActivities.length > 1 && (
            <button
              type="button"
              onClick={() => {
                clearCompletedActivities();
                showToast('All completed schedules deleted.');
              }}
              className="font-label text-label-sm text-error hover:underline whitespace-nowrap"
            >
              Delete All
            </button>
          )}
        </div>

        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          {allCompletedActivities.length === 0 ? (
            <li className="px-gutter-md py-6 text-center font-body text-body-md text-on-surface-variant">
              When you mark a scheduled activity as complete, it moves here.
            </li>
          ) : (
            allCompletedActivities.map((act) => (
              <li
                key={act.id}
                className="px-gutter-md py-3 flex items-center justify-between gap-gutter-sm"
              >
                <div className="flex items-center gap-gutter-sm min-w-0 flex-1">
                  <span className="w-5 h-5 rounded-sm bg-positive text-on-positive flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                  <div className="min-w-0">
                    <p className="font-body text-body-md text-on-surface-variant line-through truncate">
                      {act.title}
                    </p>
                    <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                      {formatRelativeDayLabel(act.date)} · {act.time}
                      {act.location ? ` · ${act.location}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCompleteToggle(act)}
                    aria-label={`Restore ${act.title}`}
                    title="Move back to scheduled"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-md text-on-surface-variant hover:bg-surface-container-low transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDelete(act.id)}
                    aria-label={`Delete ${act.title}`}
                    title="Delete completed schedule"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-md text-error hover:bg-error-container/60 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))
          )}
        </ul>
      </section>

      {/* Add / Edit Scheduled Activity Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingActivity ? 'Edit Scheduled Activity' : 'Schedule Activity'}
      >
        <form onSubmit={handleSaveActivity} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-3 gap-1 p-1 bg-surface-container-low rounded-md border border-outline-variant">
            {(
              [
                { id: 'ministry', label: 'Ministry' },
                { id: 'study', label: 'Bible Study' },
                { id: 'visit', label: 'Visit' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setFormType(opt.id);
                  if (!editingActivity) {
                    if (opt.id === 'ministry') setFormTitle('Field Ministry');
                    else if (opt.id === 'visit') setFormTitle('Return Visit');
                    else {
                      const stu = activeStudents.find((s) => s.id === formStudentId);
                      setFormTitle(stu ? `Bible Study with ${stu.name}` : 'Bible Study');
                    }
                  }
                }}
                className={`py-2 rounded-sm font-label text-label-sm transition-colors ${
                  formType === opt.id
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {formType === 'study' && activeStudents.length > 0 && (
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Bible student</span>
              <select
                value={formStudentId}
                onChange={(e) => {
                  const id = e.target.value;
                  setFormStudentId(id);
                  const stu = activeStudents.find((s) => s.id === id);
                  if (stu && !editingActivity) {
                    setFormTitle(`Bible Study with ${stu.name}`);
                    if (stu.location) setFormLocation(stu.location);
                  }
                }}
                className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              >
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Title</span>
            <input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="e.g. Field Ministry"
              className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Date</span>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Start time</span>
              <input
                type="time"
                required
                value={formTime}
                onChange={(e) => setFormTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">End time (optional)</span>
              <input
                type="time"
                value={formEndTime}
                onChange={(e) => setFormEndTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Reminder</span>
              <select
                value={formReminder}
                onChange={(e) => setFormReminder(Number(e.target.value) as ReminderInterval)}
                className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              >
                <option value={0}>At scheduled time</option>
                <option value={15}>15 minutes before</option>
                <option value={30}>30 minutes before</option>
                <option value={60}>1 hour before</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Location (optional)</span>
              <input
                type="text"
                value={formLocation}
                onChange={(e) => setFormLocation(e.target.value)}
                placeholder="Street or meeting place"
                className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface">Repeat</span>
              <select
                value={formRecurring}
                onChange={(e) => setFormRecurring(e.target.value as 'none' | 'weekly')}
                className="w-full min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              >
                <option value="none">Does not repeat</option>
                <option value="weekly">Weekly</option>
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Notes (optional)</span>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Optional preparation notes"
              className="w-full px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>

          <div className="flex items-center justify-between gap-2 rounded-md bg-surface-container-low border border-outline-variant px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              {notificationPermission === 'granted' ? (
                <BellRing className="w-4 h-4 text-positive shrink-0" />
              ) : notificationPermission === 'denied' ? (
                <BellOff className="w-4 h-4 text-error shrink-0" />
              ) : (
                <Bell className="w-4 h-4 text-primary shrink-0" />
              )}
              <span className="font-label text-label-sm text-on-surface-variant truncate">
                {notificationPermission === 'granted'
                  ? 'Phone notifications enabled'
                  : notificationPermission === 'denied'
                    ? 'Phone notifications blocked in settings'
                    : notificationPermission === 'unsupported'
                      ? 'Phone notifications unavailable here'
                      : 'Phone notifications not enabled yet'}
              </span>
            </div>
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={() => void requestPhoneNotifications()}
                className="font-label text-label-sm text-primary hover:underline whitespace-nowrap shrink-0"
              >
                Allow
              </button>
            )}
            {notificationPermission === 'denied' && (
              <button
                type="button"
                onClick={openNotificationPrompt}
                className="font-label text-label-sm text-secondary hover:underline whitespace-nowrap shrink-0"
              >
                Fix
              </button>
            )}
          </div>

          <div className="flex flex-col gap-gutter-xs pt-1">
            <button
              type="submit"
              className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              {editingActivity ? 'Save Changes' : 'Add to Schedule'}
            </button>
            {editingActivity && (
              <>
                <button
                  type="button"
                  onClick={() => handleExportToPhoneCalendar(editingActivity)}
                  className="w-full inline-flex items-center justify-center gap-1.5 min-h-[42px] rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
                >
                  <CalendarPlus className="w-4 h-4 text-secondary" />
                  <span>Save to Phone Calendar (.ics)</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteActivity}
                  className="w-full inline-flex items-center justify-center gap-1.5 min-h-[40px] rounded-md text-error font-label text-label-md hover:bg-error-container/50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete Activity</span>
                </button>
              </>
            )}
          </div>
        </form>
      </Modal>
    </>
  );
};
