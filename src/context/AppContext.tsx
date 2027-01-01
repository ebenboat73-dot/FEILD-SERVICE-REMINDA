import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  ActiveTimerState,
  AppBackupData,
  AppView,
  BibleStudent,
  FeedbackEntry,
  MinistryRecord,
  ScheduledActivity,
  SubmittedReport,
  UserPreferences,
} from '../types';
import {
  createDefaultPreferences,
  EMPTY_ACTIVITIES,
  EMPTY_RECORDS,
  EMPTY_STUDENTS,
} from '../data/seed';
import {
  calculateMonthlyMinutesAccounting,
  formatMonthFullYear,
  formatTimestampLabel,
  getActivityTimestampMs,
  getBibleStudyStatsForRecords,
  getCurrentMonthKey,
  getDueReportReminder,
  getStudentInactivityStatus,
  getTodayISO,
  getUnvisitedStudentsForMonth,
  parseISODate,
} from '../utils/dateUtils';
import {
  configureAlarm,
  getNotificationPermissionStatus,
  playReminderChime,
  requestNotificationPermission,
  showLocalNotification,
  stopAlarmSound,
} from '../utils/alarm';
import {
  idbDeleteCustomTone,
  idbGetCustomTone,
  idbGetState,
  idbSaveCustomTone,
  idbSaveState,
} from '../db/indexedDb';

const STORAGE_KEY = 'field-service-reminder-state-v3';
const LEGACY_KEYS = ['field-service-reminder-state-v1', 'field-service-reminder-state-v2'];

interface StoredState {
  records: MinistryRecord[];
  students: BibleStudent[];
  activities: ScheduledActivity[];
  preferences: UserPreferences;
  submittedReports: Record<string, SubmittedReport>;
  timer: ActiveTimerState;
  feedback: FeedbackEntry[];
}

const DEFAULT_TIMER: ActiveTimerState = {
  isActive: false,
  isPaused: false,
  plannedDurationMinutes: 120,
  elapsedBeforePauseSeconds: 0,
  startedAtMs: null,
  alertDismissedForMinutes: null,
};

function createEmptyState(): StoredState {
  return {
    records: EMPTY_RECORDS,
    students: EMPTY_STUDENTS,
    activities: EMPTY_ACTIVITIES,
    preferences: createDefaultPreferences(),
    submittedReports: {},
    timer: DEFAULT_TIMER,
    feedback: [],
  };
}

function normalizeState(parsed: Partial<StoredState>): StoredState | null {
  if (
    !Array.isArray(parsed.records) ||
    !Array.isArray(parsed.students) ||
    !Array.isArray(parsed.activities) ||
    !parsed.preferences
  ) {
    return null;
  }
  const defaults = createDefaultPreferences();
  const rawPioneer = parsed.preferences.pioneerCategory as string | undefined;
  const migratedPioneer =
    rawPioneer === 'Special' ? 'Special (130 hrs)' : parsed.preferences.pioneerCategory;

  return {
    records: parsed.records,
    students: parsed.students.map((s) => ({
      ...s,
      dateAdded: s.dateAdded ?? getTodayISO(),
      archived: Boolean(s.archived),
      studyHistory: Array.isArray(s.studyHistory) ? s.studyHistory : [],
    })),
    activities: parsed.activities,
    preferences: {
      ...defaults,
      ...parsed.preferences,
      pioneerCategory: migratedPioneer ?? defaults.pioneerCategory,
      goalPeriod: parsed.preferences.goalPeriod ?? defaults.goalPeriod,
      carryForwardUnaccomplished:
        parsed.preferences.carryForwardUnaccomplished ?? defaults.carryForwardUnaccomplished,
      customMonthlyGoal: Number(parsed.preferences.customMonthlyGoal ?? 0),
      customYearlyGoal: Number(parsed.preferences.customYearlyGoal ?? 0),
      trackingStartMonth: parsed.preferences.trackingStartMonth ?? getCurrentMonthKey(),
      notifications: {
        ...defaults.notifications,
        ...(parsed.preferences.notifications || {}),
      },
    },
    submittedReports:
      parsed.submittedReports && typeof parsed.submittedReports === 'object'
        ? parsed.submittedReports
        : {},
    timer: parsed.timer ? { ...DEFAULT_TIMER, ...parsed.timer } : DEFAULT_TIMER,
    feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
  };
}

function loadSyncFallback(): StoredState {
  try {
    for (const oldKey of LEGACY_KEYS) {
      localStorage.removeItem(oldKey);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const normalized = normalizeState(JSON.parse(raw) as Partial<StoredState>);
      if (normalized) return normalized;
    }
  } catch {
    // Ignore storage read errors
  }
  return createEmptyState();
}

interface AppContextValue {
  view: AppView;
  setView: (view: AppView) => void;
  selectedCalendarDate: string;
  setSelectedCalendarDate: (date: string) => void;
  navigateToCalendarDate: (date: string) => void;
  focusedStudentId: string | null;
  setFocusedStudentId: (id: string | null) => void;
  openStudentProfile: (id: string) => void;
  detailsNavRequest: { tab: 'records' | 'students'; period?: 'monthly' | 'yearly' } | null;
  openDetailsBibleStudents: (period?: 'monthly' | 'yearly') => void;
  clearDetailsNavRequest: () => void;

  reportModalMonthKey: string | null;
  openSendReport: (monthKey?: string) => void;
  closeSendReport: () => void;

  records: MinistryRecord[];
  addRecord: (record: Omit<MinistryRecord, 'id' | 'createdAt' | 'updatedAt'>) => MinistryRecord;
  updateRecord: (id: string, patch: Partial<Omit<MinistryRecord, 'id' | 'createdAt'>>) => void;
  deleteRecord: (id: string) => void;

  students: BibleStudent[];
  addStudent: (
    student: Omit<BibleStudent, 'id' | 'studiesRecorded' | 'dateAdded' | 'studyHistory' | 'archived'>
  ) => BibleStudent;
  updateStudent: (id: string, patch: Partial<Omit<BibleStudent, 'id'>>) => void;
  toggleArchiveStudent: (id: string) => void;
  deleteStudent: (id: string) => void;
  ignoreStudentInactivity: (id: string) => void;
  restoreStudentInactivityAlert: (id: string) => void;
  logStudentStudy: (id: string, alsoLogRecord: boolean, notes?: string) => void;
  recordStudiesForStudents: (
    studentIds: string[],
    date: string,
    notes?: string,
    recordId?: string
  ) => void;
  syncRecordStudies: (
    recordId: string,
    studentIds: string[],
    date: string,
    notes?: string
  ) => void;

  activities: ScheduledActivity[];
  addActivity: (activity: Omit<ScheduledActivity, 'id'>) => ScheduledActivity;
  updateActivity: (id: string, patch: Partial<Omit<ScheduledActivity, 'id'>>) => void;
  toggleActivityCompleted: (id: string) => void;
  deleteActivity: (id: string) => void;
  clearCompletedActivities: (dateOnly?: string) => void;

  dueActivityReminder: ScheduledActivity | null;
  dismissActivityReminder: () => void;
  snoozeActivityReminder: (id: string, minutes: number) => void;
  triggerTestReminder: () => void;

  notificationPermission: NotificationPermission | 'unsupported';
  notificationPromptOpen: boolean;
  openNotificationPrompt: () => void;
  closeNotificationPrompt: () => void;
  requestPhoneNotifications: () => Promise<NotificationPermission | 'unsupported'>;

  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  updateNotifications: (patch: Partial<UserPreferences['notifications']>) => void;
  dismissReminder: (monthKey: string) => void;
  dismissUnvisitedReminder: (monthKey: string) => void;
  saveCustomAlarmTone: (file: File) => Promise<boolean>;
  clearCustomAlarmTone: () => Promise<void>;

  submittedReports: Record<string, SubmittedReport>;
  markReportSubmitted: (report: Omit<SubmittedReport, 'sentAt'>) => void;
  markReportAlreadySent: (monthKey: string) => void;

  timer: ActiveTimerState;
  getElapsedSeconds: () => number;
  startTimer: (plannedDurationMinutes: number) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  extendTimer: (extraMinutes: number) => void;
  dismissTimerAlert: () => void;
  stopTimer: () => number;

  feedback: FeedbackEntry[];
  submitFeedback: (entry: Omit<FeedbackEntry, 'id' | 'createdAt'>) => void;

  exportBackup: () => void;
  validateBackupJson: (jsonText: string) => { ok: boolean; data?: AppBackupData; message: string };
  applyBackupData: (data: AppBackupData) => void;
  clearAllData: () => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initial] = useState<StoredState>(() => loadSyncFallback());
  const [idbHydrated, setIdbHydrated] = useState(false);

  const [view, setView] = useState<AppView>('home');
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string>(() => getTodayISO());
  const [focusedStudentId, setFocusedStudentId] = useState<string | null>(null);
  const [detailsNavRequest, setDetailsNavRequest] = useState<{
    tab: 'records' | 'students';
    period?: 'monthly' | 'yearly';
  } | null>(null);
  const [reportModalMonthKey, setReportModalMonthKey] = useState<string | null>(null);

  const [records, setRecords] = useState<MinistryRecord[]>(initial.records);
  const [students, setStudents] = useState<BibleStudent[]>(initial.students);
  const [activities, setActivities] = useState<ScheduledActivity[]>(initial.activities);
  const [preferences, setPreferences] = useState<UserPreferences>(initial.preferences);
  const [submittedReports, setSubmittedReports] = useState<Record<string, SubmittedReport>>(
    initial.submittedReports
  );
  const [timer, setTimer] = useState<ActiveTimerState>(initial.timer);
  const [feedback, setFeedback] = useState<FeedbackEntry[]>(initial.feedback);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dueActivityReminder, setDueActivityReminder] = useState<ScheduledActivity | null>(null);
  const [firedReminderIds, setFiredReminderIds] = useState<Record<string, boolean>>({});
  const [snoozedUntilMs, setSnoozedUntilMs] = useState<Record<string, number>>({});
  const [notifiedUnvisitedMonth, setNotifiedUnvisitedMonth] = useState<string | null>(null);
  const [notifiedAutoDeleteKey, setNotifiedAutoDeleteKey] = useState<string | null>(null);
  const [customToneLoaded, setCustomToneLoaded] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getNotificationPermissionStatus());
  const [notificationPromptOpen, setNotificationPromptOpen] = useState(false);

  // Sync permission status if user changes it in phone/browser settings and returns
  useEffect(() => {
    const syncPermission = () => {
      setNotificationPermission(getNotificationPermissionStatus());
    };
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);
    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
    };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([idbGetState<Partial<StoredState>>(), idbGetCustomTone()]).then(
      ([stored, toneBlob]) => {
        if (!active) return;
        if (stored) {
          const normalized = normalizeState(stored);
          if (normalized) {
            setRecords(normalized.records);
            setStudents(normalized.students);
            setActivities(normalized.activities);
            setPreferences(normalized.preferences);
            setSubmittedReports(normalized.submittedReports);
            setTimer(normalized.timer);
            setFeedback(normalized.feedback);
          }
        }
        configureAlarm({ customBlob: toneBlob });
        setCustomToneLoaded(true);
        setIdbHydrated(true);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  // Keep Web Audio / custom alarm engine synced with user settings
  useEffect(() => {
    if (!customToneLoaded) return;
    configureAlarm({
      tone: preferences.notifications.alarmTone ?? 'bell',
      volume: preferences.notifications.alarmVolume ?? 90,
    });
  }, [
    customToneLoaded,
    preferences.notifications.alarmTone,
    preferences.notifications.alarmVolume,
  ]);

  useEffect(() => {
    if (!idbHydrated) return;
    const payload: StoredState = {
      records,
      students,
      activities,
      preferences,
      submittedReports,
      timer,
      feedback,
    };
    void idbSaveState(payload);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [records, students, activities, preferences, submittedReports, timer, feedback, idbHydrated]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  const navigateToCalendarDate = useCallback((date: string) => {
    setSelectedCalendarDate(date);
    setView('calendar');
  }, []);

  const openStudentProfile = useCallback((id: string) => {
    setFocusedStudentId(id);
    setView('students');
  }, []);

  const openDetailsBibleStudents = useCallback((period?: 'monthly' | 'yearly') => {
    setDetailsNavRequest({ tab: 'students', period });
    setView('details');
  }, []);

  const clearDetailsNavRequest = useCallback(() => {
    setDetailsNavRequest(null);
  }, []);

  const openSendReport = useCallback((monthKey?: string) => {
    setReportModalMonthKey(monthKey ?? getCurrentMonthKey());
  }, []);

  const closeSendReport = useCallback(() => {
    setReportModalMonthKey(null);
  }, []);

  const addRecord = useCallback(
    (input: Omit<MinistryRecord, 'id' | 'createdAt' | 'updatedAt'>): MinistryRecord => {
      const now = new Date().toISOString();
      const created: MinistryRecord = {
        ...input,
        id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: now,
        updatedAt: now,
      };
      setRecords((prev) => [created, ...prev]);
      const recMonth = input.date.slice(0, 7);
      setPreferences((prev) =>
        recMonth < prev.trackingStartMonth ? { ...prev, trackingStartMonth: recMonth } : prev
      );
      return created;
    },
    []
  );

  const updateRecord = useCallback(
    (id: string, patch: Partial<Omit<MinistryRecord, 'id' | 'createdAt'>>) => {
      const now = new Date().toISOString();
      setRecords((prev) =>
        prev.map((rec) => (rec.id === id ? { ...rec, ...patch, updatedAt: now } : rec))
      );
    },
    []
  );

  const deleteRecord = useCallback((id: string) => {
    setRecords((prev) => prev.filter((rec) => rec.id !== id));
    setStudents((prev) =>
      prev.map((s) => {
        const remainingHistory = s.studyHistory.filter((h) => h.recordId !== id);
        const removedCount = s.studyHistory.length - remainingHistory.length;
        if (removedCount === 0) return s;
        return {
          ...s,
          studiesRecorded: Math.max(0, s.studiesRecorded - removedCount),
          studyHistory: remainingHistory,
          lastStudyLabel: remainingHistory[0]?.label,
        };
      })
    );
  }, []);

  const addStudent = useCallback(
    (
      input: Omit<BibleStudent, 'id' | 'studiesRecorded' | 'dateAdded' | 'studyHistory' | 'archived'>
    ): BibleStudent => {
      const created: BibleStudent = {
        ...input,
        id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dateAdded: getTodayISO(),
        archived: false,
        studiesRecorded: 0,
        studyHistory: [],
      };
      setStudents((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const updateStudent = useCallback((id: string, patch: Partial<Omit<BibleStudent, 'id'>>) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }, []);

  const toggleArchiveStudent = useCallback((id: string) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, archived: !s.archived } : s))
    );
  }, []);

  const deleteStudent = useCallback((id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const ignoreStudentInactivity = useCallback((id: string) => {
    const today = getTodayISO();
    setStudents((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, inactivityIgnoredAt: today, autoDeleteNotifiedAt: undefined }
          : s
      )
    );
  }, []);

  const restoreStudentInactivityAlert = useCallback((id: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, inactivityIgnoredAt: undefined, autoDeleteNotifiedAt: undefined }
          : s
      )
    );
  }, []);

  const recordStudiesForStudents = useCallback(
    (studentIds: string[], date: string, notes?: string, recordId?: string) => {
      if (studentIds.length === 0) return;
      const counts = new Map<string, number>();
      for (const id of studentIds) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      const nowIso = new Date().toISOString();
      const currentYear = String(new Date().getFullYear());
      const timeLabel = formatTimestampLabel(nowIso).replace(`, ${currentYear}`, '');
      setStudents((prev) =>
        prev.map((s) => {
          const times = counts.get(s.id) ?? 0;
          if (times === 0) return s;
          const newEntries = Array.from({ length: times }, (_, idx) => ({
            id: `sh-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            date,
            label: timeLabel,
            notes: notes?.trim() || undefined,
            recordId,
          }));
          return {
            ...s,
            studiesRecorded: s.studiesRecorded + times,
            lastStudyLabel: timeLabel,
            studyHistory: [...newEntries, ...s.studyHistory],
            inactivityIgnoredAt: undefined,
            autoDeleteNotifiedAt: undefined,
          };
        })
      );
    },
    []
  );

  const syncRecordStudies = useCallback(
    (recordId: string, studentIds: string[], date: string, notes?: string) => {
      const counts = new Map<string, number>();
      for (const id of studentIds) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      const nowIso = new Date().toISOString();
      const currentYear = String(new Date().getFullYear());
      const timeLabel = formatTimestampLabel(nowIso).replace(`, ${currentYear}`, '');
      setStudents((prev) =>
        prev.map((s) => {
          const withoutOld = s.studyHistory.filter((h) => h.recordId !== recordId);
          const removedCount = s.studyHistory.length - withoutOld.length;
          const newTimes = counts.get(s.id) ?? 0;
          if (removedCount === 0 && newTimes === 0) return s;

          const newEntries = Array.from({ length: newTimes }, (_, idx) => ({
            id: `sh-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            date,
            label: timeLabel,
            notes: notes?.trim() || undefined,
            recordId,
          }));
          const updatedHistory = [...newEntries, ...withoutOld];
          return {
            ...s,
            studiesRecorded: Math.max(0, s.studiesRecorded - removedCount + newTimes),
            lastStudyLabel: updatedHistory[0]?.label,
            studyHistory: updatedHistory,
            ...(newTimes > 0
              ? { inactivityIgnoredAt: undefined, autoDeleteNotifiedAt: undefined }
              : {}),
          };
        })
      );
    },
    []
  );

  const logStudentStudy = useCallback(
    (id: string, alsoLogRecord: boolean, notes?: string) => {
      const today = getTodayISO();
      let createdRecordId: string | undefined;
      if (alsoLogRecord) {
        const studentName = students.find((s) => s.id === id)?.name ?? 'Bible student';
        const created = addRecord({
          date: today,
          durationMinutes: 60,
          initialCalls: 0,
          returnVisits: 0,
          bibleStudies: 1,
          studentIds: [id],
          notes: notes?.trim() || `Bible study with ${studentName}.`,
        });
        createdRecordId = created.id;
      }
      recordStudiesForStudents([id], today, notes, createdRecordId);
    },
    [students, recordStudiesForStudents, addRecord]
  );

  const openNotificationPrompt = useCallback(() => {
    setNotificationPermission(getNotificationPermissionStatus());
    setNotificationPromptOpen(true);
  }, []);

  const closeNotificationPrompt = useCallback(() => {
    setNotificationPromptOpen(false);
  }, []);

  const requestPhoneNotifications = useCallback(async (): Promise<
    NotificationPermission | 'unsupported'
  > => {
    const result = await requestNotificationPermission();
    setNotificationPermission(result);
    if (result === 'granted') {
      setNotificationPromptOpen(false);
      showLocalNotification(
        'Phone Notifications Enabled',
        'Reminders for your planned ministry and Bible studies will appear on this device.',
        { tag: 'fs-notif-enabled' }
      );
      showToast('Phone notifications enabled.');
    } else if (result === 'denied') {
      setNotificationPromptOpen(true);
      showToast('Notifications are blocked in your browser settings.');
    } else if (result === 'unsupported') {
      showToast('Phone notifications are not supported in this browser.');
    }
    return result;
  }, [showToast]);

  const addActivity = useCallback((input: Omit<ScheduledActivity, 'id'>): ScheduledActivity => {
    const created: ScheduledActivity = {
      ...input,
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setActivities((prev) => [...prev, created]);
    const perm = getNotificationPermissionStatus();
    setNotificationPermission(perm);
    if (perm === 'default') {
      setNotificationPromptOpen(true);
    }
    return created;
  }, []);

  const updateActivity = useCallback(
    (id: string, patch: Partial<Omit<ScheduledActivity, 'id'>>) => {
      setActivities((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    },
    []
  );

  const toggleActivityCompleted = useCallback((id: string) => {
    setActivities((prev) =>
      prev.map((a) => (a.id === id ? { ...a, completed: !a.completed } : a))
    );
  }, []);

  const deleteActivity = useCallback((id: string) => {
    setActivities((prev) => prev.filter((a) => a.id !== id));
    setDueActivityReminder((prev) => (prev?.id === id ? null : prev));
  }, []);

  const clearCompletedActivities = useCallback((dateOnly?: string) => {
    setActivities((prev) =>
      prev.filter((a) => {
        if (!a.completed) return true;
        if (dateOnly && a.date !== dateOnly) return true;
        return false;
      })
    );
  }, []);

  const dismissActivityReminder = useCallback(() => {
    setDueActivityReminder(null);
  }, []);

  const snoozeActivityReminder = useCallback((id: string, minutes: number) => {
    setDueActivityReminder(null);
    if (id.startsWith('test-')) {
      showToast(`Snoozed for ${minutes} min.`);
      return;
    }
    setSnoozedUntilMs((prev) => ({
      ...prev,
      [id]: Date.now() + minutes * 60 * 1000,
    }));
    setFiredReminderIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    showToast(`Reminder snoozed for ${minutes} minutes.`);
  }, [showToast]);

  const triggerTestReminder = useCallback(() => {
    const sample: ScheduledActivity = {
      id: `test-${Date.now()}`,
      date: getTodayISO(),
      time: 'Now',
      title: 'Planned Field Ministry Reminder',
      type: 'ministry',
      reminderMinutes: preferences.notifications.defaultReminderMinutes,
      completed: false,
    };
    setDueActivityReminder(sample);
    playReminderChime();
    showLocalNotification(sample.title, 'Your scheduled activity reminder is working.', {
      tag: 'fs-test-reminder',
      requireInteraction: true,
    });
    const perm = getNotificationPermissionStatus();
    setNotificationPermission(perm);
    if (perm === 'default') {
      setNotificationPromptOpen(true);
    }
  }, [preferences.notifications.defaultReminderMinutes]);

  // Real-time planned activity reminder checker
  useEffect(() => {
    const checkReminders = () => {
      if (dueActivityReminder) return;
      const now = Date.now();
      for (const act of activities) {
        if (act.completed) continue;
        if (act.type === 'ministry' && !preferences.notifications.ministryReminders) continue;
        if (act.type === 'study' && !preferences.notifications.bibleStudyReminders) continue;

        const snoozeUntil = snoozedUntilMs[act.id];
        if (snoozeUntil && now < snoozeUntil) continue;
        if (!snoozeUntil && firedReminderIds[act.id]) continue;

        const activityMs = getActivityTimestampMs(act.date, act.time);
        if (!activityMs) continue;

        const leadMs = (act.reminderMinutes ?? preferences.notifications.defaultReminderMinutes) * 60 * 1000;
        const triggerMs = snoozeUntil ?? activityMs - leadMs;
        const expireMs = activityMs + 2 * 60 * 60 * 1000; // still surface up to 2 hrs after start

        if (now >= triggerMs && now <= expireMs) {
          setFiredReminderIds((prev) => ({ ...prev, [act.id]: true }));
          if (snoozeUntil) {
            setSnoozedUntilMs((prev) => {
              const next = { ...prev };
              delete next[act.id];
              return next;
            });
          }
          setDueActivityReminder(act);
          playReminderChime();
          showLocalNotification(
            act.title,
            `${act.date === getTodayISO() ? 'Today' : act.date} at ${act.time}${act.location ? ` · ${act.location}` : ''}`,
            { tag: `fs-act-${act.id}`, requireInteraction: true }
          );
          break;
        }
      }
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(id);
  }, [
    activities,
    dueActivityReminder,
    firedReminderIds,
    snoozedUntilMs,
    preferences.notifications.ministryReminders,
    preferences.notifications.bibleStudyReminders,
    preferences.notifications.defaultReminderMinutes,
  ]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateNotifications = useCallback(
    (patch: Partial<UserPreferences['notifications']>) => {
      setPreferences((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, ...patch },
      }));
    },
    []
  );

  const dismissReminder = useCallback((monthKey: string) => {
    setPreferences((prev) => ({ ...prev, dismissedReminderMonth: monthKey }));
  }, []);

  const dismissUnvisitedReminder = useCallback((monthKey: string) => {
    setPreferences((prev) => ({ ...prev, dismissedUnvisitedReminderMonth: monthKey }));
  }, []);

  const saveCustomAlarmTone = useCallback(
    async (file: File): Promise<boolean> => {
      if (file.size > 5 * 1024 * 1024) {
        showToast('Please choose an audio file under 5 MB.');
        return false;
      }
      const ok = await idbSaveCustomTone(file);
      if (!ok) {
        showToast('Could not save this audio file on device.');
        return false;
      }
      configureAlarm({ customBlob: file, tone: 'custom' });
      updateNotifications({ alarmTone: 'custom', customToneName: file.name });
      showToast(`Saved tone: ${file.name}`);
      return true;
    },
    [showToast, updateNotifications]
  );

  const clearCustomAlarmTone = useCallback(async () => {
    stopAlarmSound();
    await idbDeleteCustomTone();
    configureAlarm({ customBlob: null, tone: 'bell' });
    updateNotifications({ alarmTone: 'bell', customToneName: null });
    showToast('Custom tone removed.');
  }, [showToast, updateNotifications]);

  // Gentle once-per-session device notification after the 20th if students remain unvisited
  useEffect(() => {
    if (!idbHydrated) return;
    if (!preferences.notifications.bibleStudyReminders) return;
    const todayIso = getTodayISO();
    const day = parseISODate(todayIso).getDate();
    const monthKey = todayIso.slice(0, 7);
    if (day <= 20) return;
    if (preferences.dismissedUnvisitedReminderMonth === monthKey) return;
    if (notifiedUnvisitedMonth === monthKey) return;

    const unvisited = getUnvisitedStudentsForMonth(students, records, monthKey);
    if (unvisited.length === 0) return;

    setNotifiedUnvisitedMonth(monthKey);
    showLocalNotification(
      'Unvisited Bible Students',
      `${unvisited.length} Bible ${unvisited.length === 1 ? 'student hasn\'t' : 'students haven\'t'} been visited yet this month.`
    );
  }, [
    idbHydrated,
    students,
    records,
    preferences.notifications.bibleStudyReminders,
    preferences.dismissedUnvisitedReminderMonth,
    notifiedUnvisitedMonth,
  ]);

  // Notice & automatic deletion after 6 months without studies (always gives at least 2 days notice)
  useEffect(() => {
    if (!idbHydrated || students.length === 0) return;
    const todayIso = getTodayISO();

    const toDeleteIds = new Set<string>();
    const toDeleteNames: string[] = [];
    const toMarkNotifiedIds = new Set<string>();
    const noticeNames: string[] = [];

    for (const s of students) {
      const status = getStudentInactivityStatus(s, records, todayIso);
      if (status.shouldAutoDelete) {
        toDeleteIds.add(s.id);
        toDeleteNames.push(s.name);
      } else if (status.isInAutoDeleteNotice) {
        noticeNames.push(s.name);
        if (!s.autoDeleteNotifiedAt) {
          toMarkNotifiedIds.add(s.id);
        }
      }
    }

    if (toDeleteIds.size > 0 || toMarkNotifiedIds.size > 0) {
      setStudents((prev) =>
        prev
          .filter((s) => !toDeleteIds.has(s.id))
          .map((s) =>
            toMarkNotifiedIds.has(s.id) ? { ...s, autoDeleteNotifiedAt: todayIso } : s
          )
      );
      if (toDeleteNames.length > 0) {
        showToast(
          toDeleteNames.length === 1
            ? `Removed ${toDeleteNames[0]} after 6 months with no studies.`
            : `Removed ${toDeleteNames.length} students after 6 months with no studies.`
        );
      }
    }

    if (noticeNames.length > 0) {
      const key = `${todayIso}:${noticeNames.sort().join('|')}`;
      if (notifiedAutoDeleteKey !== key) {
        setNotifiedAutoDeleteKey(key);
        showLocalNotification(
          'Bible Student Removal Notice',
          noticeNames.length === 1
            ? `${noticeNames[0]} will be automatically removed after 6 months with no studies.`
            : `${noticeNames.length} students will be automatically removed after 6 months with no studies.`
        );
      }
    }
  }, [idbHydrated, students, records, notifiedAutoDeleteKey, showToast]);

  // Phone notification reminder for due end-of-month (30th/31st) and overdue previous-month reports.
  // Repeats each new day and every 6 hours until sent or marked "Already Sent".
  useEffect(() => {
    if (!idbHydrated || !preferences.notifications.monthlyReportReminders) return;

    const NOTIF_STORAGE_KEY = 'fs-monthly-report-notif-v1';
    const REPEAT_INTERVAL_MS = 6 * 60 * 60 * 1000;

    const checkMonthlyReportNotification = () => {
      const todayIso = getTodayISO();
      const due = getDueReportReminder(
        todayIso,
        submittedReports,
        records,
        preferences.trackingStartMonth
      );
      if (!due) return;

      let last: { monthKey: string; dateIso: string; sentAtMs: number } | null = null;
      try {
        const raw = localStorage.getItem(NOTIF_STORAGE_KEY);
        if (raw) {
          last = JSON.parse(raw) as { monthKey: string; dateIso: string; sentAtMs: number };
        }
      } catch {
        // Ignore storage errors
      }

      const now = Date.now();
      const shouldNotify =
        !last ||
        last.monthKey !== due.monthKey ||
        last.dateIso !== todayIso ||
        now - last.sentAtMs >= REPEAT_INTERVAL_MS;

      if (!shouldNotify) return;

      const label = formatMonthFullYear(due.monthKey);
      const title = due.isOverdue
        ? `Previous Month Report Due (${label})`
        : `Monthly Report Reminder (${label})`;
      const body = due.isOverdue
        ? `Your ${label} report hasn't been sent yet. Open the app to send it or tap Already Sent.`
        : `Time to send your ${label} report. This reminder continues until sent or marked already sent.`;

      if (getNotificationPermissionStatus() === 'granted') {
        showLocalNotification(title, body, {
          tag: `fs-monthly-report-${due.monthKey}`,
          requireInteraction: true,
        });
        try {
          localStorage.setItem(
            NOTIF_STORAGE_KEY,
            JSON.stringify({ monthKey: due.monthKey, dateIso: todayIso, sentAtMs: now })
          );
        } catch {
          // Ignore storage errors
        }
      }
    };

    checkMonthlyReportNotification();
    const id = window.setInterval(checkMonthlyReportNotification, 60_000);
    window.addEventListener('focus', checkMonthlyReportNotification);
    document.addEventListener('visibilitychange', checkMonthlyReportNotification);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', checkMonthlyReportNotification);
      document.removeEventListener('visibilitychange', checkMonthlyReportNotification);
    };
  }, [
    idbHydrated,
    preferences.notifications.monthlyReportReminders,
    preferences.trackingStartMonth,
    submittedReports,
    records,
    notificationPermission,
  ]);

  const markReportSubmitted = useCallback(
    (report: Omit<SubmittedReport, 'sentAt'>) => {
      const entry: SubmittedReport = {
        ...report,
        sentAt: new Date().toISOString(),
      };
      setSubmittedReports((prev) => ({ ...prev, [report.monthKey]: entry }));
      setPreferences((prev) => ({ ...prev, dismissedReminderMonth: report.monthKey }));
      try {
        const raw = localStorage.getItem('fs-monthly-report-notif-v1');
        if (raw) {
          const parsed = JSON.parse(raw) as { monthKey?: string };
          if (parsed.monthKey === report.monthKey) {
            localStorage.removeItem('fs-monthly-report-notif-v1');
          }
        }
      } catch {
        // Ignore storage errors
      }
      showToast(`Report for ${formatMonthFullYear(report.monthKey)} marked as sent.`);
    },
    [showToast]
  );

  const markReportAlreadySent = useCallback(
    (monthKey: string) => {
      const accounting = calculateMonthlyMinutesAccounting(monthKey, records);
      const filtered = records.filter((r) => r.date.startsWith(monthKey));
      const studyStats = getBibleStudyStatsForRecords(filtered, students);
      const initialCalls = filtered.reduce((acc, r) => acc + r.initialCalls, 0);
      const returnVisits = filtered.reduce((acc, r) => acc + r.returnVisits, 0);
      markReportSubmitted({
        monthKey,
        sharedInMinistry: accounting.availableMinutes > 0 || studyStats.uniquePeopleCount > 0,
        totalMinutes: accounting.reportedHours * 60,
        rawMinutes: accounting.loggedMinutes,
        carriedInMinutes: accounting.carriedInMinutes,
        carriedOutMinutes: accounting.carriedOutMinutes,
        bibleStudies: studyStats.uniquePeopleCount,
        initialCalls,
        returnVisits,
      });
    },
    [records, students, markReportSubmitted]
  );

  const getElapsedSeconds = useCallback(() => {
    if (!timer.isActive) return 0;
    if (timer.isPaused || !timer.startedAtMs) {
      return timer.elapsedBeforePauseSeconds;
    }
    const delta = Math.floor((Date.now() - timer.startedAtMs) / 1000);
    return timer.elapsedBeforePauseSeconds + Math.max(0, delta);
  }, [timer]);

  const startTimer = useCallback((plannedDurationMinutes: number) => {
    setTimer({
      isActive: true,
      isPaused: false,
      plannedDurationMinutes,
      elapsedBeforePauseSeconds: 0,
      startedAtMs: Date.now(),
      alertDismissedForMinutes: null,
    });
    setView('timer');
  }, []);

  const pauseTimer = useCallback(() => {
    setTimer((prev) => {
      if (!prev.isActive || prev.isPaused) return prev;
      const delta = prev.startedAtMs ? Math.floor((Date.now() - prev.startedAtMs) / 1000) : 0;
      return {
        ...prev,
        isPaused: true,
        elapsedBeforePauseSeconds: prev.elapsedBeforePauseSeconds + Math.max(0, delta),
        startedAtMs: null,
      };
    });
  }, []);

  const resumeTimer = useCallback(() => {
    setTimer((prev) => {
      if (!prev.isActive || !prev.isPaused) return prev;
      return {
        ...prev,
        isPaused: false,
        startedAtMs: Date.now(),
      };
    });
  }, []);

  const extendTimer = useCallback((extraMinutes: number) => {
    setTimer((prev) => ({
      ...prev,
      plannedDurationMinutes: prev.plannedDurationMinutes + extraMinutes,
      alertDismissedForMinutes: null,
    }));
  }, []);

  const dismissTimerAlert = useCallback(() => {
    setTimer((prev) => ({
      ...prev,
      alertDismissedForMinutes: prev.plannedDurationMinutes,
    }));
  }, []);

  const stopTimer = useCallback((): number => {
    const elapsed = getElapsedSeconds();
    setTimer(DEFAULT_TIMER);
    return elapsed;
  }, [getElapsedSeconds]);

  const submitFeedback = useCallback((entry: Omit<FeedbackEntry, 'id' | 'createdAt'>) => {
    const created: FeedbackEntry = {
      ...entry,
      id: `fb-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    setFeedback((prev) => [created, ...prev]);
  }, []);

  const exportBackup = useCallback(() => {
    const payload: AppBackupData = {
      version: 3,
      exportedAt: new Date().toISOString(),
      records,
      students,
      activities,
      preferences,
      submittedReports,
      feedback,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `field-service-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup exported as JSON.');
  }, [records, students, activities, preferences, submittedReports, feedback, showToast]);

  const validateBackupJson = useCallback(
    (jsonText: string): { ok: boolean; data?: AppBackupData; message: string } => {
      try {
        const parsed = JSON.parse(jsonText) as Partial<AppBackupData>;
        const normalized = normalizeState(parsed);
        if (!normalized) {
          return { ok: false, message: 'This file does not match the Field Service backup format.' };
        }
        return {
          ok: true,
          data: {
            version: parsed.version ?? 3,
            exportedAt: parsed.exportedAt ?? new Date().toISOString(),
            ...normalized,
          },
          message: `Ready to restore ${normalized.records.length} records, ${normalized.students.length} students, and ${normalized.activities.length} scheduled activities.`,
        };
      } catch {
        return { ok: false, message: 'Could not parse JSON backup file.' };
      }
    },
    []
  );

  const applyBackupData = useCallback(
    (data: AppBackupData) => {
      const normalized = normalizeState(data);
      if (!normalized) return;
      setRecords(normalized.records);
      setStudents(normalized.students);
      setActivities(normalized.activities);
      setPreferences(normalized.preferences);
      setSubmittedReports(normalized.submittedReports);
      setFeedback(normalized.feedback);
      showToast('Backup restored successfully.');
    },
    [showToast]
  );

  const clearAllData = useCallback(() => {
    const empty = createEmptyState();
    setRecords(empty.records);
    setStudents(empty.students);
    setActivities(empty.activities);
    setPreferences(empty.preferences);
    setSubmittedReports(empty.submittedReports);
    setTimer(empty.timer);
    setFeedback(empty.feedback);
    void idbDeleteCustomTone();
    configureAlarm({ customBlob: null, tone: 'bell', volume: 90 });
    showToast('All local data cleared.');
  }, [showToast]);

  return (
    <AppContext.Provider
      value={{
        view,
        setView,
        selectedCalendarDate,
        setSelectedCalendarDate,
        navigateToCalendarDate,
        focusedStudentId,
        setFocusedStudentId,
        openStudentProfile,
        detailsNavRequest,
        openDetailsBibleStudents,
        clearDetailsNavRequest,
        reportModalMonthKey,
        openSendReport,
        closeSendReport,
        records,
        addRecord,
        updateRecord,
        deleteRecord,
        students,
        addStudent,
        updateStudent,
        toggleArchiveStudent,
        deleteStudent,
        ignoreStudentInactivity,
        restoreStudentInactivityAlert,
        logStudentStudy,
        recordStudiesForStudents,
        syncRecordStudies,
        activities,
        addActivity,
        updateActivity,
        toggleActivityCompleted,
        deleteActivity,
        clearCompletedActivities,
        dueActivityReminder,
        dismissActivityReminder,
        snoozeActivityReminder,
        triggerTestReminder,
        notificationPermission,
        notificationPromptOpen,
        openNotificationPrompt,
        closeNotificationPrompt,
        requestPhoneNotifications,
        preferences,
        updatePreferences,
        updateNotifications,
        dismissReminder,
        dismissUnvisitedReminder,
        saveCustomAlarmTone,
        clearCustomAlarmTone,
        submittedReports,
        markReportSubmitted,
        markReportAlreadySent,
        timer,
        getElapsedSeconds,
        startTimer,
        pauseTimer,
        resumeTimer,
        extendTimer,
        dismissTimerAlert,
        stopTimer,
        feedback,
        submitFeedback,
        exportBackup,
        validateBackupJson,
        applyBackupData,
        clearAllData,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
