import { useEffect, useState } from 'react';
import {
  getFeedbackTutors,
  submitStudentFeedback,
} from '@entities/student-feedback';
import styles from './StudentFeedbackPage.module.css';

export default function StudentFeedbackPage({ onBack }) {
  const [tutors, setTutors] = useState([]);
  const [registrationId, setRegistrationId] = useState(
    () => new URLSearchParams(window.location.search).get('registrationId') || '',
  );
  const [tutorAccountId, setTutorAccountId] = useState('');
  const [rating, setRating] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getFeedbackTutors(controller.signal)
      .then(setTutors)
      .catch((caught) => {
        if (!controller.signal.aborted) setError(caught.message);
      });
    return () => controller.abort();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await submitStudentFeedback({
        registrationId: registrationId.trim() || null,
        tutorAccountId: tutorAccountId || null,
        rating: rating ? Number(rating) : null,
        feedback,
      });
      setSuccess(true);
      setFeedback('');
      setRating('');
      setTutorAccountId('');
    } catch (caught) {
      setError(caught.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <button type="button" className={styles.back} onClick={onBack}>← Back</button>
        <h1>Student feedback</h1>
        <p>Share feedback anonymously, or link it to a registration.</p>
        {success && <p className={styles.success}>Thank you. Your feedback was submitted.</p>}
        {error && <p className={styles.error}>{error}</p>}
        <form onSubmit={handleSubmit}>
          <label>
            Registration ID (optional)
            <input value={registrationId} onChange={(event) => setRegistrationId(event.target.value)} />
          </label>
          <label>
            Tutor (optional)
            <select value={tutorAccountId} onChange={(event) => setTutorAccountId(event.target.value)}>
              <option value="">No tutor selected</option>
              {tutors.map((tutor) => (
                <option key={tutor.id} value={tutor.id}>{tutor.name}</option>
              ))}
            </select>
          </label>
          <label>
            Rating (optional)
            <select value={rating} onChange={(event) => setRating(event.target.value)}>
              <option value="">No rating</option>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Feedback
            <textarea
              required
              maxLength={2000}
              rows={6}
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
            />
          </label>
          <button type="submit" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit feedback'}
          </button>
        </form>
      </section>
    </main>
  );
}
