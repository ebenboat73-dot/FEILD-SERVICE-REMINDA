export type AppView = 'home' | 'details' | 'calendar' | 'students' | 'settings' | 'timer';

export type ActivityType = 'ministry' | 'study' | 'visit';

export type PublisherCategory = 'Publisher' | 'Pioneer';

export type PioneerCategory =
  | 'Auxiliary (15 hrs)'
  | 'Auxiliary (30 hrs)'
  | 'Regular (50 hrs)'
  | 'Special (130 hrs)';

export type SpecialArrangement =
  | 'None'
  | 'Missionary (Field)'
  | 'Language Group'
  | 'Public Witnessing'
  | 'Remote';

export type ReportingScheme = 'Standard Monthly' | 'Service Year View';

export type GoalPeriod = 'monthly' | 'yearly';

export type ReminderInterval = 0 | 15 | 30 | 60;

export interface MinistryRecord {
  id: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  initialCalls: number;
  returnVisits: number;
  bibleStudies: number;
  studentIds?: string[];
  notes?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface StudyHistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  notes?: string;
  recordId?: string;
}

export interface BibleStudent {
  id: string;
  name: string;
  contact: string;
  location: string;
  notes: string;
  dateAdded: string; // YYYY-MM-DD
  archived?: boolean;
  studiesRecorded: number;
  lastStudyLabel?: string;
  nextStudyLabel?: string;
  studyHistory: StudyHistoryEntry[];
  inactivityIgnoredAt?: string; // YYYY-MM-DD when user chose to ignore red/blinking alert & keep student
  autoDeleteNotifiedAt?: string; // YYYY-MM-DD when user was first shown the 6-month auto-delete notice
}

export interface ScheduledActivity {
  id: string;
  date: string; // YYYY-MM-DD
  time: string;
  endTime?: string;
  title: string;
  type: ActivityType;
  studentId?: string;
  location?: string;
  notes?: string;
  reminderMinutes?: ReminderInterval;
  recurring?: 'none' | 'weekly';
  completed?: boolean;
}

export type AlarmToneId =
  | 'bell'
  | 'digital'
  | 'chime'
  | 'radar'
  | 'melody'
  | 'urgent'
  | 'custom';

export interface NotificationSettings {
  ministryReminders: boolean;
  bibleStudyReminders: boolean;
  monthlyReportReminders: boolean;
  defaultReminderMinutes: ReminderInterval;
  alarmTone?: AlarmToneId;
  alarmVolume?: number; // 0..100
  customToneName?: string | null;
}

export interface SubmittedReport {
  monthKey: string; // YYYY-MM
  sentAt: string; // ISO string
  sharedInMinistry: boolean;
  totalMinutes: number; // whole hours * 60 reported
  rawMinutes?: number; // minutes logged in this month before rollover
  carriedInMinutes?: number;
  carriedOutMinutes?: number;
  bibleStudies: number; // unique people studied with in the month
  initialCalls: number;
  returnVisits: number;
  comments?: string;
  recipient?: string;
}

export interface UserPreferences {
  publisherCategory: PublisherCategory;
  pioneerCategory: PioneerCategory;
  specialArrangements: SpecialArrangement;
  reportingScheme: ReportingScheme;
  goalPeriod: GoalPeriod;
  carryForwardUnaccomplished: boolean;
  customMonthlyGoal: number; // optional personal goal for Publishers (0 = no hour goal)
  customYearlyGoal: number; // optional personal yearly goal for Publishers (0 = no hour goal)
  trackingStartMonth: string; // YYYY-MM when user started on this device
  notifications: NotificationSettings;
  dismissedReminderMonth: string | null; // YYYY-MM
  dismissedUnvisitedReminderMonth?: string | null; // YYYY-MM
}

export interface ActiveTimerState {
  isActive: boolean;
  isPaused: boolean;
  plannedDurationMinutes: number;
  elapsedBeforePauseSeconds: number;
  startedAtMs: number | null;
  alertDismissedForMinutes: number | null;
}

export interface FeedbackEntry {
  id: string;
  type: 'rate' | 'review' | 'feature' | 'problem';
  rating?: number;
  message: string;
  createdAt: string;
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  records: MinistryRecord[];
  students: BibleStudent[];
  activities: ScheduledActivity[];
  preferences: UserPreferences;
  submittedReports?: Record<string, SubmittedReport>;
  feedback?: FeedbackEntry[];
}
