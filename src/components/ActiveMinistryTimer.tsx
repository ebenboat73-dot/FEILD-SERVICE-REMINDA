import React, { useEffect, useState } from 'react';
import {
  AlarmClock,
  ArrowLeft,
  Check,
  Clock,
  Minus,
  Pause,
  Play,
  Plus,
  Square,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  expandStudentCounts,
  formatPlannedDuration,
  formatTimerHMS,
  getTodayISO,
} from '../utils/dateUtils';
import {
  showLocalNotification,
  startAlarmSound,
  stopAlarmSound,
} from '../utils/alarm';
import { findExactStudentMatch } from '../utils/studentUtils';
import { Modal } from './Modal';
import { StudentNameInput } from './StudentNameInput';

const RING_CIRCUMFERENCE = 2 * Math.PI * 96; // ~603.19

export const ActiveMinistryTimer: React.FC = () => {
  const {
    timer,
    getElapsedSeconds,
    pauseTimer,
    resumeTimer,
    dismissTimerAlert,
    stopTimer,
    setView,
    students,
    addStudent,
    addRecord,
    recordStudiesForStudents,
    showToast,
  } = useApp();

  const [elapsedSeconds, setElapsedSeconds] = useState(() => getElapsedSeconds());
  const [alertOpen, setAlertOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState(false);

  // Stop & record form state
  const [recordHours, setRecordHours] = useState(0);
  const [recordMinutes, setRecordMinutes] = useState(0);
  const [initialCalls, setInitialCalls] = useState(0);
  const [returnVisits, setReturnVisits] = useState(0);
  const [studentCounts, setStudentCounts] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [newStudentName, setNewStudentName] = useState('');
  const [addingInlineStudent, setAddingInlineStudent] = useState(false);

  const selectedUniqueCount = Object.values(studentCounts).filter((c) => c > 0).length;
  const selectedTotalSessions = Object.values(studentCounts).reduce((sum, c) => sum + c, 0);

  const activeStudents = students.filter((s) => !s.archived);
  const plannedSeconds = timer.plannedDurationMinutes * 60;

  useEffect(() => {
    const tick = () => {
      const current = getElapsedSeconds();
      setElapsedSeconds(current);
      if (
        timer.isActive &&
        !timer.isPaused &&
        current >= plannedSeconds &&
        timer.alertDismissedForMinutes !== timer.plannedDurationMinutes &&
        !alertOpen &&
        !saveOpen
      ) {
        setAlertOpen(true);
        startAlarmSound();
        showLocalNotification(
          'Your planned ministry time is up!',
          'Would you like to continue in the ministry or close and save your record?'
        );
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [
    getElapsedSeconds,
    timer.isActive,
    timer.isPaused,
    timer.alertDismissedForMinutes,
    timer.plannedDurationMinutes,
    plannedSeconds,
    alertOpen,
    saveOpen,
  ]);

  useEffect(() => {
    return () => {
      stopAlarmSound();
    };
  }, []);

  const percent = plannedSeconds > 0 ? Math.min(100, Math.round((elapsedSeconds / plannedSeconds) * 100)) : 0;
  const ringRatio = plannedSeconds > 0 ? Math.min(1, elapsedSeconds / plannedSeconds) : 0;
  const dashOffset = RING_CIRCUMFERENCE * (1 - ringRatio);

  const openSaveDialog = () => {
    stopAlarmSound();
    setAlertOpen(false);
    const totalMins = Math.max(1, Math.round(elapsedSeconds / 60));
    setRecordHours(Math.floor(totalMins / 60));
    setRecordMinutes(totalMins % 60);
    setInitialCalls(0);
    setReturnVisits(0);
    setStudentCounts({});
    setNotes('');
    setSaveOpen(true);
  };

  const handleContinue = () => {
    stopAlarmSound();
    dismissTimerAlert();
    setAlertOpen(false);
    showToast('Timer continues running.');
  };

  const handleSimulateAlert = () => {
    setAlertOpen(true);
    startAlarmSound();
    showLocalNotification(
      'Your planned ministry time is up!',
      'Would you like to continue in the ministry or close and save your record?'
    );
  };

  const incrementStudent = (id: string) => {
    setStudentCounts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  };

  const decrementStudent = (id: string) => {
    setStudentCounts((prev) => {
      const nextCount = (prev[id] ?? 0) - 1;
      const next = { ...prev };
      if (nextCount <= 0) delete next[id];
      else next[id] = nextCount;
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
      location: '',
      notes: '',
    });
    setStudentCounts((prev) => ({ ...prev, [created.id]: 1 }));
    setNewStudentName('');
    setAddingInlineStudent(false);
    showToast(`Added ${created.name} to Bible students.`);
  };

  const handleConfirmSave = () => {
    const today = getTodayISO();
    const durationMinutes = recordHours * 60 + recordMinutes;
    const expandedIds = expandStudentCounts(studentCounts);
    const created = addRecord({
      date: today,
      durationMinutes: Math.max(0, durationMinutes),
      initialCalls,
      returnVisits,
      bibleStudies: selectedUniqueCount,
      studentIds: expandedIds.length > 0 ? expandedIds : undefined,
      notes: notes.trim() || undefined,
    });
    if (expandedIds.length > 0) {
      recordStudiesForStudents(expandedIds, today, notes, created.id);
    }
    stopTimer();
    setSaveOpen(false);
    showToast('Ministry record saved.');
    setView('details');
  };

  const handleDiscard = () => {
    stopAlarmSound();
    stopTimer();
    setSaveOpen(false);
    showToast('Timer session discarded.');
    setView('home');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface">
      {/* Contextual Task Flow Header */}
      <header className="w-full max-w-xl mx-auto px-page-margin pt-gutter-lg pb-gutter-sm flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setView('home')}
          aria-label="Back to Home Dashboard"
          className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low transition-colors shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-title text-title-lg text-on-surface">Active Ministry</h1>
        <span
          className={`px-3 py-1 rounded-full font-label text-label-md whitespace-nowrap shrink-0 ${
            timer.isPaused
              ? 'bg-tertiary-container text-on-tertiary-container'
              : 'bg-positive-container text-on-positive-container'
          }`}
        >
          {timer.isPaused ? 'Paused' : 'In progress'}
        </span>
      </header>

      {/* Main Timer Focus */}
      <main className="flex-1 w-full max-w-xl mx-auto px-page-margin py-gutter-lg flex flex-col items-center justify-between gap-gutter-xl">
        <div className="flex flex-col items-center gap-gutter-md my-auto">
          {/* Circular Progress Ring */}
          <div className="relative w-64 h-64 flex items-center justify-center">
            <svg viewBox="0 0 220 220" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle cx="110" cy="110" r="96" fill="none" stroke="#F3F0EA" strokeWidth="12" />
              <circle
                cx="110"
                cy="110"
                r="96"
                fill="none"
                stroke="#277C78"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-500 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="font-label text-label-md text-on-surface-variant mb-1">
                Elapsed Time
              </span>
              <p className="font-mono text-timer-mono-mobile text-on-surface tabular-nums">
                {formatTimerHMS(elapsedSeconds)}
              </p>
              <span className="font-label text-label-md text-secondary mt-2 tabular-nums">
                {percent}% of planned time
              </span>
            </div>
          </div>

          {/* Planned Duration Card */}
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg px-gutter-lg py-3 shadow-sm flex items-center gap-gutter-sm">
            <Clock className="w-5 h-5 text-secondary shrink-0" />
            <span className="font-body text-body-md text-on-surface">
              Planned duration:{' '}
              <strong className="font-semibold">
                {formatPlannedDuration(timer.plannedDurationMinutes)}
              </strong>
            </span>
          </div>

          {/* Pause / Resume Control */}
          <button
            type="button"
            onClick={() => (timer.isPaused ? resumeTimer() : pauseTimer())}
            className="inline-flex items-center gap-2 min-h-[44px] px-gutter-lg py-2 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-md hover:bg-surface-container-low transition-colors"
          >
            {timer.isPaused ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4" />}
            <span>{timer.isPaused ? 'Resume Timer' : 'Pause Timer'}</span>
          </button>
        </div>

        {/* Bottom Action Area */}
        <div className="w-full flex flex-col gap-gutter-sm pb-gutter-md">
          <button
            type="button"
            onClick={openSaveDialog}
            className="w-full inline-flex items-center justify-center gap-gutter-sm min-h-[52px] px-gutter-lg py-3 rounded-md bg-primary text-on-primary font-label text-label-lg shadow-sm hover:opacity-95 transition-opacity"
          >
            <Square className="w-4 h-4 fill-current" />
            <span>Stop Ministry</span>
          </button>
          <button
            type="button"
            onClick={handleSimulateAlert}
            className="w-full min-h-[44px] px-gutter-md py-2 rounded-md text-secondary font-label text-label-md hover:bg-secondary-container transition-colors"
          >
            Simulate Planned Time Reached
          </button>
        </div>
      </main>

      {/* Duration Reached Alert Modal */}
      <Modal
        open={alertOpen}
        onClose={handleContinue}
        title="Your planned ministry time is up!"
        maxWidthClass="max-w-sm"
        role="alertdialog"
        icon={
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-tertiary-container text-on-tertiary-container shrink-0">
            <AlarmClock className="w-5 h-5" />
          </span>
        }
      >
        <p className="font-body text-body-md text-on-surface-variant text-pretty mb-gutter-lg">
          Would you like to continue in the ministry?
        </p>
        <div className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            onClick={handleContinue}
            className="w-full min-h-[48px] px-gutter-md py-2.5 rounded-md bg-secondary text-on-secondary font-label text-label-lg hover:opacity-95 transition-opacity"
          >
            Continue Ministry
          </button>
          <button
            type="button"
            onClick={openSaveDialog}
            className="w-full inline-flex items-center justify-center min-h-[48px] px-gutter-md py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
          >
            Close Ministry
          </button>
        </div>
      </Modal>

      {/* Post-Timer Session Summary & Recording Modal */}
      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title="Save Ministry Session"
        maxWidthClass="max-w-md"
      >
        <div className="flex flex-col gap-gutter-md">
          {/* Duration steppers */}
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="bg-surface-container-low rounded-md p-gutter-sm flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant text-center">Hours</span>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setRecordHours((h) => Math.max(0, h - 1))}
                  aria-label="Subtract 1 hour"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-title text-title-lg tabular-nums">{recordHours}</span>
                <button
                  type="button"
                  onClick={() => setRecordHours((h) => h + 1)}
                  aria-label="Add 1 hour"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-surface-container-low rounded-md p-gutter-sm flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant text-center">Minutes</span>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setRecordMinutes((m) => (m - 5 + 60) % 60)}
                  aria-label="Subtract 5 minutes"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-title text-title-lg tabular-nums">{recordMinutes}</span>
                <button
                  type="button"
                  onClick={() => setRecordMinutes((m) => (m + 5) % 60)}
                  aria-label="Add 5 minutes"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Initial Calls & Return Visits */}
          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="bg-surface-container-low rounded-md p-gutter-sm flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant text-center">
                Initial calls
              </span>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setInitialCalls((v) => Math.max(0, v - 1))}
                  aria-label="Subtract initial call"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-title text-title-lg tabular-nums">{initialCalls}</span>
                <button
                  type="button"
                  onClick={() => setInitialCalls((v) => v + 1)}
                  aria-label="Add initial call"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="bg-surface-container-low rounded-md p-gutter-sm flex flex-col gap-1.5">
              <span className="font-label text-label-sm text-on-surface-variant text-center">
                Return visits
              </span>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setReturnVisits((v) => Math.max(0, v - 1))}
                  aria-label="Subtract return visit"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-title text-title-lg tabular-nums">{returnVisits}</span>
                <button
                  type="button"
                  onClick={() => setReturnVisits((v) => v + 1)}
                  aria-label="Add return visit"
                  className="w-9 h-9 rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Multi-select Bible Students */}
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-on-surface">
                Bible studies conducted ({selectedUniqueCount}
                {selectedTotalSessions > selectedUniqueCount
                  ? ` · ${selectedTotalSessions} times`
                  : ''}
                )
              </span>
              <button
                type="button"
                onClick={() => setAddingInlineStudent((v) => !v)}
                className="inline-flex items-center gap-1 font-label text-label-sm text-secondary hover:underline"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add student</span>
              </button>
            </div>

            {addingInlineStudent && (
              <div className="bg-surface-container-low rounded-md p-2 flex flex-col gap-2 mb-1">
                <StudentNameInput
                  value={newStudentName}
                  onChange={setNewStudentName}
                  students={students}
                  placeholder="Student name"
                  selectActionLabel="Select"
                  inputClassName="w-full min-h-[40px] px-3 rounded-md bg-surface-container-lowest border font-body text-body-md"
                  onSelectExisting={(existing) => {
                    incrementStudent(existing.id);
                    setNewStudentName('');
                    setAddingInlineStudent(false);
                    showToast(`Selected ${existing.name}.`);
                  }}
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleInlineAddStudent}
                    className="min-h-[38px] px-4 rounded-md bg-secondary text-on-secondary font-label text-label-md"
                  >
                    Add
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto">
              {activeStudents.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  No active Bible students yet.
                </p>
              ) : (
                activeStudents.map((student) => {
                  const count = studentCounts[student.id] ?? 0;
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
                        onClick={() => incrementStudent(student.id)}
                        className="flex-1 text-left min-w-0 inline-flex items-center gap-2"
                      >
                        {count > 0 && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span className="truncate font-label text-label-md">
                          {student.name}
                          {count > 0
                            ? ` · ${count} ${count === 1 ? 'time' : 'times'}`
                            : ''}
                        </span>
                      </button>
                      {count > 0 && (
                        <button
                          type="button"
                          aria-label={`Remove one study for ${student.name}`}
                          onClick={() => decrementStudent(student.id)}
                          className="w-7 h-7 rounded-sm bg-surface-container-lowest border border-outline-variant flex items-center justify-center text-on-surface shrink-0"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Notes */}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Notes (optional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Encouraging conversation or follow-up reminder"
              className="w-full px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>

          <div className="flex flex-col gap-gutter-xs pt-1">
            <button
              type="button"
              onClick={handleConfirmSave}
              className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              Confirm &amp; Save Record
            </button>
            <button
              type="button"
              onClick={handleDiscard}
              className="w-full min-h-[40px] rounded-md text-error font-label text-label-md hover:bg-error-container/50 transition-colors"
            >
              Discard Session
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
