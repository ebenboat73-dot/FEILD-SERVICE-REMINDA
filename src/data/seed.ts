import {
  BibleStudent,
  MinistryRecord,
  ScheduledActivity,
  UserPreferences,
} from '../types';
import { getCurrentMonthKey } from '../utils/dateUtils';

export function createDefaultPreferences(): UserPreferences {
  return {
    publisherCategory: 'Publisher',
    pioneerCategory: 'Regular (50 hrs)',
    specialArrangements: 'None',
    reportingScheme: 'Standard Monthly',
    goalPeriod: 'monthly',
    carryForwardUnaccomplished: true,
    customMonthlyGoal: 0,
    customYearlyGoal: 0,
    trackingStartMonth: getCurrentMonthKey(),
    notifications: {
      ministryReminders: true,
      bibleStudyReminders: true,
      monthlyReportReminders: true,
      defaultReminderMinutes: 30,
      alarmTone: 'bell',
      alarmVolume: 90,
      customToneName: null,
    },
    dismissedReminderMonth: null,
  };
}

// Fresh devices always start completely empty — users add their own data.
export const EMPTY_RECORDS: MinistryRecord[] = [];
export const EMPTY_STUDENTS: BibleStudent[] = [];
export const EMPTY_ACTIVITIES: ScheduledActivity[] = [];
