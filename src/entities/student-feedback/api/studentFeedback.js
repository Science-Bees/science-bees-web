import { requestApi } from '@shared/api';

export function getFeedbackTutors(signal) {
  return requestApi('/api/student-feedback/tutors', { signal });
}

export function submitStudentFeedback(payload, signal) {
  return requestApi('/api/student-feedback', {
    method: 'POST',
    body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json' },
    signal,
  });
}
