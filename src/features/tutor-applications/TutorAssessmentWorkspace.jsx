import { useState } from 'react';
import TutorAssessmentAssignmentDialog from './TutorAssessmentAssignmentDialog.jsx';
import TutorAssessmentInbox from './TutorAssessmentInbox.jsx';

export default function TutorAssessmentWorkspace({
  applications,
  loading,
  error,
  reviewingApplicationId,
  refreshSignal,
  onRefresh,
  onIssueAssessment,
  onReviewed,
}) {
  const [selectedApplicationId, setSelectedApplicationId] = useState('');
  const selectedApplication = applications.find(
    (application) => application.id === selectedApplicationId
  );
  const applicationsAwaitingAssessment = applications.filter(
    (application) =>
      application.status?.toLowerCase() === 'under review' &&
      !application.reviewPath
  );

  return (
    <section className="tutor-assessment-workspace" aria-label="Tutor assessment workspace">
      <section className="tutor-assessment-inbox" aria-labelledby="tutor-assessment-setup-title">
        <div className="tutor-review-section-heading">
          <div>
            <p className="tutor-review-eyebrow">Academic recruitment</p>
            <h2 id="tutor-assessment-setup-title">Prepare tutor assessments</h2>
            <p>Select an application to create and issue its subject assessment.</p>
          </div>
          <button
            type="button"
            className="btn tutor-review-outline-button"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? 'Refreshing…' : 'Refresh applications'}
          </button>
        </div>

        {error && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{error}</p>}
        {loading && applications.length === 0 && (
          <p className="tutor-review-empty-inline" role="status">Loading applications…</p>
        )}
        {!loading && !error && applicationsAwaitingAssessment.length === 0 && (
          <p className="tutor-review-empty-inline">
            No applications are currently awaiting assessment setup.
          </p>
        )}
        {applicationsAwaitingAssessment.length > 0 && (
          <div className="tutor-assessment-assignment-list">
            {applicationsAwaitingAssessment.map((application) => {
              const hasOfferings = application.courseOfferings.length > 0;
              return (
                <article className="tutor-assessment-assignment-card" key={application.id}>
                  <div>
                    <strong>{application.applicantName}</strong>
                    <span>{application.subjects.join(', ') || 'No subject selected'}</span>
                    <small>{application.division} · Under Review · {application.email}</small>
                    {!hasOfferings && (
                      <small className="portal-form-error">
                        An assessment cannot be prepared until the application has a course offering.
                      </small>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-purple"
                    disabled={!hasOfferings || Boolean(reviewingApplicationId)}
                    onClick={() => setSelectedApplicationId(application.id)}
                  >
                    Prepare assessment
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <TutorAssessmentInbox
        refreshSignal={refreshSignal}
        onReviewed={onReviewed}
      />

      {selectedApplication && (
        <TutorAssessmentAssignmentDialog
          key={selectedApplication.id}
          application={selectedApplication}
          onClose={() => setSelectedApplicationId('')}
          onIssue={(request) => onIssueAssessment(selectedApplication.id, request)}
        />
      )}
    </section>
  );
}
