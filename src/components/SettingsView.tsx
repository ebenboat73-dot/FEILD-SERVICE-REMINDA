import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Bug,
  CalendarClock,
  ChevronRight,
  Download,
  Lightbulb,
  MessageSquareHeart,
  Music,
  Send,
  Square,
  Star,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AlarmToneId,
  AppBackupData,
  GoalPeriod,
  PioneerCategory,
  PublisherCategory,
  ReminderInterval,
  ReportingScheme,
  SpecialArrangement,
} from '../types';
import { getCategoryLabel, getCurrentMonthKey } from '../utils/dateUtils';
import {
  ALARM_TONE_OPTIONS,
  previewAlarmTone,
  requestNotificationPermission,
  setLiveAlarmVolume,
  stopAlarmSound,
} from '../utils/alarm';
import { Modal } from './Modal';
import { PWAInstallButton } from './PWAInstallButton';

type FeedbackKind = 'rate' | 'review' | 'feature' | 'problem';

const FEEDBACK_TITLES: Record<FeedbackKind, string> = {
  rate: 'Rate the application',
  review: 'Submit a review',
  feature: 'Suggest a feature',
  problem: 'Report a problem',
};

export const SettingsView: React.FC = () => {
  const {
    preferences,
    updatePreferences,
    updateNotifications,
    setView,
    openSendReport,
    exportBackup,
    validateBackupJson,
    applyBackupData,
    clearAllData,
    triggerTestReminder,
    saveCustomAlarmTone,
    clearCustomAlarmTone,
    submitFeedback,
    showToast,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toneInputRef = useRef<HTMLInputElement | null>(null);
  const [isPreviewingTone, setIsPreviewingTone] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<{
    data: AppBackupData;
    summary: string;
  } | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const [prefModal, setPrefModal] = useState<
    null | 'publisher' | 'pioneer' | 'special' | 'scheme' | 'goalPeriod'
  >(null);

  const [feedbackModal, setFeedbackModal] = useState<FeedbackKind | null>(null);
  const [rating, setRating] = useState(5);
  const [feedbackText, setFeedbackText] = useState('');

  const selectedTone: AlarmToneId = preferences.notifications.alarmTone ?? 'bell';
  const alarmVolume = preferences.notifications.alarmVolume ?? 90;
  const customToneName = preferences.notifications.customToneName ?? null;

  const volumePreviewTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (volumePreviewTimerRef.current !== null) {
        window.clearTimeout(volumePreviewTimerRef.current);
      }
      stopAlarmSound();
    };
  }, []);

  const triggerPreview = (tone: AlarmToneId, volume: number) => {
    setIsPreviewingTone(true);
    previewAlarmTone(tone, volume, () => setIsPreviewingTone(false));
  };

  const handleToneFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const saved = await saveCustomAlarmTone(file);
    if (saved) {
      triggerPreview('custom', alarmVolume);
    }
  };

  const handleVolumeChange = (nextVolume: number) => {
    setLiveAlarmVolume(nextVolume);
    updateNotifications({ alarmVolume: nextVolume });
    if (volumePreviewTimerRef.current !== null) {
      window.clearTimeout(volumePreviewTimerRef.current);
    }
    if (nextVolume <= 0) {
      stopAlarmSound();
      setIsPreviewingTone(false);
      return;
    }
    volumePreviewTimerRef.current = window.setTimeout(() => {
      triggerPreview(selectedTone, nextVolume);
    }, 180);
  };

  const handlePreviewToggle = () => {
    if (isPreviewingTone) {
      stopAlarmSound();
      setIsPreviewingTone(false);
      return;
    }
    triggerPreview(selectedTone, alarmVolume);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = validateBackupJson(String(reader.result ?? ''));
      if (!result.ok || !result.data) {
        setBackupError(result.message);
        setPendingBackup(null);
      } else {
        setBackupError(null);
        setPendingBackup({ data: result.data, summary: result.message });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleEnableNotifications = async () => {
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      showToast('Browser reminders enabled.');
    } else if (perm === 'unsupported') {
      showToast('Browser notifications are not supported here.');
    } else {
      showToast('Notification permission was not granted.');
    }
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackModal) return;
    submitFeedback({
      type: feedbackModal,
      rating: feedbackModal === 'rate' ? rating : undefined,
      message: feedbackText.trim() || `${rating} out of 5 stars`,
    });
    setFeedbackText('');
    setFeedbackModal(null);
    showToast('Thank you for sharing your feedback!');
  };

  return (
    <>
      <header>
        <h1 className="font-headline text-headline-md text-on-surface">Settings</h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Preferences, goals, reports, backups, and reminders
        </p>
      </header>

      {/* A. Ministry Preferences & Goals */}
      <section aria-labelledby="pref-heading" className="flex flex-col gap-gutter-xs">
        <h2 id="pref-heading" className="font-label text-label-md text-on-surface-variant px-1">
          Ministry Preferences &amp; Goals
        </h2>
        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          <li>
            <button
              type="button"
              onClick={() => setPrefModal('publisher')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <span className="font-body text-body-md text-on-surface">Publisher category</span>
              <span className="font-label text-label-md text-secondary">
                {getCategoryLabel(preferences)}
              </span>
            </button>
          </li>
          {preferences.publisherCategory === 'Pioneer' && (
            <li>
              <button
                type="button"
                onClick={() => setPrefModal('pioneer')}
                className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
              >
                <span className="font-body text-body-md text-on-surface">Pioneer category</span>
                <span className="font-label text-label-md text-secondary">
                  {preferences.pioneerCategory}
                </span>
              </button>
            </li>
          )}
          <li>
            <button
              type="button"
              onClick={() => setPrefModal('special')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <span className="font-body text-body-md text-on-surface">
                Special-field arrangements
              </span>
              <span className="font-label text-label-md text-on-surface-variant">
                {preferences.specialArrangements}
              </span>
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setPrefModal('goalPeriod')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <span className="font-body text-body-md text-on-surface">Goal tracking period</span>
              <span className="font-label text-label-md text-secondary">
                {preferences.goalPeriod === 'yearly' ? 'Yearly (Service Year)' : 'Monthly'}
              </span>
            </button>
          </li>
          {preferences.publisherCategory === 'Publisher' && (
            <li className="px-gutter-md py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="font-body text-body-md text-on-surface">
                Personal goal (optional)
              </span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
                  <input
                    type="number"
                    min={0}
                    value={preferences.customMonthlyGoal}
                    onChange={(e) =>
                      updatePreferences({
                        customMonthlyGoal: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-16 min-h-[36px] px-2 rounded-md border border-outline-variant bg-surface-container-low text-on-surface tabular-nums text-center"
                  />
                  <span>/mo</span>
                </label>
                <label className="flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
                  <input
                    type="number"
                    min={0}
                    value={preferences.customYearlyGoal}
                    onChange={(e) =>
                      updatePreferences({
                        customYearlyGoal: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-20 min-h-[36px] px-2 rounded-md border border-outline-variant bg-surface-container-low text-on-surface tabular-nums text-center"
                  />
                  <span>/yr</span>
                </label>
              </div>
            </li>
          )}
          <li className="px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
            <div>
              <span className="font-body text-body-md text-on-surface block">
                Carry forward unaccomplished hours
              </span>
              <span className="font-label text-label-sm text-on-surface-variant block">
                Add remaining monthly hours to the next month&apos;s goal
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.carryForwardUnaccomplished}
              onChange={(e) =>
                updatePreferences({ carryForwardUnaccomplished: e.target.checked })
              }
              aria-label="Carry forward unaccomplished hours"
              className="fs-checkbox w-5 h-5 rounded border-outline-variant shrink-0"
            />
          </li>
          <li>
            <button
              type="button"
              onClick={() => setPrefModal('scheme')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <span className="font-body text-body-md text-on-surface">Reporting scheme</span>
              <span className="font-label text-label-md text-secondary">
                {preferences.reportingScheme}
              </span>
            </button>
          </li>
        </ul>
      </section>

      {/* B. Reports, Bible Students & Schedules */}
      <section aria-labelledby="mgmt-heading" className="flex flex-col gap-gutter-xs">
        <h2 id="mgmt-heading" className="font-label text-label-md text-on-surface-variant px-1">
          Reports, Students &amp; App
        </h2>
        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          <li>
            <button
              type="button"
              onClick={() => openSendReport(getCurrentMonthKey())}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <Send className="w-5 h-5 text-primary shrink-0" />
                <span className="font-body text-body-md text-on-surface">
                  Send Monthly Report
                </span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setView('students')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <BookOpen className="w-5 h-5 text-secondary shrink-0" />
                <span className="font-body text-body-md text-on-surface">
                  Manage Bible students
                </span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setView('calendar')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <CalendarClock className="w-5 h-5 text-secondary shrink-0" />
                <span className="font-body text-body-md text-on-surface">
                  Manage scheduled activities
                </span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
          <li>
            <PWAInstallButton variant="row" />
          </li>
        </ul>
      </section>

      {/* D. Data Management */}
      <section aria-labelledby="data-heading" className="flex flex-col gap-gutter-xs">
        <h2 id="data-heading" className="font-label text-label-md text-on-surface-variant px-1">
          Data Management
        </h2>
        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          <li>
            <button
              type="button"
              onClick={exportBackup}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <Download className="w-5 h-5 text-secondary shrink-0" />
                <span className="font-body text-body-md text-on-surface">Export Backup</span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <Upload className="w-5 h-5 text-secondary shrink-0" />
                <span className="font-body text-body-md text-on-surface">Import Backup</span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleFileChange}
            />
          </li>
          <li>
            <button
              type="button"
              onClick={() => setClearConfirmOpen(true)}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-error-container/40 transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <Trash2 className="w-5 h-5 text-error shrink-0" />
                <span className="font-body text-body-md text-error">Clear all local data</span>
              </div>
              <ChevronRight className="w-5 h-5 text-error/70 shrink-0" />
            </button>
          </li>
        </ul>
        {backupError && (
          <p className="font-label text-label-sm text-error px-1 pt-1">{backupError}</p>
        )}
        <p className="font-label text-label-sm text-on-surface-variant px-1 pt-1">
          Each device stores its own records privately and offline. Clearing browser data or
          uninstalling may remove records if no backup has been exported.
        </p>
      </section>

      {/* E. Notifications */}
      <section aria-labelledby="notif-heading" className="flex flex-col gap-gutter-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 id="notif-heading" className="font-label text-label-md text-on-surface-variant">
            Notifications
          </h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={triggerTestReminder}
              className="font-label text-label-sm text-primary hover:underline"
            >
              Test reminder
            </button>
            <button
              type="button"
              onClick={handleEnableNotifications}
              className="font-label text-label-sm text-secondary hover:underline"
            >
              Enable device alerts
            </button>
          </div>
        </div>
        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          <li className="px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-on-surface">Ministry reminders</span>
            <input
              type="checkbox"
              checked={preferences.notifications.ministryReminders}
              onChange={(e) => updateNotifications({ ministryReminders: e.target.checked })}
              aria-label="Ministry reminders"
              className="fs-checkbox w-5 h-5 rounded border-outline-variant"
            />
          </li>
          <li className="px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-on-surface">Bible study reminders</span>
            <input
              type="checkbox"
              checked={preferences.notifications.bibleStudyReminders}
              onChange={(e) => updateNotifications({ bibleStudyReminders: e.target.checked })}
              aria-label="Bible study reminders"
              className="fs-checkbox w-5 h-5 rounded border-outline-variant"
            />
          </li>
          <li className="px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
            <div>
              <span className="font-body text-body-md text-on-surface block">
                Monthly report reminder
              </span>
              <span className="font-label text-label-sm text-on-surface-variant block">
                Shows on the last day of the month and stays at the top until sent
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.notifications.monthlyReportReminders}
              onChange={(e) => updateNotifications({ monthlyReportReminders: e.target.checked })}
              aria-label="Monthly report reminder"
              className="fs-checkbox w-5 h-5 rounded border-outline-variant shrink-0"
            />
          </li>
          <li className="px-gutter-md py-3 flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-md text-on-surface">Default reminder timing</span>
            <select
              value={preferences.notifications.defaultReminderMinutes}
              onChange={(e) =>
                updateNotifications({
                  defaultReminderMinutes: Number(e.target.value) as ReminderInterval,
                })
              }
              aria-label="Default reminder timing"
              className="rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-md py-1 pl-2.5 pr-6"
            >
              <option value={0}>At time</option>
              <option value={15}>15 min before</option>
              <option value={30}>30 min before</option>
              <option value={60}>1 hour before</option>
            </select>
          </li>
          <li className="px-gutter-md py-3.5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-secondary shrink-0" />
                <span className="font-body text-body-md text-on-surface">Alarm tone</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedTone}
                  onChange={(e) => {
                    const nextTone = e.target.value as AlarmToneId;
                    updateNotifications({ alarmTone: nextTone });
                    if (alarmVolume > 0) {
                      triggerPreview(nextTone, alarmVolume);
                    }
                  }}
                  aria-label="Alarm tone"
                  className="rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-md py-1 pl-2.5 pr-6 max-w-[190px]"
                >
                  {ALARM_TONE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                  {customToneName && (
                    <option value="custom">Device: {customToneName}</option>
                  )}
                </select>
                <button
                  type="button"
                  onClick={handlePreviewToggle}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-secondary-container text-on-secondary-container font-label text-label-sm hover:opacity-90 transition-opacity shrink-0"
                >
                  {isPreviewingTone ? (
                    <>
                      <Square className="w-3 h-3 fill-current" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Test</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Volume slider */}
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Alarm volume
                </span>
                <span className="font-label text-label-sm text-on-surface tabular-nums">
                  {alarmVolume}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={alarmVolume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Alarm volume"
                className="w-full accent-secondary cursor-pointer"
              />
            </label>

            {/* Choose audio file from device */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => toneInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-outline-variant bg-surface-container-low text-on-surface font-label text-label-sm hover:bg-surface-container transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-secondary" />
                <span>
                  {customToneName ? 'Change device tone' : 'Choose audio from device'}
                </span>
              </button>
              {customToneName && (
                <button
                  type="button"
                  onClick={() => void clearCustomAlarmTone()}
                  className="font-label text-label-sm text-error hover:underline"
                >
                  Remove custom tone
                </button>
              )}
              <input
                ref={toneInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg"
                className="hidden"
                onChange={(e) => void handleToneFileChange(e)}
              />
            </div>

            <p className="font-label text-label-sm text-on-surface-variant">
              Browsers cannot open the phone&apos;s locked built-in ringtone list directly, so you
              can pick one of the loud tones above or choose any audio/ringtone file saved on your
              device. Make sure your device media volume is turned up.
            </p>
          </li>
        </ul>
      </section>

      {/* F. Feedback */}
      <section aria-labelledby="feedback-heading" className="flex flex-col gap-gutter-xs">
        <h2 id="feedback-heading" className="font-label text-label-md text-on-surface-variant px-1">
          Feedback
        </h2>
        <ul className="bg-surface-container-lowest border border-outline-variant rounded-lg divide-y divide-outline-variant shadow-sm">
          <li>
            <button
              type="button"
              onClick={() => setFeedbackModal('rate')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <Star className="w-5 h-5 text-primary shrink-0" />
                <span className="font-body text-body-md text-on-surface">Rate the application</span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setFeedbackModal('review')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <MessageSquareHeart className="w-5 h-5 text-secondary shrink-0" />
                <span className="font-body text-body-md text-on-surface">Submit a review</span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setFeedbackModal('feature')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <Lightbulb className="w-5 h-5 text-secondary shrink-0" />
                <span className="font-body text-body-md text-on-surface">Suggest a feature</span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={() => setFeedbackModal('problem')}
              className="w-full px-gutter-md py-3.5 flex items-center justify-between gap-gutter-sm hover:bg-surface-container-low transition-colors text-left"
            >
              <div className="flex items-center gap-gutter-sm">
                <Bug className="w-5 h-5 text-on-surface-variant shrink-0" />
                <span className="font-body text-body-md text-on-surface">Report a problem</span>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" />
            </button>
          </li>
        </ul>
      </section>

      {/* Preference Selection Modal */}
      <Modal
        open={Boolean(prefModal)}
        onClose={() => setPrefModal(null)}
        title={
          prefModal === 'publisher'
            ? 'Publisher Category'
            : prefModal === 'pioneer'
              ? 'Pioneer Category'
              : prefModal === 'special'
                ? 'Special-field Arrangements'
                : prefModal === 'goalPeriod'
                  ? 'Goal Tracking Period'
                  : 'Reporting Scheme'
        }
        maxWidthClass="max-w-sm"
      >
        <div className="flex flex-col gap-2">
          {prefModal === 'publisher' &&
            (['Publisher', 'Pioneer'] as PublisherCategory[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  updatePreferences({ publisherCategory: opt });
                  setPrefModal(null);
                }}
                className={`w-full text-left min-h-[44px] px-4 rounded-md font-label text-label-lg border transition-colors ${
                  preferences.publisherCategory === opt
                    ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {opt}
              </button>
            ))}

          {prefModal === 'pioneer' &&
            (
              [
                { id: 'Auxiliary (15 hrs)', meta: '180 hrs/yr' },
                { id: 'Auxiliary (30 hrs)', meta: '360 hrs/yr' },
                { id: 'Regular (50 hrs)', meta: '600 hrs/yr' },
                { id: 'Special (130 hrs)', meta: '1,560 hrs/yr' },
              ] as { id: PioneerCategory; meta: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updatePreferences({ pioneerCategory: opt.id });
                  setPrefModal(null);
                }}
                className={`w-full text-left min-h-[46px] px-4 rounded-md font-label text-label-md border flex items-center justify-between transition-colors ${
                  preferences.pioneerCategory === opt.id
                    ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <span>{opt.id}</span>
                <span className="font-label text-label-sm opacity-80 tabular-nums">{opt.meta}</span>
              </button>
            ))}

          {prefModal === 'special' &&
            (
              [
                'None',
                'Missionary (Field)',
                'Language Group',
                'Public Witnessing',
                'Remote',
              ] as SpecialArrangement[]
            ).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  updatePreferences({ specialArrangements: opt });
                  setPrefModal(null);
                }}
                className={`w-full text-left min-h-[44px] px-4 rounded-md font-label text-label-lg border transition-colors ${
                  preferences.specialArrangements === opt
                    ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {opt}
              </button>
            ))}

          {prefModal === 'goalPeriod' &&
            (
              [
                { id: 'monthly', label: 'Monthly goal (with carry-forward)' },
                { id: 'yearly', label: 'Yearly goal (Service Year Sep–Aug)' },
              ] as { id: GoalPeriod; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  updatePreferences({ goalPeriod: opt.id });
                  setPrefModal(null);
                }}
                className={`w-full text-left min-h-[44px] px-4 rounded-md font-label text-label-md border transition-colors ${
                  preferences.goalPeriod === opt.id
                    ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {opt.label}
              </button>
            ))}

          {prefModal === 'scheme' &&
            (['Standard Monthly', 'Service Year View'] as ReportingScheme[]).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  updatePreferences({ reportingScheme: opt });
                  setPrefModal(null);
                }}
                className={`w-full text-left min-h-[44px] px-4 rounded-md font-label text-label-lg border transition-colors ${
                  preferences.reportingScheme === opt
                    ? 'border-2 border-secondary bg-secondary-container text-on-secondary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {opt}
              </button>
            ))}
        </div>
      </Modal>

      {/* Import Backup Confirmation Modal */}
      <Modal
        open={Boolean(pendingBackup)}
        onClose={() => setPendingBackup(null)}
        title="Restore Backup?"
        maxWidthClass="max-w-sm"
        role="alertdialog"
      >
        <p className="font-body text-body-md text-on-surface-variant mb-gutter-md">
          {pendingBackup?.summary} Restoring this backup will replace your current local data.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPendingBackup(null)}
            className="flex-1 min-h-[44px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              if (pendingBackup) {
                applyBackupData(pendingBackup.data);
                setPendingBackup(null);
              }
            }}
            className="flex-1 min-h-[44px] rounded-md bg-primary text-on-primary font-label text-label-md"
          >
            Restore Data
          </button>
        </div>
      </Modal>

      {/* Clear All Local Data Confirmation Modal */}
      <Modal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="Clear All Local Data?"
        maxWidthClass="max-w-sm"
        role="alertdialog"
      >
        <p className="font-body text-body-md text-on-surface-variant mb-gutter-md">
          This removes all ministry records, Bible students, scheduled activities, and report
          history stored on this device. Consider exporting a backup first.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setClearConfirmOpen(false)}
            className="flex-1 min-h-[44px] rounded-md bg-surface-container-low text-on-surface font-label text-label-md"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              clearAllData();
              setClearConfirmOpen(false);
            }}
            className="flex-1 min-h-[44px] rounded-md bg-error text-on-error font-label text-label-md"
          >
            Clear Data
          </button>
        </div>
      </Modal>

      {/* Feedback Modal */}
      <Modal
        open={Boolean(feedbackModal)}
        onClose={() => setFeedbackModal(null)}
        title={feedbackModal ? FEEDBACK_TITLES[feedbackModal] : 'Feedback'}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSubmitFeedback} className="flex flex-col gap-gutter-md">
          {feedbackModal === 'rate' && (
            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  type="button"
                  aria-label={`Rate ${num} star${num === 1 ? '' : 's'}`}
                  onClick={() => setRating(num)}
                  className="p-1.5 rounded-md hover:bg-surface-container-low transition-colors"
                >
                  <Star
                    className={`w-7 h-7 ${
                      num <= rating ? 'fill-primary text-primary' : 'text-outline-variant'
                    }`}
                  />
                </button>
              ))}
            </div>
          )}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface">
              {feedbackModal === 'rate' ? 'Notes (optional)' : 'Your message'}
            </span>
            <textarea
              rows={3}
              required={feedbackModal !== 'rate'}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Share your experience or suggestion..."
              className="w-full px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
          >
            Send Feedback
          </button>
        </form>
      </Modal>
    </>
  );
};
