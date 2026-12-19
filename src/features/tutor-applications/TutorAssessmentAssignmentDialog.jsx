import { useState } from 'react';

function createQuestion(courseOfferingId) {
  return {
    courseOfferingId,
    prompt: '',
    type: 'written-response',
    maxPoints: '10',
    rubric: '',
    optionsText: '',
    saveToQuestionBank: false,
  };
}

function parseOptions(optionsText) {
  return optionsText
    .split(/\r?\n/)
    .map((option) => option.trim())
    .filter(Boolean);
}

export default function TutorAssessmentAssignmentDialog({
  application,
  onClose,
  onIssue,
}) {
  const offerings = application.courseOfferings || [];
  const [questions, setQuestions] = useState([
    createQuestion(offerings[0]?.id || ''),
  ]);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState('');
  const [issueResult, setIssueResult] = useState(null);
  const [error, setError] = useState('');
  const [issuing, setIssuing] = useState(false);

  const updateQuestion = (index, field, value) => {
    setQuestions((current) => current.map((question, questionIndex) => (
      questionIndex === index
        ? { ...question, [field]: value }
        : question
    )));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (offerings.length === 0) {
      setError('This application has no course offerings to assess.');
      return;
    }

    const invalidQuestionIndex = questions.findIndex((question) => (
      !question.courseOfferingId ||
      !question.prompt.trim() ||
      !Number.isInteger(Number(question.maxPoints)) ||
      Number(question.maxPoints) < 1 ||
      Number(question.maxPoints) > 100 ||
      (['multiple-choice', 'checklist'].includes(question.type) &&
        (parseOptions(question.optionsText).length < 2 ||
          parseOptions(question.optionsText).length > 10))
    ));
    if (invalidQuestionIndex !== -1) {
      setError(`Complete question ${invalidQuestionIndex + 1}; choice questions need 2–10 options.`);
      return;
    }

    const timeLimit = timeLimitMinutes === '' ? null : Number(timeLimitMinutes);
    if (timeLimit !== null && (!Number.isInteger(timeLimit) || timeLimit < 1 || timeLimit > 240)) {
      setError('The time limit must be between 1 and 240 minutes.');
      return;
    }

    setIssuing(true);
    try {
      const result = await onIssue({
        timeLimitMinutes: timeLimit,
        questions: questions.map((question) => ({
          questionId: null,
          saveToQuestionBank: question.saveToQuestionBank,
          newQuestion: {
            courseOfferingId: question.courseOfferingId,
            prompt: question.prompt.trim(),
            type: question.type,
            options: ['multiple-choice', 'checklist'].includes(question.type)
              ? parseOptions(question.optionsText).map((text) => ({ text, mediaId: null }))
              : [],
            promptMediaId: null,
            maxPoints: Number(question.maxPoints),
            rubric: question.rubric.trim() || null,
          },
        })),
      });
      setIssueResult(result);
    } catch (requestError) {
      setError(requestError.details === 'timeout'
        ? 'The request timed out. Check the assessment inbox before trying again; the assignment may already have been saved.'
        : requestError.message || 'The assessment could not be issued.');
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div
      className="tutor-review-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !issuing) onClose();
      }}
    >
      <section
        className="tutor-review-modal tutor-assessment-modal"
        role="dialog"
        aria-modal="true"
        aria-busy={issuing}
        aria-labelledby="tutor-assessment-assignment-title"
      >
        <form className="tutor-assessment-assignment-form" onSubmit={handleSubmit}>
          <header className="tutor-review-modal-header">
            <div>
              <p className="tutor-review-eyebrow">Further review · assessment</p>
              <h2 id="tutor-assessment-assignment-title">
                Prepare assessment for {application.applicantName}
              </h2>
              <span>{application.email}</span>
            </div>
            <button
              type="button"
              className="tutor-review-modal-close"
              aria-label="Close assessment setup"
              disabled={issuing}
              onClick={onClose}
            >
              ×
            </button>
          </header>

          <div className="tutor-assessment-content">
            {issueResult ? (
              <section className="tutor-assessment-result" aria-live="polite">
                <h3>Assessment assigned</h3>
                <p className="tutor-review-alert tutor-review-alert--success">
                  The assessment is saved and its invitation is queued for delivery.
                  The application is now on the Assessment review path.
                </p>
                {!issueResult.emailQueued && !issueResult.emailSent && issueResult.emailError && (
                  <p className="tutor-review-alert tutor-review-alert--error" role="alert">
                    {issueResult.emailError}
                  </p>
                )}
                <label className="tutor-assessment-field">
                  Candidate assessment link
                  <input
                    readOnly
                    value={issueResult.candidateUrl}
                    onFocus={(event) => event.target.select()}
                    aria-label="Candidate assessment link"
                  />
                  <small>Keep this private. It grants access to the candidate’s single assessment attempt.</small>
                </label>
              </section>
            ) : (
              <div className="tutor-assessment-builder">
                <section className="tutor-assessment-section">
                  <h3>Assessment settings</h3>
                  <p>
                    Questions must match an offering the applicant selected.
                    The candidate gets one submission attempt.
                  </p>
                  <label className="tutor-assessment-field">
                    Time limit in minutes (optional)
                    <input
                      type="number"
                      min="1"
                      max="240"
                      step="1"
                      value={timeLimitMinutes}
                      onChange={(event) => setTimeLimitMinutes(event.target.value)}
                      placeholder="No time limit"
                    />
                  </label>
                </section>

                {questions.map((question, index) => (
                  <section className="tutor-assessment-section" key={index}>
                    <div className="tutor-review-section-heading">
                      <div>
                        <h3>Question {index + 1}</h3>
                        <p>Write a response question or add selectable answer options.</p>
                      </div>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          className="btn tutor-review-outline-button"
                          onClick={() => setQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <label className="tutor-assessment-field">
                      Course offering
                      <select
                        required
                        value={question.courseOfferingId}
                        onChange={(event) => updateQuestion(index, 'courseOfferingId', event.target.value)}
                      >
                        {offerings.map((offering) => (
                          <option key={offering.id} value={offering.id}>
                            {offering.code ? `${offering.code} · ` : ''}{offering.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="tutor-assessment-field">
                      Question
                      <textarea
                        required
                        rows="3"
                        maxLength="4000"
                        value={question.prompt}
                        onChange={(event) => updateQuestion(index, 'prompt', event.target.value)}
                      />
                    </label>
                    <div className="tutor-assessment-path-choice">
                      <label className="tutor-assessment-field">
                        Answer format
                        <select
                          value={question.type}
                          onChange={(event) => updateQuestion(index, 'type', event.target.value)}
                        >
                          <option value="written-response">Written response</option>
                          <option value="multiple-choice">Multiple choice</option>
                          <option value="checklist">Select all that apply</option>
                        </select>
                      </label>
                      <label className="tutor-assessment-field">
                        Points (1–100)
                        <input
                          type="number"
                          min="1"
                          max="100"
                          step="1"
                          required
                          value={question.maxPoints}
                          onChange={(event) => updateQuestion(index, 'maxPoints', event.target.value)}
                        />
                      </label>
                    </div>
                    {['multiple-choice', 'checklist'].includes(question.type) && (
                      <label className="tutor-assessment-field">
                        Answer options (one per line; 2–10)
                        <textarea
                          required
                          rows="4"
                          value={question.optionsText}
                          onChange={(event) => updateQuestion(index, 'optionsText', event.target.value)}
                        />
                      </label>
                    )}
                    <label className="tutor-assessment-field">
                      Private grading rubric (optional)
                      <textarea
                        rows="2"
                        maxLength="4000"
                        value={question.rubric}
                        onChange={(event) => updateQuestion(index, 'rubric', event.target.value)}
                      />
                    </label>
                    <label className="tutor-assessment-check">
                      <input
                        type="checkbox"
                        checked={question.saveToQuestionBank}
                        onChange={(event) => updateQuestion(index, 'saveToQuestionBank', event.target.checked)}
                      />
                      Save this question to the question bank for future use
                    </label>
                  </section>
                ))}

                <button
                  type="button"
                  className="btn tutor-review-outline-button"
                  onClick={() => setQuestions((current) => [...current, createQuestion(offerings[0]?.id || '')])}
                >
                  Add another question
                </button>
              </div>
            )}

            {error && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{error}</p>}
          </div>

          <footer className="tutor-review-modal-footer">
            {issueResult ? (
              <button type="button" className="btn btn-purple" onClick={onClose}>Done</button>
            ) : (
              <div className="tutor-review-row-actions">
                <button
                  type="button"
                  className="btn tutor-review-outline-button"
                  disabled={issuing}
                  onClick={onClose}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-purple" disabled={issuing || offerings.length === 0}>
                  {issuing ? 'Assigning…' : 'Assign & queue invitation'}
                </button>
              </div>
            )}
          </footer>
        </form>
      </section>
    </div>
  );
}
