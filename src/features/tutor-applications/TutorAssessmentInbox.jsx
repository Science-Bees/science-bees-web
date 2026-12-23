import { useEffect, useState } from 'react';
import {
  getTutorAssessmentAssignment,
  getTutorAssessmentAssignments,
  resendTutorAssessmentInvitation,
  reviewTutorAssessment,
} from '@entities/tutor-assessment';
import { requestApiBlob } from '@shared/api';

const automaticallyGradedQuestionTypes = new Set([
  'multiple-choice',
  'checklist',
  'image-selection',
]);

function MediaPreview({ mediaId, kind }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    requestApiBlob(`/api/tutor-assessments/media/${encodeURIComponent(mediaId)}`)
      .then((blob) => {
        objectUrl = URL.createObjectURL(blob);
        if (active) setUrl(objectUrl);
        else URL.revokeObjectURL(objectUrl);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [mediaId]);

  if (error) return <small className="portal-form-error">{error}</small>;
  if (!url) return <small className="portal-muted">Loading attached media…</small>;
  if (kind === 'audio') return <audio controls src={url}>Audio prompt</audio>;
  if (kind === 'video') return <video controls src={url}>Video prompt</video>;
  return <img className="tutor-assessment-media-preview" src={url} alt="Assessment question option" />;
}

function formatDate(value) {
  if (!value) return 'Not started';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
}

export default function TutorAssessmentInbox({ onReviewed, refreshSignal = 0 }) {
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [submission, setSubmission] = useState(null);
  const [grades, setGrades] = useState([]);
  const [passed, setPassed] = useState('');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewNotice, setReviewNotice] = useState('');
  const [resendingId, setResendingId] = useState('');
  const [resendResults, setResendResults] = useState({});

  const refresh = async () => {
    setLoading(true);
    setError('');
    try {
      setAssignments(await getTutorAssessmentAssignments());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    getTutorAssessmentAssignments()
      .then((response) => {
        if (active) setAssignments(response);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshSignal]);

  const openSubmission = async (id) => {
    setSelectedId(id);
    setSubmission(null);
    setReviewError('');
    setReviewNotice('');
    try {
      const response = await getTutorAssessmentAssignment(id);
      setSubmission(response);
      setGrades(response.questions
        .filter((item) => !automaticallyGradedQuestionTypes.has(item.question.type))
        .map((item) => ({
          questionId: item.question.id,
          score: item.grade?.score ?? '',
          feedback: item.grade?.feedback || '',
        })));
      setReviewNotes(response.reviewNotes || '');
      setPassed(response.assignment.passed === null ? '' : String(response.assignment.passed));
    } catch (requestError) {
      setReviewError(requestError.message);
    }
  };

  const submitReview = async (event) => {
    event.preventDefault();
    if (!submission || passed === '') return;
    setReviewing(true);
    setReviewError('');
    setReviewNotice('');
    try {
      const assignmentId = submission.assignment.id;
      const result = await reviewTutorAssessment(assignmentId, {
        passed: passed === 'true',
        reviewNotes,
        grades: grades.map((grade) => ({
          ...grade,
          score: Number(grade.score),
        })),
      });

      let updatedSubmission = result?.assignment;
      if (!updatedSubmission) {
        updatedSubmission = await getTutorAssessmentAssignment(assignmentId);
        if (updatedSubmission?.assignment?.status !== 'Reviewed') {
          throw new Error(
            'The review response was empty, and the saved assessment review could not be confirmed. Refresh before retrying.'
          );
        }
      }

      setSubmission(updatedSubmission);
      if (result?.emailSent === true) {
        setReviewNotice(
          'Assessment reviewed. The application is now waiting for your final decision, and the applicant was emailed.'
        );
      } else if (result?.emailSent === false) {
        setReviewNotice(
          `Assessment review saved and the application is waiting for your final decision, but the result email failed: ${result.emailError || 'delivery status unavailable'}`
        );
      } else {
        setReviewNotice(
          'Assessment review saved and confirmed. The API did not return the result-email delivery status.'
        );
      }
      await refresh();
      await onReviewed?.();
    } catch (requestError) {
      setReviewError(requestError.message);
      await refresh();
      await onReviewed?.();
    } finally {
      setReviewing(false);
    }
  };

  const updateGrade = (questionId, field, value) => {
    setGrades((current) => current.map((grade) => grade.questionId === questionId
      ? { ...grade, [field]: value }
      : grade));
  };

  const resendInvitation = async (id) => {
    setResendingId(id);
    setError('');
    try {
      const result = await resendTutorAssessmentInvitation(id);
      setAssignments((current) => current.map((assignment) =>
        assignment.id === id ? result.assignment : assignment
      ));
      setResendResults((current) => ({ ...current, [id]: result }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setResendingId('');
    }
  };

  return (
    <section className="tutor-assessment-inbox" aria-labelledby="tutor-assessment-inbox-title">
      <div className="tutor-review-section-heading">
        <div>
          <h3 id="tutor-assessment-inbox-title">Tutor assessment inbox</h3>
          <p>Assessment candidates, one-attempt status, and manual grading.</p>
        </div>
        <button type="button" className="btn tutor-review-outline-button" onClick={refresh} disabled={loading}>
          {loading ? 'Refreshing…' : 'Refresh assessments'}
        </button>
      </div>
      {error && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{error}</p>}
      {assignments.length === 0 && !loading && !error && (
        <p className="tutor-review-empty-inline">No task assessments have been issued.</p>
      )}
      {assignments.length > 0 && (
        <div className="tutor-assessment-assignment-list">
          {assignments.map((assignment) => (
            <article className="tutor-assessment-assignment-card" key={assignment.id}>
              <div>
                <strong>{assignment.applicantName}</strong>
                <span>{assignment.subjects.join(', ')}</span>
                <small>{assignment.status} · {assignment.questionCount} questions · Issued {formatDate(assignment.createdAtUtc)}</small>
              </div>
              {assignment.status === 'Submitted' ? (
                <button type="button" className="btn btn-purple" onClick={() => openSubmission(assignment.id)}>Review answers</button>
              ) : assignment.status === 'Assigned' ? (
                <button type="button" className="btn tutor-review-outline-button" disabled={Boolean(resendingId)} onClick={() => resendInvitation(assignment.id)}>
                  {resendingId === assignment.id ? 'Sending…' : 'Resend invitation'}
                </button>
              ) : (
                <button type="button" className="btn tutor-review-outline-button" onClick={() => openSubmission(assignment.id)}>View details</button>
              )}
              {resendResults[assignment.id] && (
                <div className="tutor-assessment-resend-result">
                  <small>
                    {resendResults[assignment.id].emailQueued
                      ? 'Invitation queued for delivery; the prior link is now invalid.'
                      : resendResults[assignment.id].emailSent
                      ? 'Invitation email sent; the prior link is now invalid.'
                      : `Invitation email failed: ${resendResults[assignment.id].emailError}`}
                  </small>
                  <input
                    readOnly
                    aria-label={`Candidate link for ${assignment.applicantName}`}
                    value={resendResults[assignment.id].candidateUrl}
                    onFocus={(event) => event.target.select()}
                  />
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {selectedId && (
        <div className="tutor-review-modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !reviewing) setSelectedId('');
        }}>
          <section className="tutor-review-modal tutor-assessment-review-modal" role="dialog" aria-modal="true" aria-labelledby="tutor-assessment-review-title">
            <header className="tutor-review-modal-header">
              <div>
                <p className="tutor-review-eyebrow">Manual assessment review</p>
                <h2 id="tutor-assessment-review-title">{submission?.assignment.applicantName || 'Loading submission…'}</h2>
                {submission && <span>{submission.assignment.subjects.join(', ')} · {submission.assignment.status}</span>}
              </div>
              <button type="button" className="tutor-review-modal-close" aria-label="Close assessment review" onClick={() => setSelectedId('')} disabled={reviewing}>×</button>
            </header>
            <div className="tutor-assessment-content">
              {reviewError && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{reviewError}</p>}
              {reviewNotice && <p className="tutor-review-alert tutor-review-alert--success" role="status">{reviewNotice}</p>}
              {!submission && !reviewError && <p role="status">Loading assessment answers…</p>}
              {submission && (
                <>
                  <p className="portal-muted">
                    Started {formatDate(submission.assignment.startedAtUtc)} · Submitted {formatDate(submission.assignment.submittedAtUtc)}
                    {submission.assignment.timeLimitMinutes ? ` · ${submission.assignment.timeLimitMinutes} minute limit` : ''}
                  </p>
                  {submission.questions.map(({ question, answer, grade: savedGrade }, index) => {
                    const grade = grades.find((item) => item.questionId === question.id);
                    const isAutomaticallyGraded = automaticallyGradedQuestionTypes.has(question.type);
                    return (
                      <article className="tutor-assessment-answer-card" key={question.id}>
                        <h3>{index + 1}. {question.courseOfferingName} · {question.maxPoints} points</h3>
                        <p>{question.prompt}</p>
                        {question.promptMediaId && (
                          <MediaPreview
                            mediaId={question.promptMediaId}
                            kind={question.type === 'audio-prompt' ? 'audio' : 'video'}
                          />
                        )}
                        {['multiple-choice', 'checklist', 'image-selection'].includes(question.type) ? (
                          <div className="tutor-assessment-answer-options">
                            {question.options.map((option) => {
                              const selected = answer?.selectedOptionIds?.includes(option.id);
                              return (
                                <span className={selected ? 'is-selected' : ''} key={option.id}>
                                  {selected ? 'Selected · ' : ''}{option.text || 'Image option'}
                                  {option.mediaId && <MediaPreview mediaId={option.mediaId} kind="image" />}
                                </span>
                              );
                            })}
                            {!answer?.selectedOptionIds?.length && <p className="portal-muted">Candidate did not select an option.</p>}
                          </div>
                        ) : (
                          <p className="tutor-assessment-written-answer">{answer?.text || 'No written response provided.'}</p>
                        )}
                        {question.rubric && <p className="tutor-assessment-rubric"><strong>Private rubric:</strong> {question.rubric}</p>}
                        {submission.assignment.status !== 'Reviewed' && !isAutomaticallyGraded && (
                          <div className="tutor-assessment-grade-fields">
                            <label className="tutor-assessment-field">
                              <span>Score (0–{question.maxPoints})</span>
                              <input
                                type="number"
                                min="0"
                                max={question.maxPoints}
                                required
                                value={grade?.score ?? ''}
                                onChange={(event) => updateGrade(question.id, 'score', event.target.value)}
                              />
                            </label>
                            <label className="tutor-assessment-field">
                              <span>Feedback</span>
                              <textarea rows="2" value={grade?.feedback || ''} onChange={(event) => updateGrade(question.id, 'feedback', event.target.value)} />
                            </label>
                          </div>
                        )}
                        {isAutomaticallyGraded && savedGrade && (
                          <p><strong>Auto-grade:</strong> {savedGrade.score}/{question.maxPoints} · Exact correct-option match</p>
                        )}
                        {submission.assignment.status === 'Reviewed' && !isAutomaticallyGraded && savedGrade && (
                          <p><strong>Grade:</strong> {savedGrade.score}/{question.maxPoints} · {savedGrade.feedback || 'No question feedback'}</p>
                        )}
                      </article>
                    );
                  })}

                  {submission.assignment.status === 'Submitted' && (
                    <form className="tutor-assessment-review-form" onSubmit={submitReview}>
                      <label className="tutor-assessment-field">
                        <span>Overall outcome</span>
                        <select value={passed} onChange={(event) => setPassed(event.target.value)} required>
                          <option value="">Choose pass or fail</option>
                          <option value="true">Pass — proceed to final Academic Head review</option>
                          <option value="false">Fail</option>
                        </select>
                      </label>
                      <label className="tutor-assessment-field">
                        <span>Overall review notes</span>
                        <textarea rows="3" maxLength="4000" value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} />
                      </label>
                      <button type="submit" className="btn btn-purple" disabled={reviewing || passed === ''}>
                        {reviewing ? 'Saving review…' : 'Save manual review & email result'}
                      </button>
                    </form>
                  )}
                  {submission.assignment.status === 'Reviewed' && (
                    <p className="tutor-review-alert tutor-review-alert--success">
                      Outcome: {submission.assignment.passed ? 'Passed — awaiting final hiring decision' : 'Not passed'}.
                      {submission.reviewNotes ? ` ${submission.reviewNotes}` : ''}
                    </p>
                  )}
                </>
              )}
            </div>
            <footer className="tutor-review-modal-footer">
              <button type="button" className="btn tutor-review-outline-button" onClick={() => setSelectedId('')} disabled={reviewing}>Close</button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}
