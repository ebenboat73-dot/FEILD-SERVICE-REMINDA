import React, { useEffect, useMemo, useState } from 'react';
import {
  BellOff,
  CalendarPlus,
  ChevronRight,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  AlertTriangle,
  Archive,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BibleStudent } from '../types';
import {
  displayToTimeInput,
  formatMonthFull,
  formatShortDateYear,
  getCurrentMonthKey,
  getLastDayOfMonthISO,
  getStudentInactivityStatus,
  getTodayISO,
  getVisitedStudentIdsForMonth,
  parseISODate,
  timeInputToDisplay,
} from '../utils/dateUtils';
import { findExactStudentMatch } from '../utils/studentUtils';
import { Modal } from './Modal';
import { StudentNameInput } from './StudentNameInput';

export const BibleStudents: React.FC = () => {
  const {
    records,
    students,
    addStudent,
    updateStudent,
    toggleArchiveStudent,
    deleteStudent,
    ignoreStudentInactivity,
    restoreStudentInactivityAlert,
    logStudentStudy,
    addActivity,
    navigateToCalendarDate,
    focusedStudentId,
    setFocusedStudentId,
    showToast,
  } = useApp();

  const todayIso = getTodayISO();
  const currentMonthKey = getCurrentMonthKey();
  const dayOfMonth = parseISODate(todayIso).getDate();
  const isAfter15th = dayOfMonth > 15;
  const isAfter20th = dayOfMonth > 20;
  const lastDayOfMonth = getLastDayOfMonthISO(currentMonthKey);

  const visitedThisMonth = useMemo(
    () => getVisitedStudentIdsForMonth(students, records, currentMonthKey),
    [students, records, currentMonthKey]
  );

  const unvisitedActive = useMemo(
    () =>
      students
        .filter((s) => !s.archived && !visitedThisMonth.has(s.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [students, visitedThisMonth]
  );

  const inactivityById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getStudentInactivityStatus>>();
    for (const s of students) {
      map.set(s.id, getStudentInactivityStatus(s, records, todayIso));
    }
    return map;
  }, [students, records, todayIso]);

  const autoDeleteNoticeStudents = useMemo(
    () =>
      students
        .filter((s) => inactivityById.get(s.id)?.isInAutoDeleteNotice)
        .sort((a, b) => {
          const da = inactivityById.get(a.id)?.daysLeftBeforeDelete ?? 99;
          const db = inactivityById.get(b.id)?.daysLeftBeforeDelete ?? 99;
          return da - db || a.name.localeCompare(b.name);
        }),
    [students, inactivityById]
  );

  const formatDeleteCountdown = (daysLeft: number): string => {
    if (daysLeft <= 0) return 'scheduled for removal today';
    if (daysLeft === 1) return 'removes in 1 day';
    return `removes in ${daysLeft} days`;
  };

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'active' | 'archived'>('active');

  // Add Student Modal
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');

  // Student Detail / Edit Modal
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editName, setEditName] = useState('');
  const [editContact, setEditContact] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editNext, setEditNext] = useState('');

  // Quick schedule study inside student profile
  const [schedDate, setSchedDate] = useState(todayIso);
  const [schedTime, setSchedTime] = useState('16:00');
  const [showSched, setShowSched] = useState(false);

  useEffect(() => {
    if (focusedStudentId) {
      setSelectedId(focusedStudentId);
      setFocusedStudentId(null);
    }
  }, [focusedStudentId, setFocusedStudentId]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedId) ?? null,
    [students, selectedId]
  );

  const activeCount = useMemo(() => students.filter((s) => !s.archived).length, [students]);
  const archivedCount = useMemo(() => students.filter((s) => s.archived).length, [students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const matchesMode = filterMode === 'archived' ? Boolean(s.archived) : !s.archived;
      if (!matchesMode) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q)
      );
    });
  }, [students, query, filterMode]);

  const openProfile = (student: BibleStudent) => {
    setSelectedId(student.id);
    setEditMode(false);
    setShowSched(false);
    setEditName(student.name);
    setEditContact(student.contact);
    setEditLocation(student.location);
    setEditNotes(student.notes);
    setEditNext(student.nextStudyLabel ?? '');
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const duplicate = findExactStudentMatch(trimmed, students);
    if (duplicate) {
      showToast(
        `${duplicate.name} already exists${duplicate.archived ? ' (archived)' : ''}.`
      );
      return;
    }
    addStudent({
      name: trimmed,
      contact: contact.trim(),
      location: location.trim(),
      notes: notes.trim(),
    });
    setName('');
    setContact('');
    setLocation('');
    setNotes('');
    setAddOpen(false);
    showToast('Bible student added.');
  };

  const handleSaveEdit = () => {
    if (!selectedStudent || !editName.trim()) return;
    updateStudent(selectedStudent.id, {
      name: editName.trim(),
      contact: editContact.trim(),
      location: editLocation.trim(),
      notes: editNotes.trim(),
      nextStudyLabel: editNext.trim() || undefined,
    });
    setEditMode(false);
    showToast('Student information updated.');
  };

  const handleScheduleStudy = () => {
    if (!selectedStudent) return;
    const displayTime = timeInputToDisplay(schedTime);
    const label = `${schedDate === todayIso ? 'Today' : schedDate} · ${displayTime}`;
    addActivity({
      date: schedDate,
      time: displayTime,
      title: `Bible Study with ${selectedStudent.name}`,
      type: 'study',
      studentId: selectedStudent.id,
      location: selectedStudent.location || undefined,
      reminderMinutes: 30,
      completed: false,
    });
    updateStudent(selectedStudent.id, { nextStudyLabel: label });
    setShowSched(false);
    showToast(`Study scheduled with ${selectedStudent.name}.`);
    navigateToCalendarDate(schedDate);
  };

  return (
    <>
      {/* Header */}
      <header className="flex items-center justify-between gap-gutter-sm">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Bible Students</h1>
          <p className="font-body text-body-md text-on-surface-variant tabular-nums">
            {activeCount} active Bible {activeCount === 1 ? 'student' : 'students'}
            {archivedCount > 0 ? ` · ${archivedCount} archived` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-gutter-md py-2 rounded-md bg-primary text-on-primary font-label text-label-lg shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap"
        >
          <Plus className="w-5 h-5" />
          <span>Add Student</span>
        </button>
      </header>

      {/* 6-Month Auto-Delete Advance Notice Banner */}
      {autoDeleteNoticeStudents.length > 0 && (
        <article className="bg-error-container/70 border border-error/50 rounded-lg p-gutter-md flex flex-col gap-2.5">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 text-error mt-0.5 shrink-0 inactive-blink" />
            <div className="min-w-0">
              <h2 className="font-title text-title-md text-error">
                Auto-removal notice ({autoDeleteNoticeStudents.length})
              </h2>
              <p className="font-body text-body-md text-on-surface text-pretty">
                These students have had no studies for nearly 6 months and will be removed
                automatically unless you study with them or choose Keep:
              </p>
            </div>
          </div>
          <ul className="flex flex-col gap-1.5">
            {autoDeleteNoticeStudents.map((s) => {
              const st = inactivityById.get(s.id);
              const daysLeft = st?.daysLeftBeforeDelete ?? 0;
              return (
                <li
                  key={s.id}
                  className="bg-surface-container-lowest/90 border border-error/30 rounded-md px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <span className="font-title text-title-md text-error inactive-blink block truncate">
                      {s.name}
                    </span>
                    <span className="font-label text-label-sm text-error tabular-nums">
                      {formatDeleteCountdown(daysLeft)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        ignoreStudentInactivity(s.id);
                        showToast(`${s.name} kept on list. Alert ignored.`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low"
                    >
                      <BellOff className="w-3.5 h-3.5" />
                      <span>Keep</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteStudent(s.id);
                        showToast(`${s.name} removed.`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-error text-on-error font-label text-label-sm hover:opacity-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </article>
      )}

      {/* Post-20th Unvisited Students Reminder Strip */}
      {isAfter20th && unvisitedActive.length > 0 && (
        <article className="bg-error-container/50 border border-error/30 rounded-lg p-gutter-md flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-title-md text-error">
                {unvisitedActive.length} unvisited{' '}
                {unvisitedActive.length === 1 ? 'student' : 'students'} in{' '}
                {formatMonthFull(currentMonthKey)}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Schedule a visit before {formatShortDateYear(lastDayOfMonth)}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                openProfile(unvisitedActive[0]);
                setSchedDate(todayIso);
                setSchedTime(displayToTimeInput('4:00 PM'));
                setShowSched(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-error text-on-error font-label text-label-md hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Schedule Visit</span>
            </button>
          </div>
        </article>
      )}

      {/* Search + Active/Archived Filter */}
      <div className="flex flex-col sm:flex-row gap-gutter-sm">
        <label className="relative flex items-center flex-1">
          <span className="sr-only">Search Bible students</span>
          <Search className="w-5 h-5 text-on-surface-variant absolute left-3 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Bible students"
            className="w-full min-h-[44px] pl-10 pr-gutter-md py-2 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md placeholder:text-on-surface-variant"
          />
        </label>

        {archivedCount > 0 && (
          <div className="flex items-center gap-1 p-1 bg-surface-container-low border border-outline-variant rounded-md self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilterMode('active')}
              className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                filterMode === 'active'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('archived')}
              className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors whitespace-nowrap ${
                filterMode === 'archived'
                  ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Archived
            </button>
          </div>
        )}
      </div>

      {/* Clean List of Students */}
      <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
        {filtered.length === 0 ? (
          <li className="px-gutter-md py-8 text-center">
            <p className="font-body text-body-md text-on-surface-variant">
              {query.trim()
                ? 'No Bible students match your search.'
                : filterMode === 'archived'
                  ? 'No archived students.'
                  : 'Add your first Bible student to keep track of studies and visits.'}
            </p>
          </li>
        ) : (
          filtered.map((student) => {
            const inactivity = inactivityById.get(student.id);
            const isThreeMonthAlert = Boolean(inactivity?.isThreeMonthsInactive);
            const isAutoDeleteNotice = Boolean(inactivity?.isInAutoDeleteNotice);
            const isUnvisitedAlert =
              isAfter15th && !student.archived && !visitedThisMonth.has(student.id);
            const isRedName = isThreeMonthAlert || isUnvisitedAlert;
            return (
              <li
                key={student.id}
                className={isThreeMonthAlert ? 'inactive-row-blink' : undefined}
              >
                <div className="px-gutter-md py-3.5 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => openProfile(student)}
                    className="w-full flex items-center justify-between gap-gutter-sm hover:opacity-90 transition-opacity text-left"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span
                        className={`font-title text-title-md ${
                          isThreeMonthAlert
                            ? 'text-error inactive-blink'
                            : isRedName
                              ? 'text-error'
                              : 'text-on-surface'
                        }`}
                      >
                        {student.name}
                      </span>
                      <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                        {student.studiesRecorded}{' '}
                        {student.studiesRecorded === 1 ? 'study' : 'studies'} recorded
                        {student.lastStudyLabel ? ` · Last: ${student.lastStudyLabel}` : ''}
                      </span>
                      {isThreeMonthAlert && (
                        <span className="font-label text-label-sm text-error inactive-blink tabular-nums">
                          {isAutoDeleteNotice && inactivity
                            ? `No study for nearly 6 months · ${formatDeleteCountdown(inactivity.daysLeftBeforeDelete)}`
                            : 'No study for 3+ months'}
                        </span>
                      )}
                      {!isThreeMonthAlert && isUnvisitedAlert && (
                        <span className="font-label text-label-sm text-error">
                          Not visited yet in {formatMonthFull(currentMonthKey)}
                        </span>
                      )}
                      {inactivity?.isIgnored && !student.archived && (
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Inactivity alert ignored · Kept on list
                        </span>
                      )}
                      {student.nextStudyLabel && !student.archived && (
                        <span className="font-label text-label-sm text-secondary tabular-nums">
                          Next: {student.nextStudyLabel}
                        </span>
                      )}
                    </div>
                    <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
                  </button>

                  {isThreeMonthAlert && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          ignoreStudentInactivity(student.id);
                          showToast(`${student.name} kept on list. Alert ignored.`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-low transition-colors"
                      >
                        <BellOff className="w-3.5 h-3.5" />
                        <span>Ignore &amp; Keep</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteStudent(student.id);
                          showToast(`${student.name} removed.`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-error text-on-error font-label text-label-sm hover:opacity-95 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Student</span>
                      </button>
                    </div>
                  )}
                </div>
              </li>
            );
          })
        )}
      </ul>

      {/* Add Bible Student Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Bible Student">
        <form onSubmit={handleAddSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Student name *</span>
            <StudentNameInput
              required
              value={name}
              onChange={setName}
              students={students}
              placeholder="e.g. Samuel"
              selectActionLabel="Open"
              onSelectExisting={(existing) => {
                setAddOpen(false);
                setName('');
                if (existing.archived) {
                  setFilterMode('archived');
                }
                openProfile(existing);
              }}
            />
          </div>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">
              Contact information (optional)
            </span>
            <input
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Phone or email"
              className="w-full min-h-[44px] px-gutter-md py-2 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">
              Address / location (optional)
            </span>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Neighborhood or street"
              className="w-full min-h-[44px] px-gutter-md py-2 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">Notes (optional)</span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Helpful notes for follow-up visits"
              className="w-full px-gutter-md py-2 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-body text-body-md"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-[48px] px-gutter-lg py-2.5 rounded-md bg-primary text-on-primary font-label text-label-lg mt-1 hover:opacity-95 transition-opacity"
          >
            Save Student
          </button>
        </form>
      </Modal>

      {/* Student Profile / Edit / History Modal */}
      <Modal
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedId(null)}
        title={selectedStudent?.name ?? 'Student Details'}
      >
        {selectedStudent && !editMode && (
          <div className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-2 gap-gutter-sm bg-surface-container-low rounded-md p-gutter-sm">
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Studies recorded
                </span>
                <span className="font-title text-title-lg text-secondary tabular-nums">
                  {selectedStudent.studiesRecorded}
                </span>
              </div>
              <div>
                <span className="font-label text-label-sm text-on-surface-variant block">
                  Date added
                </span>
                <span className="font-body text-body-md text-on-surface tabular-nums">
                  {formatShortDateYear(selectedStudent.dateAdded)}
                </span>
              </div>
            </div>

            {(() => {
              const selInactivity = inactivityById.get(selectedStudent.id);
              if (selInactivity?.isThreeMonthsInactive) {
                return (
                  <div className="bg-error-container/70 border border-error/40 rounded-md p-3 flex flex-col gap-2">
                    <p className="font-label text-label-md text-error inactive-blink">
                      {selInactivity.isInAutoDeleteNotice
                        ? `No study for nearly 6 months · ${formatDeleteCountdown(selInactivity.daysLeftBeforeDelete)}`
                        : 'No studies recorded for 3+ months.'}
                    </p>
                    <p className="font-body text-body-md text-on-surface">
                      Record a study to clear this warning, choose Ignore to keep this student on
                      your list, or delete them.
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          ignoreStudentInactivity(selectedStudent.id);
                          showToast(`${selectedStudent.name} kept on list. Alert ignored.`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-sm"
                      >
                        <BellOff className="w-3.5 h-3.5" />
                        <span>Ignore &amp; Keep</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteStudent(selectedStudent.id);
                          setSelectedId(null);
                          showToast(`${selectedStudent.name} removed.`);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-error text-on-error font-label text-label-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Student</span>
                      </button>
                    </div>
                  </div>
                );
              }
              if (selInactivity?.isIgnored && !selectedStudent.archived) {
                return (
                  <div className="bg-surface-container-low border border-outline-variant rounded-md px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Inactivity alert ignored · Kept on list
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        restoreStudentInactivityAlert(selectedStudent.id);
                        showToast('Inactivity alert turned back on.');
                      }}
                      className="font-label text-label-sm text-secondary hover:underline whitespace-nowrap"
                    >
                      Restore alert
                    </button>
                  </div>
                );
              }
              return null;
            })()}

            <div className="flex flex-col gap-2 text-body-md">
              {selectedStudent.contact && (
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Contact
                  </span>
                  <span className="text-on-surface">{selectedStudent.contact}</span>
                </div>
              )}
              {selectedStudent.location && (
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Location
                  </span>
                  <span className="text-on-surface">{selectedStudent.location}</span>
                </div>
              )}
              {selectedStudent.nextStudyLabel && (
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Upcoming study
                  </span>
                  <span className="text-secondary font-medium tabular-nums">
                    {selectedStudent.nextStudyLabel}
                  </span>
                </div>
              )}
              {selectedStudent.notes && (
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant block">
                    Notes
                  </span>
                  <p className="text-on-surface">{selectedStudent.notes}</p>
                </div>
              )}
            </div>

            {/* Study Actions */}
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  logStudentStudy(selectedStudent.id, true);
                  showToast(`Recorded a Bible study with ${selectedStudent.name}.`);
                }}
                className="min-h-[44px] px-3 rounded-md bg-secondary text-on-secondary font-label text-label-md hover:opacity-95 transition-opacity"
              >
                + Record Study
              </button>
              <button
                type="button"
                onClick={() => setShowSched((v) => !v)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-md hover:opacity-90 transition-opacity"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>Schedule Next</span>
              </button>
            </div>

            {showSched && (
              <div className="bg-surface-container-low rounded-md p-gutter-sm flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    className="min-h-[40px] px-2.5 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
                  />
                  <input
                    type="time"
                    value={schedTime}
                    onChange={(e) => setSchedTime(e.target.value)}
                    className="min-h-[40px] px-2.5 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md tabular-nums"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleScheduleStudy}
                  className="min-h-[40px] rounded-md bg-primary text-on-primary font-label text-label-md"
                >
                  Save to Calendar
                </button>
              </div>
            )}

            {/* Study History */}
            <div className="pt-gutter-xs border-t border-outline-variant flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface">Study History</span>
              {selectedStudent.studyHistory.length === 0 ? (
                <p className="font-body text-body-md text-on-surface-variant">
                  No studies recorded yet.
                </p>
              ) : (
                <ul className="divide-y divide-outline-variant/60 max-h-40 overflow-y-auto">
                  {selectedStudent.studyHistory.map((entry) => (
                    <li key={entry.id} className="py-2">
                      <p className="font-label text-label-md text-on-surface tabular-nums">
                        {entry.label}
                      </p>
                      {entry.notes && (
                        <p className="font-body text-body-md text-on-surface-variant">
                          {entry.notes}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Footer Controls */}
            <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditName(selectedStudent.name);
                  setEditContact(selectedStudent.contact);
                  setEditLocation(selectedStudent.location);
                  setEditNotes(selectedStudent.notes);
                  setEditNext(selectedStudent.nextStudyLabel ?? '');
                  setEditMode(true);
                }}
                className="font-label text-label-md text-secondary hover:underline"
              >
                Edit details
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    toggleArchiveStudent(selectedStudent.id);
                    setSelectedId(null);
                    showToast(
                      selectedStudent.archived
                        ? `${selectedStudent.name} restored.`
                        : `${selectedStudent.name} archived.`
                    );
                  }}
                  className="inline-flex items-center gap-1 font-label text-label-md text-on-surface-variant hover:text-on-surface"
                >
                  {selectedStudent.archived ? (
                    <>
                      <RotateCcw className="w-4 h-4" />
                      <span>Restore</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4" />
                      <span>Archive</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteStudent(selectedStudent.id);
                    setSelectedId(null);
                    showToast(`${selectedStudent.name} removed.`);
                  }}
                  className="inline-flex items-center gap-1 font-label text-label-md text-error hover:underline"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedStudent && editMode && (
          <div className="flex flex-col gap-gutter-md">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Student name *</span>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Contact</span>
              <input
                type="text"
                value={editContact}
                onChange={(e) => setEditContact(e.target.value)}
                className="min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Location</span>
              <input
                type="text"
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                className="min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Upcoming study</span>
              <input
                type="text"
                value={editNext}
                onChange={(e) => setEditNext(e.target.value)}
                placeholder="e.g. Thu, Dec 31 · 10:00 AM"
                className="min-h-[44px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-surface">Notes</span>
              <textarea
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
              />
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditMode(false)}
                className="flex-1 min-h-[44px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-md"
              >
                Save Changes
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};
