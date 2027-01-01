import { ScheduledActivity } from '../types';
import { parseISODate, parseTimeString } from './dateUtils';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatICSDateLocal(date: Date): string {
  return (
    `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}${pad2(date.getMinutes())}00`
  );
}

function escapeICS(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Exports a scheduled activity as a standard .ics calendar event with a
 * native VALARM reminder so the user's phone Calendar app rings even if
 * the browser/PWA is completely closed.
 */
export function downloadActivityAsICS(
  activity: ScheduledActivity,
  defaultReminderMinutes: number
): boolean {
  const startParsed = parseTimeString(activity.time);
  if (!startParsed) return false;

  const startDate = parseISODate(activity.date);
  startDate.setHours(startParsed.hours, startParsed.minutes, 0, 0);

  let endDate = new Date(startDate.getTime() + 60 * 60 * 1000);
  if (activity.endTime) {
    const endParsed = parseTimeString(activity.endTime);
    if (endParsed) {
      const candidate = parseISODate(activity.date);
      candidate.setHours(endParsed.hours, endParsed.minutes, 0, 0);
      if (candidate.getTime() > startDate.getTime()) {
        endDate = candidate;
      }
    }
  }

  const reminderMins = Math.max(0, activity.reminderMinutes ?? defaultReminderMinutes);
  const triggerLine = reminderMins === 0 ? '-PT0M' : `-PT${reminderMins}M`;
  const uid = `${activity.id}@field-service-reminder`;
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Field Service Reminder//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatICSDateLocal(startDate)}`,
    `DTEND:${formatICSDateLocal(endDate)}`,
    `SUMMARY:${escapeICS(activity.title)}`,
  ];

  if (activity.location) {
    lines.push(`LOCATION:${escapeICS(activity.location)}`);
  }
  if (activity.notes) {
    lines.push(`DESCRIPTION:${escapeICS(activity.notes)}`);
  }
  if (activity.recurring === 'weekly') {
    lines.push('RRULE:FREQ=WEEKLY');
  }

  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICS(activity.title)}`,
    `TRIGGER:${triggerLine}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  );

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${activity.date}-${activity.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
