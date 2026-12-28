import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Mail,
  MessageSquare,
  Send,
  Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  calculateMonthlyMinutesAccounting,
  formatDurationHM,
  formatMonthFullYear,
  formatMonthShortYear,
  formatTimestampLabel,
  getBibleStudyStatsForRecords,
  getCategoryLabel,
  getCurrentMonthKey,
  shiftMonthKey,
} from '../utils/dateUtils';
import { Modal } from './Modal';

export const SendReportModal: React.FC = () => {
  const {
    reportModalMonthKey,
    closeSendReport,
    records,
    students,
    preferences,
    submittedReports,
    markReportSubmitted,
    showToast,
  } = useApp();

  const monthKey = reportModalMonthKey ?? getCurrentMonthKey();
  const existing = submittedReports[monthKey];

  const minuteAccounting = useMemo(
    () => calculateMonthlyMinutesAccounting(monthKey, records),
    [monthKey, records]
  );

  const monthSummary = useMemo(() => {
    const filtered = records.filter((r) => r.date.startsWith(monthKey));
    const studyStats = getBibleStudyStatsForRecords(filtered, students);
    const initialCalls = filtered.reduce((acc, r) => acc + r.initialCalls, 0);
    const returnVisits = filtered.reduce((acc, r) => acc + r.returnVisits, 0);
    return {
      initialCalls,
      returnVisits,
      bibleStudies: studyStats.uniquePeopleCount,
      totalStudySessions: studyStats.totalSessions,
    };
  }, [records, students, monthKey]);

  const [sharedInMinistry, setSharedInMinistry] = useState(true);
  const [includePersonalNotes, setIncludePersonalNotes] = useState(false);
  const [comments, setComments] = useState('');
  const [recipient, setRecipient] = useState('');

  useEffect(() => {
    if (!reportModalMonthKey) return;
    setSharedInMinistry(
      existing
        ? existing.sharedInMinistry
        : minuteAccounting.availableMinutes > 0 || monthSummary.bibleStudies > 0 || true
    );
    setComments(existing?.comments ?? '');
    setRecipient(existing?.recipient ?? '');
  }, [
    reportModalMonthKey,
    existing,
    minuteAccounting.availableMinutes,
    monthSummary.bibleStudies,
  ]);

  const categoryLabel = getCategoryLabel(preferences);
  const isPioneer = preferences.publisherCategory === 'Pioneer' || preferences.specialArrangements === 'Missionary (Field)';
  const monthLabel = formatMonthFullYear(monthKey);
  const nextMonthLabel = formatMonthShortYear(shiftMonthKey(monthKey, 1));
  const prevMonthLabel = formatMonthShortYear(shiftMonthKey(monthKey, -1));

  const reportText = useMemo(() => {
    const lines = [
      `Field Service Report — ${monthLabel}`,
      `Category: ${categoryLabel}`,
      `Shared in the ministry: ${sharedInMinistry ? 'Yes' : 'No'}`,
    ];
    if (isPioneer || minuteAccounting.reportedHours > 0) {
      lines.push(`Hours: ${minuteAccounting.reportedHours}`);
    }
    lines.push(`Bible Studies: ${monthSummary.bibleStudies}`);
    if (includePersonalNotes) {
      lines.push(`Initial Calls: ${monthSummary.initialCalls}`);
      lines.push(`Return Visits: ${monthSummary.returnVisits}`);
    }
    if (comments.trim()) {
      lines.push(`Comments: ${comments.trim()}`);
    }
    return lines.join('\n');
  }, [
    monthLabel,
    categoryLabel,
    sharedInMinistry,
    isPioneer,
    minuteAccounting.reportedHours,
    monthSummary,
    includePersonalNotes,
    comments,
  ]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reportText);
      showToast('Report copied to clipboard.');
    } catch {
      showToast('Could not copy automatically.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Field Service Report — ${monthLabel}`,
          text: reportText,
        });
        return;
      } catch {
        // User cancelled or share unavailable
        return;
      }
    }
    await handleCopy();
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([reportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `field-service-report-${monthKey}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Report downloaded.');
  };

  const handleMarkSent = () => {
    markReportSubmitted({
      monthKey,
      sharedInMinistry,
      totalMinutes: minuteAccounting.reportedHours * 60,
      rawMinutes: minuteAccounting.loggedMinutes,
      carriedInMinutes: minuteAccounting.carriedInMinutes,
      carriedOutMinutes: minuteAccounting.carriedOutMinutes,
      bibleStudies: monthSummary.bibleStudies,
      initialCalls: monthSummary.initialCalls,
      returnVisits: monthSummary.returnVisits,
      comments: comments.trim() || undefined,
      recipient: recipient.trim() || undefined,
    });
    closeSendReport();
  };

  const encodedText = encodeURIComponent(reportText);
  const encodedSubject = encodeURIComponent(`Field Service Report — ${monthLabel}`);
  const cleanRecipient = recipient.trim();
  const mailHref = `mailto:${cleanRecipient.includes('@') ? cleanRecipient : ''}?subject=${encodedSubject}&body=${encodedText}`;
  const smsHref = `sms:${!cleanRecipient.includes('@') ? cleanRecipient : ''}?body=${encodedText}`;
  const whatsappHref = `https://wa.me/${cleanRecipient.replace(/[^\d]/g, '')}?text=${encodedText}`;

  return (
    <Modal
      open={Boolean(reportModalMonthKey)}
      onClose={closeSendReport}
      title={`Send Report · ${monthLabel}`}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-gutter-md">
        {existing && (
          <div className="flex items-center gap-2 rounded-md bg-positive-container text-on-positive-container px-3 py-2 font-label text-label-md">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Sent on {formatTimestampLabel(existing.sentAt)}</span>
          </div>
        )}

        {/* Summary Card */}
        <div className="bg-surface-container-low rounded-md p-gutter-md flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-on-surface-variant">Category</span>
            <span className="font-label text-label-md text-secondary">{categoryLabel}</span>
          </div>
          <div className="grid grid-cols-2 gap-gutter-sm pt-1">
            <div>
              <span className="font-label text-label-sm text-on-surface-variant block">
                Hours (reported)
              </span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {minuteAccounting.reportedHours}
              </span>
            </div>
            <div>
              <span className="font-label text-label-sm text-on-surface-variant block">
                Bible Studies
              </span>
              <span className="font-headline text-headline-md text-secondary tabular-nums">
                {monthSummary.bibleStudies}
              </span>
            </div>
          </div>
          <div className="flex flex-col gap-1 pt-1.5 border-t border-outline-variant/60 font-label text-label-sm text-on-surface-variant tabular-nums">
            <span>
              Total time: {formatDurationHM(minuteAccounting.availableMinutes)}
              {minuteAccounting.carriedInMinutes > 0
                ? ` (includes ${minuteAccounting.carriedInMinutes}m from ${prevMonthLabel})`
                : ''}
            </span>
            {minuteAccounting.carriedOutMinutes > 0 && (
              <span className="text-on-tertiary-container">
                {minuteAccounting.carriedOutMinutes}m will carry over to {nextMonthLabel}
              </span>
            )}
            {monthSummary.totalStudySessions > monthSummary.bibleStudies && (
              <span>
                {monthSummary.bibleStudies}{' '}
                {monthSummary.bibleStudies === 1 ? 'person' : 'people'} counted (
                {monthSummary.totalStudySessions} study sessions logged)
              </span>
            )}
            {includePersonalNotes && (
              <span>
                {monthSummary.initialCalls} Initial calls · {monthSummary.returnVisits} Return visits
              </span>
            )}
          </div>
        </div>

        {/* Toggles */}
        <div className="flex flex-col gap-2">
          <label className="flex items-center justify-between gap-2 cursor-pointer py-1">
            <span className="font-body text-body-md text-on-surface">
              Shared in the ministry this month
            </span>
            <input
              type="checkbox"
              checked={sharedInMinistry}
              onChange={(e) => setSharedInMinistry(e.target.checked)}
              className="fs-checkbox w-5 h-5 rounded border-outline-variant"
            />
          </label>
          <label className="flex items-center justify-between gap-2 cursor-pointer py-1">
            <span className="font-body text-body-md text-on-surface">
              Include initial calls &amp; return visits
            </span>
            <input
              type="checkbox"
              checked={includePersonalNotes}
              onChange={(e) => setIncludePersonalNotes(e.target.checked)}
              className="fs-checkbox w-5 h-5 rounded border-outline-variant"
            />
          </label>
        </div>

        {/* Recipient & Comments */}
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">
            Recipient email or phone (optional)
          </span>
          <input
            type="text"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            placeholder="Group overseer email or phone"
            className="w-full min-h-[42px] px-3 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-on-surface">Comments (optional)</span>
          <textarea
            rows={2}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            placeholder="Optional remarks for your report"
            className="w-full px-3 py-2 rounded-md bg-surface-container-lowest border border-outline-variant font-body text-body-md"
          />
        </label>

        {/* Share / Send Channels */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={handleNativeShare}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-secondary text-on-secondary font-label text-label-md hover:opacity-95 transition-opacity"
          >
            <Share2 className="w-4 h-4" />
            <span>Share</span>
          </button>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-positive-container text-on-positive-container font-label text-label-md hover:opacity-90 transition-opacity"
          >
            <Send className="w-4 h-4" />
            <span>WhatsApp</span>
          </a>
          <a
            href={mailHref}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
          >
            <Mail className="w-4 h-4" />
            <span>Email</span>
          </a>
          <a
            href={smsHref}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
          >
            <MessageSquare className="w-4 h-4" />
            <span>SMS</span>
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
          >
            <Copy className="w-4 h-4" />
            <span>Copy</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadTxt}
            className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 rounded-md bg-surface-container-low text-on-surface font-label text-label-md hover:bg-surface-container transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Save .txt</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleMarkSent}
          className="w-full min-h-[48px] rounded-md bg-primary text-on-primary font-label text-label-lg hover:opacity-95 transition-opacity"
        >
          {existing ? 'Update Sent Report Status' : 'Mark Report as Sent'}
        </button>
      </div>
    </Modal>
  );
};
