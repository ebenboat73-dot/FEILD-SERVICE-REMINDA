import React, { useEffect, useState } from 'react';
import { BellRing, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatMonthFull, getDueReportReminder, getTodayISO } from '../utils/dateUtils';

export const MonthlyReportReminderBanner: React.FC = () => {
  const { preferences, submittedReports, openSendReport, setView } = useApp();
  const [todayIso, setTodayIso] = useState<string>(() => getTodayISO());

  useEffect(() => {
    const syncDate = () => {
      const next = getTodayISO();
      setTodayIso((prev) => (prev === next ? prev : next));
    };
    const interval = window.setInterval(syncDate, 60_000);
    window.addEventListener('focus', syncDate);
    document.addEventListener('visibilitychange', syncDate);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', syncDate);
      document.removeEventListener('visibilitychange', syncDate);
    };
  }, []);

  if (!preferences.notifications.monthlyReportReminders) {
    return null;
  }

  const dueReminder = getDueReportReminder(todayIso);
  if (!dueReminder) {
    return null;
  }

  // Stay visible at the top until the month's report is marked as sent
  const alreadySent = Boolean(submittedReports[dueReminder.monthKey]);
  if (alreadySent) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-30 w-full bg-tertiary-container border-b border-outline-variant shadow-sm"
    >
      <div className="w-full max-w-3xl mx-auto px-page-margin pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start sm:items-center gap-2.5 min-w-0">
          <BellRing className="w-5 h-5 text-on-tertiary-container mt-0.5 sm:mt-0 shrink-0" />
          <div className="min-w-0">
            <p className="font-title text-title-md text-on-tertiary-container leading-snug">
              Monthly Report Reminder
            </p>
            <p className="font-body text-body-md text-on-tertiary-container text-pretty">
              Today is the last day of {formatMonthFull(dueReminder.monthKey)}. Your report hasn&apos;t been sent yet.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setView('details')}
            className="px-3 py-1.5 rounded-md bg-surface-container-lowest text-on-surface font-label text-label-sm border border-outline-variant hover:bg-surface-container-low transition-colors whitespace-nowrap"
          >
            Review
          </button>
          <button
            type="button"
            onClick={() => openSendReport(dueReminder.monthKey)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-on-primary font-label text-label-sm hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Report</span>
          </button>
        </div>
      </div>
    </div>
  );
};
