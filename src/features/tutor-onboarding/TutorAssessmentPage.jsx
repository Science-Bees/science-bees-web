import { useEffect, useRef, useState } from 'react';
import {
  getCandidateTutorAssessment,
  getCandidateTutorAssessmentMediaUrl,
  saveCandidateTutorAssessmentAnswer,
  submitCandidateTutorAssessment,
} from '../../entities/tutor/api/tutorAssessments.js';

function toAnswerMap(answers = []) {
  return Object.fromEntries(answers.map((answer) => [answer.questionId, {
    text: answer.text || '',
    selectedOptionIds: answer.selectedOptionIds || [],
  }]));
}

function formatTime(seconds) {
  if (seconds === null || seconds === undefined) return '';
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

export default function TutorAssessmentPage({ token }) {
  const [assessment, setAssessment] = useState(null);
  const [answers, setAnswers] = useState({});
  const [secondsRemaining, setSecondsRemaining] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const pendingAnswers = useRef({});
  const saveTimer = useRef(null);

  useEffect(() => {
    let active = true;
    if (!token) return undefined;

    getCandidateTutorAssessment(token)
      .then((response) => {
        if (!active) return;
        setAssessment(response);
        setAnswers(toAnswerMap(response.answers));
        setSecondsRemaining(response.secondsRemaining);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [token]);

  const savePendingAnswers = async () => {
    const queued = Object.entries(pendingAnswers.current);
    if (queued.length === 0) return true;

    setSaving(true);
    setSaveMessage('');
    for (const [questionId, answer] of queued) {
      try {
        await saveCandidateTutorAssessmentAnswer(token, {
          questionId,
          text: answer.text || null,
          selectedOptionIds: answer.selectedOptionIds || [],
        });
        if (pendingAnswers.current[questionId] === answer) {
          delete pendingAnswers.current[questionId];
        }
      } catch (requestError) {
        setError(`Your latest answer could not be saved: ${requestError.message}`);
        setSaving(false);
        return false;
      }
    }

    setSaving(false);
    setSaveMessage('All answers saved.');
    return true;
  };

  useEffect(() => {
    if (assessment?.status !== 'In Progress' || secondsRemaining === null) return undefined;
    if (secondsRemaining <= 0) {
      getCandidateTutorAssessment(token)
        .then((response) => setAssessment(response))
        .catch((requestError) => setError(requestError.message));
      return undefined;
    }
    const timer = window.setTimeout(() => setSecondsRemaining((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [assessment?.status, secondsRemaining, token]);

  const updateAnswer = (questionId, answer) => {
    setAnswers((current) => ({ ...current, [questionId]: answer }));
    pendingAnswers.current[questionId] = answer;
    setSaveMessage('Saving…');
    setError('');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      savePendingAnswers();
    }, 700);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError('');
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    const saved = await savePendingAnswers();
    if (!saved) {
      setSubmitting(false);
      return;
    }
    try {
      const response = await submitCandidateTutorAssessment(token);
      setAssessment(response);
      setSecondsRemaining(response.secondsRemaining);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const canAnswer = assessment?.status === 'In Progress';

  return (
    <main className="candidate-assessment-shell">
      <section className="candidate-assessment-card">
        <p className="candidate-assessment-eyebrow">Science Bees · Tutor recruitment</p>
        <h1>Tutor subject assessment</h1>
        {!token && <p className="candidate-assessment-alert" role="alert">This assessment link is missing its access token.</p>}
        {loading && token && <p role="status">Loading your assessment…</p>}
        {error && <p className="candidate-assessment-alert" role="alert">{error}</p>}

        {assessment && (
          <>
            <p className="candidate-assessment-intro">Hello {assessment.applicantName}. Complete the questions below; your answers are saved as you work.</p>
            {canAnswer && secondsRemaining !== null && (
              <div className={`candidate-assessment-timer${secondsRemaining < 60 ? ' is-warning' : ''}`} role="timer" aria-live="polite">
                Time remaining <strong>{formatTime(secondsRemaining)}</strong>
              </div>
            )}

            {assessment.status === 'Submitted' && (
              <p className="candidate-assessment-state" role="status">Your assessment has been submitted for manual review.</p>
            )}
            {assessment.status === 'Reviewed' && (
              <p className={`candidate-assessment-state${assessment.result === 'Passed' ? ' is-success' : ' is-failed'}`} role="status">
                Your assessment result: <strong>{assessment.result}</strong>.
                {assessment.result === 'Passed' && ' Your application is moving to the final Academic Head review; this is not a hiring confirmation.'}
              </p>
            )}

            {assessment.questions.map((question, index) => {
              const answer = answers[question.id] || { text: '', selectedOptionIds: [] };
              return (
                <article className="candidate-assessment-question" key={question.id}>
                  <h2>Question {index + 1}</h2>
                  <p>{question.prompt}</p>
                  {question.promptMediaUrl && question.type === 'audio-prompt' && (
                    <audio controls src={getCandidateTutorAssessmentMediaUrl(question.promptMediaUrl)}>Audio question prompt</audio>
                  )}
                  {question.promptMediaUrl && question.type === 'video-prompt' && (
                    <video controls src={getCandidateTutorAssessmentMediaUrl(question.promptMediaUrl)}>Video question prompt</video>
                  )}

                  {['multiple-choice', 'image-selection'].includes(question.type) && (
                    <div className="candidate-assessment-options">
                      {question.options.map((option) => (
                        <label className="candidate-assessment-option" key={option.id}>
                          <input
                            type="radio"
                            name={question.id}
                            checked={answer.selectedOptionIds.includes(option.id)}
                            disabled={!canAnswer}
                            onChange={() => updateAnswer(question.id, { text: '', selectedOptionIds: [option.id] })}
                          />
                          {option.mediaUrl && (
                            <img src={getCandidateTutorAssessmentMediaUrl(option.mediaUrl)} alt={option.text || 'Answer option'} />
                          )}
                          {option.text && <span>{option.text}</span>}
                        </label>
                      ))}
                    </div>
                  )}

                  {question.type === 'checklist' && (
                    <div className="candidate-assessment-options">
                      {question.options.map((option) => (
                        <label className="candidate-assessment-option" key={option.id}>
                          <input
                            type="checkbox"
                            checked={answer.selectedOptionIds.includes(option.id)}
                            disabled={!canAnswer}
                            onChange={(event) => {
                              const selectedOptionIds = event.target.checked
                                ? [...answer.selectedOptionIds, option.id]
                                : answer.selectedOptionIds.filter((id) => id !== option.id);
                              updateAnswer(question.id, { text: '', selectedOptionIds });
                            }}
                          />
                          <span>{option.text}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {['written-response', 'audio-prompt', 'video-prompt'].includes(question.type) && (
                    <label className="candidate-assessment-answer">
                      <span className="visually-hidden">Answer to question {index + 1}</span>
                      <textarea
                        rows="5"
                        maxLength="10000"
                        value={answer.text}
                        disabled={!canAnswer}
                        onChange={(event) => updateAnswer(question.id, { text: event.target.value, selectedOptionIds: [] })}
                        placeholder="Write your response…"
                      />
                    </label>
                  )}
                </article>
              );
            })}

            {canAnswer && (
              <div className="candidate-assessment-actions">
                <span aria-live="polite">{saving ? 'Saving answers…' : saveMessage}</span>
                <button type="button" className="btn btn-purple" onClick={handleSubmit} disabled={submitting || saving}>
                  {submitting ? 'Submitting…' : 'Submit assessment'}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
