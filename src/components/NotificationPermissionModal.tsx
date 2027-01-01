import React from 'react';
import { BellOff, BellRing, CalendarPlus, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Modal } from './Modal';

export const NotificationPermissionModal: React.FC = () => {
  const {
    notificationPermission,
    notificationPromptOpen,
    closeNotificationPrompt,
    requestPhoneNotifications,
  } = useApp();

  const isDenied = notificationPermission === 'denied';
  const isUnsupported = notificationPermission === 'unsupported';

  return (
    <Modal
      open={notificationPromptOpen}
      onClose={closeNotificationPrompt}
      title={
        isDenied
          ? 'Notifications Blocked'
          : isUnsupported
            ? 'Phone Notifications Unavailable'
            : 'Allow Phone Notifications?'
      }
      icon={
        isDenied ? (
          <BellOff className="w-6 h-6 text-error shrink-0" />
        ) : isUnsupported ? (
          <ShieldAlert className="w-6 h-6 text-on-surface-variant shrink-0" />
        ) : (
          <BellRing className="w-6 h-6 text-primary shrink-0" />
        )
      }
      maxWidthClass="max-w-sm"
    >
      <div className="flex flex-col gap-gutter-md">
        {isDenied ? (
          <>
            <p className="font-body text-body-md text-on-surface-variant">
              Notifications are currently blocked for this app. To receive reminders on your phone
              instead of only inside the app, allow notifications in your browser or phone site
              settings.
            </p>
            <ol className="list-decimal list-inside font-body text-body-sm text-on-surface-variant flex flex-col gap-1.5 bg-surface-container-low rounded-md p-3 border border-outline-variant">
              <li>Open your browser&apos;s site settings or lock icon in the address bar.</li>
              <li>Find <strong>Notifications</strong> and change it to <strong>Allow</strong>.</li>
              <li>Return to this app so reminders can reach your phone.</li>
            </ol>
            <button
              type="button"
              onClick={closeNotificationPrompt}
              className="w-full min-h-[46px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              Got It
            </button>
          </>
        ) : isUnsupported ? (
          <>
            <p className="font-body text-body-md text-on-surface-variant">
              This browser does not support system notifications. Use the{' '}
              <strong>Save to Phone Calendar</strong> button on any scheduled activity so your
              phone&apos;s built-in calendar rings on time.
            </p>
            <button
              type="button"
              onClick={closeNotificationPrompt}
              className="w-full min-h-[46px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
            >
              Okay
            </button>
          </>
        ) : (
          <>
            <p className="font-body text-body-md text-on-surface-variant">
              Get reminders for your planned ministry and Bible studies right on your phone, not
              just when you are looking inside the app.
            </p>
            <div className="flex items-start gap-2.5 bg-surface-container-low rounded-md p-3 border border-outline-variant">
              <CalendarPlus className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
              <p className="font-label text-label-sm text-on-surface-variant">
                Tip: If you completely close the app, phones can pause web reminders. You can also
                save any scheduled event to your phone&apos;s Calendar app for a guaranteed alarm.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => void requestPhoneNotifications()}
                className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity inline-flex items-center justify-center gap-2"
              >
                <BellRing className="w-4 h-4" />
                <span>Allow Phone Notifications</span>
              </button>
              <button
                type="button"
                onClick={closeNotificationPrompt}
                className="w-full min-h-[42px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
              >
                Not Now
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
};
