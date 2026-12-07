import { useEffect, useState } from 'react';
import { createTutorAssessmentAssignment, getTutorAssessmentQuestions, uploadTutorAssessmentMedia } from '../../entities/tutor/api/tutorAssessments.js';

const QUESTION_TYPES = [
  { id: 'written-response', label: 'Written response' },
  { id: 'multiple-choice', label: 'Multiple choice' },
  { id: 'checklist', label: 'Checklist' },
  { id: 'image-selection', label: 'Image selection' },
  { id: 'audio-prompt', label: 'Audio prompt + written answer' },
  { id: 'video-prompt', label: 'Video prompt + written answer' },
];

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

function createImageOption() {
  return { text: '', mediaId: '', fileName: '' };
}

function formatLocalDateTimeInput(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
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

export default function TutorAssessmentWorkflow({
  application,
  onClose,
  onInterview,
  onAssigned,
  interviewOnly = false,
}) {
  const [path, setPath] = useState(interviewOnly ? 'interview' : 'choose');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [result, setResult] = useState(null);
  const [interviewAt, setInterviewAt] = useState('');
  const [interviewSavedAt, setInterviewSavedAt] = useState('');
  const [minimumInterviewAt, setMinimumInterviewAt] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState([]);
  const [questionBank, setQuestionBank] = useState({});
  const [loadingSubjects, setLoadingSubjects] = useState([]);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [newQuestions, setNewQuestions] = useState([]);
  const [questionSubject, setQuestionSubject] = useState('');
  const [questionType, setQuestionType] = useState(QUESTION_TYPES[0].id);
  const [prompt, setPrompt] = useState('');
  const [maxPoints, setMaxPoints] = useState(10);
  const [rubric, setRubric] = useState('');
  const [optionsText, setOptionsText] = useState('');
  const [imageOptions, setImageOptions] = useState([createImageOption(), createImageOption()]);
  const [promptMedia, setPromptMedia] = useState(null);
  const [saveToQuestionBank, setSaveToQuestionBank] = useState(true);
  const [timeLimit, setTimeLimit] = useState('');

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

  const subjects = [...new Set((application.subjects || []).filter(Boolean))];
  const filteredBankSelections = selectedQuestionIds.filter((id) =>
    selectedSubjects.some((subject) =>
      (questionBank[subject] || []).some((question) => question.id === id)
    )
  );
  const assessmentQuestionCount = filteredBankSelections.length + newQuestions.length;

  const toggleSubject = async (subject) => {
    setError('');
    if (selectedSubjects.includes(subject)) {
      setSelectedSubjects((current) => current.filter((item) => item !== subject));
      setSelectedQuestionIds((current) => current.filter((id) =>
        !(questionBank[subject] || []).some((question) => question.id === id)
      ));
      setNewQuestions((current) => current.filter((item) => item.question.subject !== subject));
      setQuestionSubject((current) => current === subject
        ? selectedSubjects.find((item) => item !== subject) || ''
        : current);
      return;
    }

    setSelectedSubjects((current) => [...current, subject]);
    if (!Object.hasOwn(questionBank, subject)) {
      setLoadingSubjects((current) => [...current, subject]);
      try {
        const questions = await getTutorAssessmentQuestions({
          division: application.division,
          subject,
        });
        setQuestionBank((current) => ({ ...current, [subject]: questions }));
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setLoadingSubjects((current) => current.filter((item) => item !== subject));
      }
    }
    setQuestionSubject((current) => current || subject);
  };

  const uploadMedia = async (file, expectedKind) => {
    if (!file) return null;
    if (file.size > MAX_MEDIA_BYTES) {
      throw new Error('Assessment media must be 5 MB or smaller.');
    }
    if (!file.type.startsWith(`${expectedKind}/`)) {
      throw new Error(`Choose a valid ${expectedKind} file.`);
    }
    return uploadTutorAssessmentMedia(file);
  };

  const handlePromptFile = async (file) => {
    setError('');
    setPromptMedia(null);
    if (!file) return;
    const expectedKind = questionType === 'audio-prompt' ? 'audio' : 'video';
    setBusy(true);
    try {
      const media = await uploadMedia(file, expectedKind);
      if (media) setPromptMedia(media);
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setBusy(false);
    }
  };

  const handleImageFile = async (index, file) => {
    setError('');
    if (!file) return;
    setBusy(true);
    try {
      const media = await uploadMedia(file, 'image');
      if (media) {
        setImageOptions((current) => current.map((option, optionIndex) =>
          optionIndex === index
            ? { ...option, mediaId: media.id, fileName: media.fileName }
            : option
        ));
      }
    } catch (uploadError) {
      setError(uploadError.message);
    } finally {
      setBusy(false);
    }
  };

  const addNewQuestion = (event) => {
    event.preventDefault();
    setError('');
    const subject = questionSubject || selectedSubjects[0];
    if (!subject || !selectedSubjects.includes(subject)) {
      setError('Select a subject/module for this question and include it in the assessment.');
      return;
    }
    const choicesType = ['multiple-choice', 'checklist', 'image-selection'].includes(questionType);
    const options = questionType === 'image-selection'
      ? imageOptions.map(({ text, mediaId }) => ({ text: text.trim(), mediaId }))
      : choicesType
        ? optionsText.split('\n').map((text) => ({ text: text.trim(), mediaId: null })).filter((option) => option.text)
        : [];
    if (choicesType && (options.length < 2 || options.length > 10)) {
      setError('Choice questions need between 2 and 10 options.');
      return;
    }
    if (questionType === 'image-selection' && options.some((option) => !option.mediaId)) {
      setError('Upload an image for every image-selection option.');
      return;
    }
    if (['audio-prompt', 'video-prompt'].includes(questionType) && !promptMedia) {
      setError('Upload an audio or video prompt file first.');
      return;
    }

    const question = {
      division: application.division,
      subject,
      prompt: prompt.trim(),
      type: questionType,
      options,
      promptMediaId: promptMedia?.id || null,
      maxPoints: Number(maxPoints),
      rubric: rubric.trim() || null,
    };
    if (!question.prompt) {
      setError('Enter the question prompt or instructions.');
      return;
    }
    setNewQuestions((current) => [...current, {
      id: `draft-${Date.now()}-${current.length}`,
      question,
      saveToQuestionBank,
    }]);
    setPrompt('');
    setRubric('');
    setOptionsText('');
    setPromptMedia(null);
    setImageOptions([createImageOption(), createImageOption()]);
  };

  const startInterview = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const selectedTime = new Date(interviewAt);
      if (!interviewAt || Number.isNaN(selectedTime.getTime()) ||
          selectedTime.getTime() < Date.now() + 72 * 60 * 60 * 1000) {
        throw new Error('Choose an interview time at least 3 days from now.');
      }

      const reviewResult = await onInterview(application.id, toDateTimeOffset(interviewAt));
      if (!reviewResult?.application) {
        throw new Error('The interview schedule was not returned. Refresh applications and try again.');
      }

      setInterviewSavedAt(reviewResult.application.interviewAt || interviewAt);
      if (reviewResult.emailError) {
        setError(`Interview path saved, but the invitation email was not sent: ${reviewResult.emailError}`);
      } else if (reviewResult.emailSent) {
        setNotice(`${application.applicantName}'s interview was scheduled and an email was sent.`);
      } else {
        setNotice(`${application.applicantName}'s interview was scheduled.`);
      }
      setPath('complete');
    } catch (reviewError) {
      setError(reviewError.message || 'The interview could not be scheduled.');
    } finally {
      setBusy(false);
    }
  };

  const issueAssessment = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const questions = [
        ...filteredBankSelections.map((questionId) => ({
          questionId,
          newQuestion: null,
          saveToQuestionBank: false,
        })),
        ...newQuestions.map(({ question, saveToQuestionBank: save }) => ({
          questionId: null,
          newQuestion: question,
          saveToQuestionBank: save,
        })),
      ];
      const issued = await createTutorAssessmentAssignment({
        applicationId: application.id,
        questions,
        timeLimitMinutes: timeLimit ? Number(timeLimit) : null,
      });
      setResult(issued);
      setPath('complete');
      await onAssigned();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const copyCandidateUrl = async () => {
    try {
      await navigator.clipboard.writeText(result.candidateUrl);
      setNotice('Candidate assessment link copied.');
    } catch {
      setNotice('Copy is unavailable in this browser. Select and copy the assessment link below.');
    }
  };

  return (
    <div className="tutor-review-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section className="tutor-review-modal tutor-assessment-modal" role="dialog" aria-modal="true" aria-labelledby="tutor-assessment-title">
        <header className="tutor-review-modal-header">
          <div>
            <p className="tutor-review-eyebrow">Further review · {application.division}</p>
            <h2 id="tutor-assessment-title">{application.applicantName}</h2>
            <span>{application.email} · {(application.subjects || []).join(', ')}</span>
          </div>
          <button type="button" className="tutor-review-modal-close" aria-label="Close assessment workflow" onClick={onClose} disabled={busy}>×</button>
        </header>

        <div className="tutor-assessment-content">
          {error && <p className="tutor-review-alert tutor-review-alert--error" role="alert">{error}</p>}
          {notice && <p className="tutor-review-alert tutor-review-alert--success" role="status">{notice}</p>}

          {path === 'choose' && (
            <div className="tutor-assessment-path-choice">
              <p>Choose exactly one further-review path for this applicant.</p>
              <button type="button" className="btn btn-purple" onClick={() => setPath('interview')} disabled={busy}>
                Schedule interview
              </button>
              <button type="button" className="btn tutor-review-outline-button" onClick={() => setPath('assessment')} disabled={busy}>
                Create subject assessment
              </button>
            </div>
          )}

          {path === 'interview' && (
            <form className="tutor-assessment-interview-form" onSubmit={startInterview}>
              <p>
                Choose an interview time at least 3 days from now. The time is interpreted in your local timezone.
                {application.interviewAt ? ` Current schedule: ${formatInterviewTime(application.interviewAt)}.` : ''}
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
              <div className="tutor-review-row-actions">
                <button type="submit" className="btn btn-purple" disabled={busy || !interviewAt}>
                  {busy ? 'Saving and emailing…' : application.interviewAt ? 'Reschedule interview' : 'Schedule and invite'}
                </button>
                {!interviewOnly && (
                  <button type="button" className="btn tutor-review-outline-button" onClick={() => setPath('choose')} disabled={busy}>
                    Back
                  </button>
                )}
              </div>
            </form>
          )}

          {path === 'assessment' && (
            <form onSubmit={issueAssessment} className="tutor-assessment-builder">
              <section className="tutor-assessment-section">
                <h3>1. Choose subjects/modules to assess</h3>
                <p className="portal-muted">Only subjects selected in this tutor application can be assessed.</p>
                <div className="tutor-assessment-subjects">
                  {subjects.map((subject) => (
                    <label className="tutor-assessment-check" key={subject}>
                      <input type="checkbox" checked={selectedSubjects.includes(subject)} onChange={() => toggleSubject(subject)} />
                      <span>{subject}</span>
                    </label>
                  ))}
                </div>
              </section>

              {selectedSubjects.map((subject) => (
                <section className="tutor-assessment-section" key={subject}>
                  <h3>{subject} · Question bank</h3>
                  {loadingSubjects.includes(subject) && <p className="portal-muted" role="status">Loading reusable questions…</p>}
                  {!loadingSubjects.includes(subject) && (questionBank[subject] || []).length === 0 && (
                    <p className="portal-muted">No saved questions for this subject yet.</p>
                  )}
                  {(questionBank[subject] || []).map((question) => (
                    <label className="tutor-assessment-bank-question" key={question.id}>
                      <input
                        type="checkbox"
                        checked={selectedQuestionIds.includes(question.id)}
                        onChange={() => setSelectedQuestionIds((current) => current.includes(question.id)
                          ? current.filter((id) => id !== question.id)
                          : [...current, question.id])}
                      />
                      <span>
                        <strong>{question.prompt}</strong>
                        <small>{QUESTION_TYPES.find((type) => type.id === question.type)?.label || question.type} · {question.maxPoints} points</small>
                      </span>
                    </label>
                  ))}
                </section>
              ))}

              <section className="tutor-assessment-section">
                <h3>2. Add a new question</h3>
                <label className="tutor-assessment-field">
                  <span>Subject/module</span>
                  <select value={questionSubject} onChange={(event) => setQuestionSubject(event.target.value)} required>
                    <option value="">Choose a selected subject/module</option>
                    {selectedSubjects.map((subject) => <option value={subject} key={subject}>{subject}</option>)}
                  </select>
                </label>
                <label className="tutor-assessment-field">
                  <span>Question format</span>
                  <select value={questionType} onChange={(event) => {
                    setQuestionType(event.target.value);
                    setPromptMedia(null);
                  }}>
                    {QUESTION_TYPES.map((type) => <option value={type.id} key={type.id}>{type.label}</option>)}
                  </select>
                </label>
                <label className="tutor-assessment-field">
                  <span>Question prompt / instructions</span>
                  <textarea rows="3" maxLength="4000" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
                </label>

                {['multiple-choice', 'checklist'].includes(questionType) && (
                  <label className="tutor-assessment-field">
                    <span>Answer options (one per line)</span>
                    <textarea rows="4" value={optionsText} onChange={(event) => setOptionsText(event.target.value)} placeholder={'First option\nSecond option'} />
                  </label>
                )}

                {questionType === 'image-selection' && (
                  <div className="tutor-assessment-image-options">
                    {imageOptions.map((option, index) => (
                      <div className="tutor-assessment-image-option" key={index}>
                        <label className="tutor-assessment-field">
                          <span>Option {index + 1} label (optional)</span>
                          <input value={option.text} onChange={(event) => setImageOptions((current) => current.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, text: event.target.value } : item
                          ))} />
                        </label>
                        <label className="tutor-assessment-field">
                          <span>Option {index + 1} image</span>
                          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleImageFile(index, event.target.files?.[0])} />
                        </label>
                        {option.fileName && <small>{option.fileName} uploaded</small>}
                        {imageOptions.length > 2 && (
                          <button type="button" className="tutor-review-clear-filter" onClick={() => setImageOptions((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                            Remove option
                          </button>
                        )}
                      </div>
                    ))}
                    <button type="button" className="btn tutor-review-outline-button" onClick={() => setImageOptions((current) => [...current, createImageOption()])} disabled={imageOptions.length >= 10}>
                      Add image option
                    </button>
                  </div>
                )}

                {['audio-prompt', 'video-prompt'].includes(questionType) && (
                  <label className="tutor-assessment-field">
                    <span>{questionType === 'audio-prompt' ? 'Audio prompt file' : 'Video prompt file'} (up to 5 MB)</span>
                    <input
                      type="file"
                      accept={questionType === 'audio-prompt' ? 'audio/*' : 'video/mp4,video/webm'}
                      onChange={(event) => handlePromptFile(event.target.files?.[0])}
                    />
                    {promptMedia && <small>{promptMedia.fileName} uploaded</small>}
                  </label>
                )}

                <label className="tutor-assessment-field">
                  <span>Maximum points</span>
                  <input type="number" min="1" max="100" value={maxPoints} onChange={(event) => setMaxPoints(event.target.value)} />
                </label>
                <label className="tutor-assessment-field">
                  <span>Private grading rubric (not shown to the candidate)</span>
                  <textarea rows="2" maxLength="4000" value={rubric} onChange={(event) => setRubric(event.target.value)} />
                </label>
                <label className="tutor-assessment-check">
                  <input type="checkbox" checked={saveToQuestionBank} onChange={(event) => setSaveToQuestionBank(event.target.checked)} />
                  <span>Save this question in the subject question bank for reuse</span>
                </label>
                <button type="button" className="btn tutor-review-outline-button" onClick={addNewQuestion}>
                  Add question to this assessment
                </button>
              </section>

              {newQuestions.length > 0 && (
                <section className="tutor-assessment-section">
                  <h3>New questions in this assessment</h3>
                  {newQuestions.map((item, index) => (
                    <div className="tutor-assessment-draft" key={item.id}>
                      <span><strong>{item.question.subject}:</strong> {item.question.prompt}</span>
                      <small>{item.saveToQuestionBank ? 'Will be saved for reuse' : 'Assessment only'}</small>
                      <button type="button" className="tutor-review-clear-filter" onClick={() => setNewQuestions((current) => current.filter((_, itemIndex) => itemIndex !== index))}>
                        Remove
                      </button>
                    </div>
                  ))}
                </section>
              )}

              <section className="tutor-assessment-section">
                <h3>3. Assignment settings</h3>
                <label className="tutor-assessment-field">
                  <span>Overall time limit (optional, minutes)</span>
                  <input type="number" min="1" max="240" value={timeLimit} onChange={(event) => setTimeLimit(event.target.value)} placeholder="No time limit" />
                </label>
                <p className="portal-muted">{assessmentQuestionCount} question{assessmentQuestionCount === 1 ? '' : 's'} selected. The candidate can make one submission; answers autosave while they work.</p>
              </section>

              <footer className="tutor-assessment-footer">
                <button type="button" className="btn tutor-review-outline-button" onClick={() => setPath('choose')} disabled={busy}>Back</button>
                <button type="submit" className="btn btn-purple" disabled={busy || assessmentQuestionCount === 0 || selectedSubjects.length === 0}>
                  {busy ? 'Issuing assessment…' : 'Issue assessment & email candidate'}
                </button>
              </footer>
            </form>
          )}

          {path === 'complete' && result && (
            <section className="tutor-assessment-result">
              <h3>Assessment assigned</h3>
              {result.emailSent
                ? <p role="status">The candidate received the assessment invitation by email.</p>
                : <p className="tutor-review-alert tutor-review-alert--error" role="alert">The assessment was assigned, but the invitation email failed: {result.emailError}</p>}
              <label className="tutor-assessment-field">
                <span>Candidate link (shown once; copy it if email delivery failed)</span>
                <input readOnly value={result.candidateUrl} onFocus={(event) => event.target.select()} />
              </label>
              <button type="button" className="btn tutor-review-outline-button" onClick={copyCandidateUrl}>Copy candidate link</button>
            </section>
          )}

          {path === 'complete' && !result && (
            <section className="tutor-assessment-result">
              <h3>Interview scheduled</h3>
              <p>Scheduled for {formatInterviewTime(interviewSavedAt)}.</p>
            </section>
          )}
        </div>

        <footer className="tutor-review-modal-footer">
          <button type="button" className="btn tutor-review-outline-button" onClick={onClose} disabled={busy}>Close</button>
        </footer>
      </section>
    </div>
  );
}
