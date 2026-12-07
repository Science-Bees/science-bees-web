import { useEffect, useMemo, useState } from 'react';
import { Download, FileText, RefreshCw, Search, X } from 'lucide-react';
import { getTutorApplicationCv } from '../../entities/tutor/api/tutorApplications.js';
import TutorAssessmentInbox from './TutorAssessmentInbox.jsx';
import TutorAssessmentWorkflow from './TutorAssessmentWorkflow.jsx';

const STATUS_FILTERS = [
  { id: 'under-review', label: 'Under Review' },
  { id: 'further-review', label: 'Further Review' },
  { id: 'interview-scheduled', label: 'Interview Scheduled' },
  { id: 'waiting-approval', label: 'Waiting Approval' },
  { id: 'reserved', label: 'Reserved' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

function getStatusKey(status) {
  const normalized = String(status || '').toLowerCase().replace(/[\s_-]/g, '');
  if (normalized === 'pending' || normalized === 'underreview') return 'under-review';
  if (normalized === 'furtherreview') return 'further-review';
  if (normalized === 'interviewscheduled') return 'interview-scheduled';
  if (normalized === 'waitingapproval') return 'waiting-approval';
  if (normalized === 'reserved') return 'reserved';
  if (normalized === 'approved') return 'approved';
  if (normalized === 'rejected') return 'rejected';
  return 'under-review';
}

function getStatusLabel(status) {
  const labels = {
    'under-review': 'Under Review',
    'further-review': 'Further Review',
    'interview-scheduled': 'Interview Scheduled',
    'waiting-approval': 'Waiting Approval',
    reserved: 'Reserved',
    approved: 'Approved',
    rejected: 'Rejected',
  };
  return labels[getStatusKey(status)];
}

function formatFileSize(sizeBytes) {
  const sizeKb = Number(sizeBytes || 0) / 1024;
  return `${sizeKb < 10 ? sizeKb.toFixed(1) : Math.round(sizeKb)} KB`;
}

function formatSubmittedDate(value) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatInterviewDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : date.toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg' });
}

function hasInterviewStarted(application) {
  const interviewAt = Date.parse(application?.interviewAt || '');
  return Number.isFinite(interviewAt) && interviewAt <= Date.now();
}

function escapeCsv(value) {
  const normalized = String(value ?? '');
  const safeValue = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized;
  return `"${safeValue.replaceAll('"', '""')}"`;
}

export default function TutorApplicationReview({
  applications,
  loading,
  error,
  reviewingApplicationId,
  onRefresh,
  onReview,
  onSendOnboarding,
  onScheduleInterview,
  onCompleteInterview,
  allowOnboardingOverride = false,
}) {
  const [division, setDivision] = useState('ALL');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('under-review');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [editingApplicationId, setEditingApplicationId] = useState('');
  const [furtherReviewApplication, setFurtherReviewApplication] = useState(null);
  const [selectedApplicationId, setSelectedApplicationId] = useState('');
  const [cvUrl, setCvUrl] = useState('');
  const [cvLoading, setCvLoading] = useState(false);
  const [cvError, setCvError] = useState('');
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const selectedApplication = applications.find((application) => application.id === selectedApplicationId);

  const handleAssessmentReviewed = async () => {
    await onRefresh();
    setStatusFilter('waiting-approval');
  };

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!selectedApplicationId) return undefined;
    let active = true;
    let objectUrl = '';

    getTutorApplicationCv(selectedApplicationId)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) {
          setCvUrl(objectUrl);
        } else {
          URL.revokeObjectURL(objectUrl);
        }
      })
      .catch((requestError) => {
        if (active) setCvError(requestError.message);
      })
      .finally(() => {
        if (active) setCvLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedApplicationId]);

  useEffect(() => {
    if (!selectedApplicationId) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSelectedApplicationId('');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedApplicationId]);

  const statusCounts = useMemo(() => applications
    .filter((application) => division === 'ALL' || application.division === division)
    .reduce((counts, application) => {
      counts[getStatusKey(application.status)] += 1;
      return counts;
    }, {
      'under-review': 0,
      'further-review': 0,
      'interview-scheduled': 0,
      'waiting-approval': 0,
      reserved: 0,
      approved: 0,
      rejected: 0,
    }), [applications, division]);

  const subjectCounts = useMemo(() => {
    const counts = new Map();
    applications
      .filter((application) => division === 'ALL' || application.division === division)
      .forEach((application) => {
        (application.subjects?.length ? application.subjects : [application.subject])
          .filter(Boolean)
          .forEach((subject) => counts.set(subject, (counts.get(subject) || 0) + 1));
      });
    return [...counts.entries()].sort(([first], [second]) => first.localeCompare(second));
  }, [applications, division]);

  const filteredApplications = useMemo(() => applications.filter((application) => {
    if (division !== 'ALL' && application.division !== division) return false;
    if (getStatusKey(application.status) !== statusFilter) return false;
    const subjects = application.subjects?.length ? application.subjects : [application.subject];
    if (subjectFilter && !subjects.includes(subjectFilter)) return false;
    if (!debouncedSearch) return true;
    const searchableText = [
      application.applicantName,
      application.email,
      application.phone,
      application.qualification,
      ...subjects,
    ].filter(Boolean).join(' ').toLowerCase();
    return searchableText.includes(debouncedSearch);
  }), [applications, debouncedSearch, division, statusFilter, subjectFilter]);

  const handleReview = async (application, status, reviewPath, overrideOnboarding = false) => {
    setActionError('');
    try {
      const reviewResult = await onReview(application.id, status, reviewPath, overrideOnboarding);
      if (!reviewResult?.application) {
        throw new Error('The review request returned no application result. Refresh and try again.');
      }
      const updatedApplication = reviewResult.application;
      setEditingApplicationId('');
      if (reviewResult.emailError) {
        setActionError(`Status saved, but the email was not sent: ${reviewResult.emailError}`);
      } else {
        setNotice(
          `${application.applicantName} · ${getStatusLabel(updatedApplication.status)}.` +
          (reviewResult.emailSent ? ' Applicant email sent.' : '') +
          (reviewResult.accountProvisioned ? ' Tutor portal account provisioned.' : '')
        );
      }
    } catch (reviewError) {
      setActionError(reviewError.message || 'The application could not be updated.');
    }
  };

  const handleSendOnboarding = async (application) => {
    setActionError('');
    try {
      const result = await onSendOnboarding(application.id);
      if (!result?.application) {
        throw new Error('The onboarding link request returned no application result. Refresh and try again.');
      }
      if (result.emailError) {
        setActionError(`The onboarding link was prepared, but the email was not sent: ${result.emailError}`);
      } else {
        setNotice(result.emailSent
          ? `Onboarding and banking link sent to ${application.email}.`
          : `Onboarding status updated for ${application.applicantName}.`);
      }
    } catch (sendError) {
      setActionError(sendError.message || 'The onboarding link could not be sent.');
    }
  };

  const getOnboardingLabel = (status) => ({
    PendingSubmission: 'Awaiting Form',
    Submitted: 'Onboarding Submitted',
    Verified: 'Verified',
  }[status] || 'Not Sent');

  const hasSubmittedOnboarding = (application) =>
    ['Submitted', 'Verified'].includes(application.onboardingStatus);

  const handleCompleteInterview = async (application) => {
    setActionError('');
    try {
      const updatedApplication = await onCompleteInterview(application.id);
      if (!updatedApplication?.id) {
        throw new Error('The completed interview was not returned. Refresh and try again.');
      }
      setNotice(`${application.applicantName} · Waiting Approval.`);
      setSelectedApplicationId('');
    } catch (completeError) {
      setActionError(completeError.message || 'The interview could not be marked complete.');
    }
  };

  const handleInterviewSchedule = async (applicationId, interviewAt) => {
    setActionError('');
    try {
      const scheduleResult = await onScheduleInterview(applicationId, interviewAt);
      if (!scheduleResult?.application) {
        throw new Error('The interview schedule was not returned. Refresh and try again.');
      }
      setFurtherReviewApplication(scheduleResult.application);
      return scheduleResult;
    } catch (scheduleError) {
      setActionError(scheduleError.message || 'The interview could not be scheduled.');
      throw scheduleError;
    }
  };

  const handleStatusTabKeyDown = (event) => {
    const currentIndex = STATUS_FILTERS.findIndex((filter) => filter.id === statusFilter);
    const nextIndexByKey = {
      ArrowRight: (currentIndex + 1) % STATUS_FILTERS.length,
      ArrowLeft: (currentIndex - 1 + STATUS_FILTERS.length) % STATUS_FILTERS.length,
      Home: 0,
      End: STATUS_FILTERS.length - 1,
    };
    const nextIndex = nextIndexByKey[event.key];
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextTab = STATUS_FILTERS[nextIndex];
    setStatusFilter(nextTab.id);
    event.currentTarget.querySelector(`[data-status-tab="${nextTab.id}"]`)?.focus();
  };

  const openCvPreview = (application) => {
    setCvUrl('');
    setCvError('');
    setCvLoading(true);
    setSelectedApplicationId(application.id);
  };

  const exportCsv = () => {
    const columns = ['Applicant', 'Application ID', 'Division', 'Qualification', 'Subjects', 'Email', 'Phone', 'Status', 'Submitted'];
    const rows = filteredApplications.map((application) => [
      application.applicantName,
      application.id,
      application.division,
      application.qualification,
      (application.subjects || []).join('; '),
      application.email,
      application.phone,
      getStatusLabel(application.status),
      application.submittedAt,
    ]);
    const csv = [columns, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\r\n');
    const downloadUrl = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'science-bees-tutor-applicants.csv';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  };

  const highSchoolCount = applications.filter((application) => application.division === 'HS').length;
  const universityCount = applications.filter((application) => application.division === 'UNI').length;

  return (
    <section className="tutor-review" aria-labelledby="tutor-review-title">
      <div className="tutor-review-heading">
        <div>
          <p className="tutor-review-eyebrow">Academic recruitment</p>
          <h2 id="tutor-review-title">Tutor application review</h2>
        </div>
        <span className="tutor-review-reference">RECRUITMENT · {applications.length} RECORDS</span>
      </div>

      <div className="tutor-review-actions">
        <div className="tutor-review-division-tabs" role="group" aria-label="Filter applicants by division">
          {[
            { id: 'ALL', label: 'All divisions' },
            { id: 'HS', label: 'High School (HS)' },
            { id: 'UNI', label: 'University (UNI)' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className="btn tutor-review-division-button"
              aria-pressed={division === item.id}
              onClick={() => {
                setDivision(item.id);
                setSubjectFilter('');
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="tutor-review-utility-actions">
          <button
            type="button"
            className="btn tutor-review-outline-button"
            onClick={onRefresh}
            disabled={loading || Boolean(reviewingApplicationId)}
          >
            <RefreshCw size={15} className={loading ? 'is-spinning' : ''} />
            {loading ? 'Refreshing…' : 'Refresh applications'}
          </button>
          <button
            type="button"
            className="btn btn-purple tutor-review-export-button"
            onClick={exportCsv}
            disabled={filteredApplications.length === 0}
          >
            <Download size={15} /> Export applicants (.csv)
          </button>
        </div>
      </div>

      {error && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{error}</p>}
      {actionError && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{actionError}</p>}
      {notice && <p className="tutor-review-alert tutor-review-alert--success" role="status">{notice}</p>}

      <TutorAssessmentInbox onReviewed={handleAssessmentReviewed} />

      <div className="tutor-review-kpis" aria-label="Application review summary">
        <article className="tutor-review-kpi">
          <span>Under review</span>
          <strong className="is-amber">{statusCounts['under-review']}</strong>
        </article>
        <article className="tutor-review-kpi">
          <span>Reserved pool</span>
          <strong className="is-purple">{statusCounts.reserved}</strong>
        </article>
        <article className="tutor-review-kpi">
          <span>Further review</span>
          <strong className="is-green">{statusCounts['further-review']}</strong>
        </article>
        <article className="tutor-review-kpi tutor-review-kpi--featured">
          <span>Total applications</span>
          <strong>{applications.length}</strong>
          <small>HS {highSchoolCount} <i /> UNI {universityCount}</small>
        </article>
      </div>

      <section className="tutor-review-coverage" aria-labelledby="tutor-review-coverage-title">
        <div className="tutor-review-section-heading">
          <div>
            <h3 id="tutor-review-coverage-title">Subject coverage</h3>
            <p>Applicants grouped by subject or module.</p>
          </div>
          {subjectFilter && (
            <button type="button" className="tutor-review-clear-filter" onClick={() => setSubjectFilter('')}>
              Clear subject filter
            </button>
          )}
        </div>
        {subjectCounts.length === 0 ? (
          <p className="tutor-review-empty-inline">Subject coverage will appear when applications arrive.</p>
        ) : (
          <div className="tutor-review-subject-strip">
            {subjectCounts.map(([subject, count]) => (
              <button
                type="button"
                key={subject}
                className={`tutor-review-subject-card${subjectFilter === subject ? ' is-selected' : ''}`}
                aria-pressed={subjectFilter === subject}
                onClick={() => setSubjectFilter((current) => current === subject ? '' : subject)}
              >
                <span className="tutor-review-subject-pill">{subject}</span>
                <strong>{count} {count === 1 ? 'applicant' : 'applicants'}</strong>
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="tutor-review-table-section" aria-label="Tutor applicants">
        <div className="tutor-review-toolbar">
          <label className="tutor-review-search">
            <Search size={17} aria-hidden="true" />
            <span className="visually-hidden">Search applications</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search applicant name, email, qualification, or subject..."
            />
          </label>
          <div className="tutor-review-status-filters" role="tablist" aria-label="Filter by application status" onKeyDown={handleStatusTabKeyDown}>
            {STATUS_FILTERS.map((filter) => (
              <button
                type="button"
                key={filter.id}
                className="tutor-review-status-button"
                id={`status-tab-${filter.id}`}
                data-status-tab={filter.id}
                role="tab"
                aria-selected={statusFilter === filter.id}
                aria-controls="tutor-application-table-panel"
                tabIndex={statusFilter === filter.id ? 0 : -1}
                onClick={() => setStatusFilter(filter.id)}
              >
                {filter.label} ({statusCounts[filter.id]})
              </button>
            ))}
          </div>
        </div>

        <div
          className="tutor-review-table-scroll"
          id="tutor-application-table-panel"
          role="tabpanel"
          aria-labelledby={`status-tab-${statusFilter}`}
          tabIndex={0}
        >
          <table className="tutor-review-table">
            <caption className="visually-hidden">Tutor applications and director review actions</caption>
            <thead>
              <tr>
                <th scope="col">Applicant</th>
                <th scope="col">Division &amp; qualification</th>
                <th scope="col">Subjects / modules</th>
                <th scope="col">Contact</th>
                <th scope="col">CV document</th>
                <th scope="col">Status</th>
                <th scope="col">Director action</th>
              </tr>
            </thead>
            <tbody>
              {filteredApplications.map((application) => {
                const status = getStatusKey(application.status);
                const isReviewing = reviewingApplicationId === application.id;
                const interviewInFurtherReview = status === 'further-review' && application.reviewPath === 'Interview';
                const assessmentWaitingApproval = status === 'waiting-approval' && application.reviewPath === 'Assessment';
                const subjects = application.subjects?.length ? application.subjects : [application.subject].filter(Boolean);
                return (
                  <tr key={application.id}>
                    <td>
                      <strong className="tutor-review-applicant-name">{application.applicantName}</strong>
                      <code className="tutor-review-app-id">{application.id}</code>
                      <span className="tutor-review-date">{formatSubmittedDate(application.submittedAt)}</span>
                      <span className={`tutor-review-status-pill tutor-review-status-pill--${application.onboardingStatus === 'Submitted' || application.onboardingStatus === 'Verified' ? 'approved' : application.onboardingStatus === 'PendingSubmission' ? 'waiting-approval' : 'under-review'}`}>
                        {getOnboardingLabel(application.onboardingStatus)}
                      </span>
                      {(application.suburb || application.city || application.province) && (
                        <small className="tutor-review-date">
                          {[application.suburb, application.city, application.province].filter(Boolean).join(', ')}
                        </small>
                      )}
                    </td>
                    <td>
                      <span className={`tutor-review-division-badge tutor-review-division-badge--${application.division?.toLowerCase()}`}>
                        {application.division}
                      </span>
                      <span className="tutor-review-qualification">{application.qualification || 'Qualification not provided'}</span>
                    </td>
                    <td>
                      <div className="tutor-review-subject-tags">
                        {subjects.map((subject) => <span className="tutor-review-subject-pill" key={subject}>{subject}</span>)}
                      </div>
                    </td>
                    <td>
                      <a className="tutor-review-contact" href={`mailto:${application.email}`}>{application.email}</a>
                      <a className="tutor-review-contact" href={`tel:${application.phone}`}>{application.phone}</a>
                    </td>
                    <td>
                      {application.cv ? (
                        <div className="tutor-review-cv-cell">
                          <button
                            type="button"
                            className="btn tutor-review-outline-button tutor-review-view-pdf"
                            onClick={() => openCvPreview(application)}
                          >
                            <FileText size={14} /> View PDF
                          </button>
                          <small>{formatFileSize(application.cv.sizeBytes)}</small>
                        </div>
                      ) : <span className="tutor-review-no-cv">No CV attached</span>}
                    </td>
                    <td>
                      <span className={`tutor-review-status-pill tutor-review-status-pill--${status}`}>
                        {getStatusLabel(application.status)}
                      </span>
                      {(status === 'further-review' || status === 'interview-scheduled' || status === 'waiting-approval') && application.reviewPath && (
                        <small className="tutor-review-date">
                          Path: {application.reviewPath}
                          {application.interviewAt ? ` · ${formatInterviewDateTime(application.interviewAt)}` : ''}
                        </small>
                      )}
                      {status === 'interview-scheduled' && application.interviewReminderSentAt && (
                        <small className="tutor-review-date">Meeting details sent · {formatInterviewDateTime(application.interviewReminderSentAt)}</small>
                      )}
                      {status === 'interview-scheduled' && application.interviewReminderError && (
                        <small className="tutor-review-date" role="status">
                          Reminder delivery issue: {application.interviewReminderError}
                        </small>
                      )}
                    </td>
                    <td>
                      {status === 'under-review' ? (
                        <div className="tutor-review-row-actions">
                          <button type="button" className="btn btn-purple" disabled={Boolean(reviewingApplicationId)} onClick={() => setFurtherReviewApplication(application)}>
                            Further Review
                          </button>
                          <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Reserved')}>
                            {isReviewing ? 'Saving…' : 'Reserve'}
                          </button>
                          <button type="button" className="btn tutor-review-outline-button tutor-review-reject-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Rejected')}>
                            {isReviewing ? 'Saving…' : 'Reject'}
                          </button>
                        </div>
                      ) : (
                        <div className="tutor-review-row-actions tutor-review-row-actions--reviewed">
                          {(status === 'further-review' || status === 'interview-scheduled') && application.reviewPath === 'Interview' && (
                            <button
                              type="button"
                              className="btn btn-purple"
                              disabled={Boolean(reviewingApplicationId)}
                              onClick={() => setFurtherReviewApplication(application)}
                            >
                              {application.interviewAt ? 'Reschedule interview' : 'Schedule interview'}
                            </button>
                          )}
                          {status === 'interview-scheduled' && (
                            <button
                              type="button"
                              className="btn btn-purple"
                              disabled={Boolean(reviewingApplicationId) || !hasInterviewStarted(application)}
                              title={hasInterviewStarted(application) ? undefined : 'Available after the scheduled interview start time.'}
                              onClick={() => handleCompleteInterview(application)}
                            >
                              {isReviewing ? 'Saving…' : 'Mark interview complete'}
                            </button>
                          )}
                          {status === 'waiting-approval' && (
                            <>
                              {!hasSubmittedOnboarding(application) && (
                                <button
                                  type="button"
                                  className="btn tutor-review-outline-button"
                                  disabled={Boolean(reviewingApplicationId)}
                                  onClick={() => handleSendOnboarding(application)}
                                >
                                  {isReviewing ? 'Sending…' : application.onboardingStatus === 'PendingSubmission'
                                    ? 'Resend Onboarding & Banking Link'
                                    : 'Send Onboarding & Banking Link'}
                                </button>
                              )}
                              {hasSubmittedOnboarding(application) ? (
                                <button type="button" className="btn btn-purple" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Approved')}>
                                  {isReviewing ? 'Saving…' : 'Final Approve'}
                                </button>
                              ) : allowOnboardingOverride ? (
                                <button
                                  type="button"
                                  className="btn btn-purple"
                                  disabled={Boolean(reviewingApplicationId)}
                                  onClick={() => {
                                    if (window.confirm('Override the missing tutor onboarding details and approve this application?')) {
                                      handleReview(application, 'Approved', undefined, true);
                                    }
                                  }}
                                >
                                  {isReviewing ? 'Saving…' : 'Director Override & Approve'}
                                </button>
                              ) : null}
                              {!assessmentWaitingApproval && (
                                <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Reserved')}>
                                  {isReviewing ? 'Saving…' : 'Reserve'}
                                </button>
                              )}
                              <button type="button" className="btn tutor-review-outline-button tutor-review-reject-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Rejected')}>
                                {isReviewing ? 'Saving…' : assessmentWaitingApproval ? 'Cancel / Reject' : 'Reject'}
                              </button>
                            </>
                          )}
                          {!application.reviewPath && status !== 'waiting-approval' && (
                            <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Under Review')}>
                              {isReviewing ? 'Saving…' : 'Revert'}
                            </button>
                          )}
                          {status !== 'interview-scheduled' && status !== 'waiting-approval' && !interviewInFurtherReview && (
                            <>
                              <button
                                type="button"
                                className="btn tutor-review-outline-button"
                                aria-expanded={editingApplicationId === application.id}
                                disabled={Boolean(reviewingApplicationId)}
                                onClick={() => setEditingApplicationId((current) => current === application.id ? '' : application.id)}
                              >
                                Change
                              </button>
                              {editingApplicationId === application.id && (
                            <>
                              <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Reserved')}>
                                {isReviewing ? 'Saving…' : 'Reserve'}
                              </button>
                              <button type="button" className="btn tutor-review-outline-button tutor-review-reject-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(application, 'Rejected')}>
                                {isReviewing ? 'Saving…' : 'Reject'}
                              </button>
                            </>
                          )}
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!loading && filteredApplications.length === 0 && (
                <tr>
                  <td colSpan="7" className="tutor-review-empty-cell">
                    {applications.length === 0
                      ? 'No tutor applications have been submitted yet.'
                      : 'No applications match these filters.'}
                  </td>
                </tr>
              )}
              {loading && applications.length === 0 && (
                <tr><td colSpan="7" className="tutor-review-empty-cell">Loading tutor applications…</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="tutor-review-result-count">
          Showing {filteredApplications.length} of {applications.length} applications
        </p>
      </section>

      {selectedApplication && (
        <div
          className="tutor-review-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedApplicationId('');
          }}
        >
          <section className="tutor-review-modal" role="dialog" aria-modal="true" aria-labelledby="tutor-review-modal-title">
            <header className="tutor-review-modal-header">
              <div>
                <p className="tutor-review-eyebrow">Applicant CV</p>
                <h2 id="tutor-review-modal-title">{selectedApplication.applicantName}</h2>
                <span>{selectedApplication.cv.fileName} · {formatFileSize(selectedApplication.cv.sizeBytes)}</span>
                <span className={`tutor-review-status-pill tutor-review-status-pill--${selectedApplication.onboardingStatus === 'Submitted' || selectedApplication.onboardingStatus === 'Verified' ? 'approved' : selectedApplication.onboardingStatus === 'PendingSubmission' ? 'waiting-approval' : 'under-review'}`}>
                  {getOnboardingLabel(selectedApplication.onboardingStatus)}
                </span>
                {(selectedApplication.suburb || selectedApplication.city || selectedApplication.province) && (
                  <small>{[selectedApplication.suburb, selectedApplication.city, selectedApplication.province].filter(Boolean).join(', ')}</small>
                )}
              </div>
              <button type="button" className="tutor-review-modal-close" aria-label="Close CV preview" onClick={() => setSelectedApplicationId('')}>
                <X size={20} />
              </button>
            </header>
            <div className="tutor-review-pdf-preview">
              {cvLoading && <p role="status">Loading secure PDF preview…</p>}
              {cvError && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{cvError}</p>}
              {cvUrl && <iframe src={cvUrl} title={`${selectedApplication.applicantName} CV preview`} />}
            </div>
            <footer className="tutor-review-modal-footer">
              {cvUrl && (
                <a className="btn tutor-review-outline-button" href={cvUrl} download={selectedApplication.cv.fileName}>
                  <Download size={15} /> Download PDF
                </a>
              )}
              <div className="tutor-review-row-actions">
                {getStatusKey(selectedApplication.status) !== 'under-review' && !selectedApplication.reviewPath && (
                  <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(selectedApplication, 'Under Review')}>
                    {reviewingApplicationId === selectedApplication.id ? 'Saving…' : 'Revert'}
                  </button>
                )}
                {getStatusKey(selectedApplication.status) === 'under-review' && (
                  <button
                    type="button"
                    className="btn btn-purple"
                    disabled={Boolean(reviewingApplicationId)}
                    onClick={() => {
                      setSelectedApplicationId('');
                      setFurtherReviewApplication(selectedApplication);
                    }}
                  >
                    Further Review
                  </button>
                )}
                {(getStatusKey(selectedApplication.status) === 'further-review' ||
                  getStatusKey(selectedApplication.status) === 'interview-scheduled') &&
                  selectedApplication.reviewPath === 'Interview' && (
                    <button
                      type="button"
                      className="btn btn-purple"
                      disabled={Boolean(reviewingApplicationId)}
                      onClick={() => {
                        setSelectedApplicationId('');
                        setFurtherReviewApplication(selectedApplication);
                      }}
                    >
                      {selectedApplication.interviewAt ? 'Reschedule interview' : 'Schedule interview'}
                    </button>
                  )}
                {getStatusKey(selectedApplication.status) === 'interview-scheduled' && (
                  <button
                    type="button"
                    className="btn btn-purple"
                    disabled={Boolean(reviewingApplicationId) || !hasInterviewStarted(selectedApplication)}
                    title={hasInterviewStarted(selectedApplication) ? undefined : 'Available after the scheduled interview start time.'}
                    onClick={() => handleCompleteInterview(selectedApplication)}
                  >
                    Mark interview complete
                  </button>
                )}
                {getStatusKey(selectedApplication.status) === 'waiting-approval' && (
                  <>
                    {!hasSubmittedOnboarding(selectedApplication) && (
                      <button
                        type="button"
                        className="btn tutor-review-outline-button"
                        disabled={Boolean(reviewingApplicationId)}
                        onClick={() => handleSendOnboarding(selectedApplication)}
                      >
                        {selectedApplication.onboardingStatus === 'PendingSubmission'
                          ? 'Resend Onboarding & Banking Link'
                          : 'Send Onboarding & Banking Link'}
                      </button>
                    )}
                    {hasSubmittedOnboarding(selectedApplication) ? (
                      <button type="button" className="btn btn-purple" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(selectedApplication, 'Approved')}>Final Approve</button>
                    ) : allowOnboardingOverride ? (
                      <button
                        type="button"
                        className="btn btn-purple"
                        disabled={Boolean(reviewingApplicationId)}
                        onClick={() => {
                          if (window.confirm('Override the missing tutor onboarding details and approve this application?')) {
                            handleReview(selectedApplication, 'Approved', undefined, true);
                          }
                        }}
                      >
                        Director Override &amp; Approve
                      </button>
                    ) : null}
                    {selectedApplication.reviewPath !== 'Assessment' && (
                      <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(selectedApplication, 'Reserved')}>Reserve</button>
                    )}
                    <button type="button" className="btn tutor-review-outline-button tutor-review-reject-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(selectedApplication, 'Rejected')}>
                      {selectedApplication.reviewPath === 'Assessment' ? 'Cancel / Reject' : 'Reject'}
                    </button>
                  </>
                )}
                {!['interview-scheduled', 'waiting-approval'].includes(getStatusKey(selectedApplication.status)) &&
                  !(getStatusKey(selectedApplication.status) === 'further-review' && selectedApplication.reviewPath === 'Interview') && (
                  <>
                    <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(selectedApplication, 'Reserved')}>
                      {reviewingApplicationId === selectedApplication.id ? 'Saving…' : 'Reserve'}
                    </button>
                    <button type="button" className="btn tutor-review-outline-button tutor-review-reject-button" disabled={Boolean(reviewingApplicationId)} onClick={() => handleReview(selectedApplication, 'Rejected')}>
                      {reviewingApplicationId === selectedApplication.id ? 'Saving…' : 'Reject'}
                    </button>
                  </>
                )}
              </div>
            </footer>
          </section>
        </div>
      )}
      {furtherReviewApplication && (
        <TutorAssessmentWorkflow
          application={furtherReviewApplication}
          onClose={() => setFurtherReviewApplication(null)}
          onInterview={handleInterviewSchedule}
          onAssigned={onRefresh}
          interviewOnly={
            ['further-review', 'interview-scheduled'].includes(getStatusKey(furtherReviewApplication.status)) &&
            furtherReviewApplication.reviewPath === 'Interview'
          }
        />
      )}
    </section>
  );
}
