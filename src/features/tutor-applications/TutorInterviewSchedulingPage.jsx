import { useState } from 'react';
import { PageHeader } from '@shared/ui';
import TutorInterviewWorkflow from './TutorInterviewWorkflow.jsx';

function hasInterviewStarted(application) {
  const interviewAt = Date.parse(application?.interviewAt || '');
  return Number.isFinite(interviewAt) && interviewAt <= Date.now();
}

function formatInterviewDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : date.toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' });
}

export default function TutorInterviewSchedulingPage({
  applications,
  loading,
  error,
  reviewingApplicationId,
  onRefresh,
  onScheduleInterview,
  onResendInterviewInvitation,
  onCompleteInterview,
}) {
  const [selectedApplicationId, setSelectedApplicationId] = useState('');
  const [busyApplicationId, setBusyApplicationId] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const selectedApplication = applications.find(
    (application) => application.id === selectedApplicationId
  );
  const interviewApplications = applications
    .filter((application) =>
      application.reviewPath === 'Interview' &&
      ['further review', 'interview scheduled'].includes(application.status?.toLowerCase())
    )
    .sort((first, second) => {
      const firstTime = Date.parse(first.interviewAt || '') || Number.MAX_SAFE_INTEGER;
      const secondTime = Date.parse(second.interviewAt || '') || Number.MAX_SAFE_INTEGER;
      return firstTime - secondTime;
    });

  const markInterviewComplete = async (application) => {
    setBusyApplicationId(application.id);
    setActionError('');
    setNotice('');
    try {
      const result = await onCompleteInterview(application.id);
      if (!result?.id) {
        throw new Error('The completed interview was not returned. Refresh and try again.');
      }
      setSelectedApplicationId('');
      setNotice(`${application.applicantName} · Interview completed; awaiting final approval.`);
      if (result.notificationWarning) setActionError(result.notificationWarning);
    } catch (requestError) {
      setActionError(requestError.message || 'The interview could not be marked complete.');
    } finally {
      setBusyApplicationId('');
    }
  };

  return (
    <section className="tutor-review" aria-labelledby="tutor-interview-scheduling-title">
      <PageHeader
        eyebrow="Academic recruitment"
        title="Interview scheduling"
        titleId="tutor-interview-scheduling-title"
        titleAs="h2"
        description="Schedule, reschedule, and complete interviews for applicants on the Interview review path."
        actions={(
          <button
            type="button"
            className="btn tutor-review-outline-button"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? 'Refreshing…' : 'Refresh applications'}
          </button>
        )}
      />

      {error && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{error}</p>}
      {actionError && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{actionError}</p>}
      {notice && <p className="tutor-review-alert tutor-review-alert--success" role="status">{notice}</p>}
      {loading && applications.length === 0 && (
        <p className="tutor-review-empty-inline" role="status">Loading interview applicants…</p>
      )}
      {!loading && !error && interviewApplications.length === 0 && (
        <p className="tutor-review-empty-inline">
          No applicants are currently awaiting interview scheduling or completion.
        </p>
      )}
      {interviewApplications.length > 0 && (
        <div className="tutor-assessment-assignment-list">
          {interviewApplications.map((application) => {
            const isScheduled = application.status?.toLowerCase() === 'interview scheduled';
            const interviewStarted = hasInterviewStarted(application);
            return (
              <article className="tutor-assessment-assignment-card" key={application.id}>
                <div>
                  <strong>{application.applicantName}</strong>
                  <span>{application.subjects.join(', ') || 'No subject selected'}</span>
                  <small>{application.division} · {application.email} · {application.status}</small>
                  {application.interviewAt && (
                    <small>
                      Scheduled · {formatInterviewDateTime(application.interviewAt)}
                      {application.interviewInvitationStatus
                        ? ` · Invitation ${application.interviewInvitationStatus}`
                        : ''}
                    </small>
                  )}
                </div>
                <div className="tutor-review-row-actions">
                  <button
                    type="button"
                    className="btn tutor-review-outline-button"
                    disabled={Boolean(reviewingApplicationId) || Boolean(busyApplicationId)}
                    onClick={() => setSelectedApplicationId(application.id)}
                  >
                    {isScheduled ? 'Reschedule interview' : 'Schedule interview'}
                  </button>
                  {isScheduled && (
                    <button
                      type="button"
                      className="btn btn-purple"
                      disabled={
                        Boolean(reviewingApplicationId) ||
                        Boolean(busyApplicationId) ||
                        !interviewStarted
                      }
                      title={interviewStarted
                        ? undefined
                        : 'Available after the scheduled interview start time.'}
                      onClick={() => markInterviewComplete(application)}
                    >
                      {busyApplicationId === application.id
                        ? 'Saving…'
                        : 'Mark interview complete'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedApplication && (
        <TutorInterviewWorkflow
          key={selectedApplication.id}
          application={selectedApplication}
          onClose={() => setSelectedApplicationId('')}
          onInterview={onScheduleInterview}
          onResendInvitation={onResendInterviewInvitation}
        />
      )}
    </section>
  );
}
