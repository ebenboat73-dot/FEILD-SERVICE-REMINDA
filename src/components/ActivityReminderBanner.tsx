import React from 'react';
import { BellRing, Check, Clock, MapPin, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDayLabel } from '../utils/dateUtils';

export const ActivityReminderBanner: React.FC = () => {
  const {
    dueActivityReminder,
    dismissActivityReminder,
    snoozeActivityReminder,
    toggleActivityCompleted,
    navigateToCalendarDate,
    showToast,
  } = useApp();

  if (!dueActivityReminder) return null;

  return (
    <div
      role="alertdialog"
      aria-label="Planned activity reminder"
      className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md rounded-xl bg-surface-container-lowest border-2 border-primary p-gutter-md shadow-lg flex flex-col gap-gutter-sm"
    >
      <div className="flex items-start justify-between gap-gutter-sm">
        <div className="flex items-start gap-gutter-sm min-w-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary-container text-on-primary-container shrink-0">
            <BellRing className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <p className="font-label text-label-sm text-on-primary-container">
              Planned Activity Reminder
            </p>
            <h2 className="font-title text-title-md text-on-surface truncate">
              {dueActivityReminder.title}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant flex items-center gap-1.5 tabular-nums mt-0.5">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>
                {formatRelativeDayLabel(dueActivityReminder.date)} · {dueActivityReminder.time}
              </span>
            </p>
            {dueActivityReminder.location && (
              <p className="font-label text-label-sm text-on-surface-variant flex items-center gap-1.5 mt-0.5 truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span>{dueActivityReminder.location}</span>
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={dismissActivityReminder}
          aria-label="Dismiss reminder"
          className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:bg-surface-container-low shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onClick={() => snoozeActivityReminder(dueActivityReminder.id, 10)}
          className="min-h-[38px] px-2.5 rounded-md bg-surface-container-low text-on-surface font-label text-label-sm hover:bg-surface-container transition-colors whitespace-nowrap"
        >
          Snooze 10m
        </button>
        <button
          type="button"
          onClick={() => {
            navigateToCalendarDate(dueActivityReminder.date);
            dismissActivityReminder();
          }}
          className="min-h-[38px] px-2.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap"
        >
          View
        </button>
        <button
          type="button"
          onClick={() => {
            if (!dueActivityReminder.id.startsWith('test-')) {
              toggleActivityCompleted(dueActivityReminder.id);
              showToast('Moved to completed schedules.');
            }
            dismissActivityReminder();
          }}
          className="inline-flex items-center justify-center gap-1 min-h-[38px] px-2.5 rounded-md bg-primary text-on-primary font-label text-label-sm hover:opacity-95 transition-opacity whitespace-nowrap"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Done</span>
        </button>
      </div>
    </div>
  );
};
