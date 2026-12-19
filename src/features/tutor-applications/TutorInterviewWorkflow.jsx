import { useEffect, useState } from 'react';

function toLocalDateTimeInput(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function formatLocalDateTimeInput(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}

function toDateTimeOffset(value) {
  const offsetMinutes = -new Date(value).getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absoluteOffset = Math.abs(offsetMinutes);
  const hours = String(Math.floor(absoluteOffset / 60)).padStart(2, '0');
  const minutes = String(absoluteOffset % 60).padStart(2, '0');
  return `${value}:00${sign}${hours}:${minutes}`;
}

function formatInterviewTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Time unavailable' : date.toLocaleString();
}

export default function TutorInterviewWorkflow({
  application,
  onClose,
  onInterview,
  onResendInvitation,
}) {
  const [interviewAt, setInterviewAt] = useState(() => toLocalDateTimeInput(application.interviewAt));
  const [minimumInterviewAt, setMinimumInterviewAt] = useState('');
  const [savedInterviewAt, setSavedInterviewAt] = useState(application.interviewAt || '');
  const [meetingUrl, setMeetingUrl] = useState(application.interviewMeetingLinkUrl || '');
  const [busy, setBusy] = useState(false);
  const [deliveryOverride, setDeliveryOverride] = useState(null);
  const [requestError, setRequestError] = useState('');
  const invitationStatus = application.interviewInvitationStatus;
  const overrideMatches =
    deliveryOverride &&
    (invitationStatus === deliveryOverride.baseStatus ||
     invitationStatus === deliveryOverride.targetStatus);
  const deliveryProcessing = overrideMatches
    ? deliveryOverride.processing
    : invitationStatus === 'Pending';
  const emailSent = overrideMatches
    ? deliveryOverride.emailSent
    : invitationStatus === 'Sent' ||
        application.interviewInvitationSentAtUtc
      ? true
      : invitationStatus === 'Failed'
        ? false
        : null;
  const error = requestError ||
    (invitationStatus === 'Failed'
      ? application.interviewInvitationError ||
        'The interview invitation email could not be sent.'
      : '');

  useEffect(() => {
    const updateMinimumInterviewAt = () => {
      setMinimumInterviewAt(formatLocalDateTimeInput(
        new Date(Date.now() + 72 * 60 * 60 * 1000 + 5 * 60 * 1000)
      ));
    };
    updateMinimumInterviewAt();
    const timer = window.setInterval(updateMinimumInterviewAt, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const saveInterview = async (event) => {
    event.preventDefault();
    setRequestError('');
    setBusy(true);
    try {
      const selectedTime = new Date(interviewAt);
      if (!interviewAt || Number.isNaN(selectedTime.getTime()) ||
          selectedTime.getTime() < Date.now() + 72 * 60 * 60 * 1000) {
        throw new Error('Choose an interview time at least 3 days from now.');
      }

      const result = await onInterview(application.id, toDateTimeOffset(interviewAt));
      if (!result?.application) {
        throw new Error('The interview schedule was not returned. Refresh and try again.');
      }
      setSavedInterviewAt(result.application.interviewAt || interviewAt);
      setMeetingUrl(result.application.interviewMeetingLinkUrl || '');
      if (result.processing || result.application.interviewInvitationStatus === 'Pending') {
        setDeliveryOverride({
          baseStatus: application.interviewInvitationStatus,
          targetStatus: 'Pending',
          processing: true,
          emailSent: null,
        });
        setRequestError('');
        return;
      }

      setDeliveryOverride({
        baseStatus: application.interviewInvitationStatus,
        targetStatus: result.application.interviewInvitationStatus,
        processing: false,
        emailSent: result.emailSent === true,
      });
      if (result.emailError) {
        setRequestError(
          `Interview scheduled, but the invitation email was not sent: ${result.emailError}`
        );
      } else if (result.notificationWarning) {
        setRequestError(result.notificationWarning);
      }
    } catch (requestError) {
      setRequestError(requestError.message || 'The interview could not be scheduled.');
    } finally {
      setBusy(false);
    }
  };

  const retryInvitation = async () => {
    setRequestError('');
    setBusy(true);
    try {
      const result = await onResendInvitation(application.id);
      if (!result?.application) {
        throw new Error('The saved interview schedule could not be loaded. Refresh and try again.');
      }
      setSavedInterviewAt(result.application.interviewAt || savedInterviewAt);
      setMeetingUrl(result.application.interviewMeetingLinkUrl || meetingUrl);
      if (result.processing || result.application.interviewInvitationStatus === 'Pending') {
        setDeliveryOverride({
          baseStatus: application.interviewInvitationStatus,
          targetStatus: 'Pending',
          processing: true,
          emailSent: null,
        });
        setRequestError('');
        return;
      }

      setDeliveryOverride({
        baseStatus: application.interviewInvitationStatus,
        targetStatus: result.application.interviewInvitationStatus,
        processing: false,
        emailSent: result.emailSent === true,
      });
      if (result.emailError) setRequestError(result.emailError);
      else if (result.notificationWarning) setRequestError(result.notificationWarning);
    } catch (requestError) {
      setRequestError(
        requestError.message || 'The interview invitation could not be sent.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tutor-review-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section className="tutor-review-modal tutor-assessment-modal" role="dialog" aria-modal="true" aria-labelledby="tutor-interview-title">
        <header className="tutor-review-modal-header">
          <div>
            <p className="tutor-review-eyebrow">Interview review · {application.division}</p>
            <h2 id="tutor-interview-title">{application.applicantName}</h2>
            <span>{application.email} · {(application.subjects || []).join(', ')}</span>
          </div>
          <button type="button" className="tutor-review-modal-close" aria-label="Close interview workflow" onClick={onClose} disabled={busy}>×</button>
        </header>

        <div className="tutor-assessment-content">
          {error && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{error}</p>}
          {deliveryProcessing && (
            <p className="tutor-review-alert" role="status">
              The interview request is still processing. The applicant will receive an email if the invitation succeeds, and Academic Heads will receive a portal notification with the delivery result.
            </p>
          )}
          {emailSent === true && <p className="tutor-review-alert tutor-review-alert--success" role="status">Interview invitation email sent.</p>}

          <form className="tutor-assessment-interview-form" onSubmit={saveInterview}>
            <p>
              Select an interview time at least 3 days from now. The selected time uses your local timezone.
              {savedInterviewAt && ` Current schedule: ${formatInterviewTime(savedInterviewAt)}.`}
            </p>
            <label className="tutor-assessment-field">
              <span>Interview date and time</span>
              <input
                type="datetime-local"
                required
                min={minimumInterviewAt}
                value={interviewAt}
                onChange={(event) => setInterviewAt(event.target.value)}
              />
            </label>
            {meetingUrl && (
              <p className="portal-muted">
                Reserved interview room: <a href={meetingUrl} target="_blank" rel="noreferrer">{meetingUrl}</a>
              </p>
            )}
            <div className="tutor-review-row-actions">
              <button type="submit" className="btn btn-purple" disabled={busy || deliveryProcessing || !interviewAt}>
                {busy ? 'Saving and emailing…' : deliveryProcessing ? 'Invitation processing…' : savedInterviewAt ? 'Reschedule and send invitation' : 'Schedule and invite'}
              </button>
              {savedInterviewAt && emailSent === false && !deliveryProcessing && (
                <button type="button" className="btn tutor-review-outline-button" disabled={busy} onClick={retryInvitation}>
                  Retry invitation email
                </button>
              )}
            </div>
          </form>
        </div>

        <footer className="tutor-review-modal-footer">
          <button type="button" className="btn tutor-review-outline-button" onClick={onClose} disabled={busy}>Close</button>
        </footer>
      </section>
    </div>
  );
}
