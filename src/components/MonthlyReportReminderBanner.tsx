import React, { useEffect, useState } from 'react';
import { BellRing, CheckCheck, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatMonthFull,
  formatMonthFullYear,
  getDueReportReminder,
  getTodayISO,
} from '../utils/dateUtils';

export const MonthlyReportReminderBanner: React.FC = () => {
  const {
    preferences,
    records,
    submittedReports,
    openSendReport,
    markReportAlreadySent,
    notificationPermission,
    requestPhoneNotifications,
  } = useApp();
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

  const dueReminder = getDueReportReminder(
    todayIso,
    submittedReports,
    records,
    preferences.trackingStartMonth
  );
  if (!dueReminder) {
    return null;
  }

  const monthFullYear = formatMonthFullYear(dueReminder.monthKey);
  const monthName = formatMonthFull(dueReminder.monthKey);

  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-30 w-full bg-tertiary-container border-b border-outline-variant shadow-sm"
    >
      <div className="w-full max-w-3xl mx-auto px-page-margin pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0">
            <BellRing className="w-5 h-5 text-on-tertiary-container mt-0.5 sm:mt-0 shrink-0" />
            <div className="min-w-0">
              <p className="font-title text-title-md text-on-tertiary-container leading-snug">
                {dueReminder.isOverdue
                  ? `Previous Month Report Due · ${monthFullYear}`
                  : `Monthly Report Reminder · ${monthName}`}
              </p>
              <p className="font-body text-body-md text-on-tertiary-container text-pretty">
                {dueReminder.isOverdue
                  ? `Your ${monthFullYear} report hasn't been sent yet. Send it now or mark it already sent.`
                  : dueReminder.daysLeft === 0
                    ? `Today is the last day of ${monthName}. Send your report or mark it already sent.`
                    : `${monthName} ends in ${dueReminder.daysLeft} day${dueReminder.daysLeft === 1 ? '' : 's'}. Send your report or mark it already sent.`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => markReportAlreadySent(dueReminder.monthKey)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-lowest text-on-surface font-label text-label-sm border border-outline-variant hover:bg-surface-container-low transition-colors whitespace-nowrap"
            >
              <CheckCheck className="w-3.5 h-3.5 text-positive" />
              <span>Already Sent</span>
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

        {notificationPermission === 'default' && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-on-tertiary-container/15">
            <span className="font-label text-label-sm text-on-tertiary-container/90">
              Want this reminder on your phone too?
            </span>
            <button
              type="button"
              onClick={() => void requestPhoneNotifications()}
              className="font-label text-label-sm text-primary hover:underline whitespace-nowrap shrink-0"
            >
              Allow phone alerts
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
