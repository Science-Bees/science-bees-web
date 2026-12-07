import { getApiBaseUrl, requestApi } from '../../../shared/api/apiClient.js';

export function getTutorAssessmentQuestions({ division, subject }, options = {}) {
  const query = new URLSearchParams();
  if (division) query.set('division', division);
  if (subject) query.set('subject', subject);
  return requestApi(`/api/tutor-assessments/questions?${query}`, options);
}

export function uploadTutorAssessmentMedia(file) {
  const formData = new FormData();
  formData.append('file', file);
  return requestApi('/api/tutor-assessments/media', {
    method: 'POST',
    body: formData,
  });
}

export function createTutorAssessmentAssignment(assignment) {
  return requestApi('/api/tutor-assessments/assignments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(assignment),
  });
}

export function getTutorAssessmentAssignments(options = {}) {
  return requestApi('/api/tutor-assessments/assignments', options);
}

export function getTutorAssessmentAssignment(id, options = {}) {
  return requestApi(`/api/tutor-assessments/assignments/${encodeURIComponent(id)}`, options);
}

export function resendTutorAssessmentInvitation(id) {
  return requestApi(`/api/tutor-assessments/assignments/${encodeURIComponent(id)}/resend`, {
    method: 'POST',
  });
}

export function reviewTutorAssessment(id, review) {
  return requestApi(`/api/tutor-assessments/assignments/${encodeURIComponent(id)}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(review),
  });
}

export function getCandidateTutorAssessment(token, options = {}) {
  return requestApi(`/api/tutor-assessments/candidate/${encodeURIComponent(token)}`, options);
}

export function saveCandidateTutorAssessmentAnswer(token, answer) {
  return requestApi(`/api/tutor-assessments/candidate/${encodeURIComponent(token)}/answers`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(answer),
  });
}

export function submitCandidateTutorAssessment(token) {
  return requestApi(`/api/tutor-assessments/candidate/${encodeURIComponent(token)}/submit`, {
    method: 'POST',
  });
}

export function getCandidateTutorAssessmentMediaUrl(path) {
  return `${getApiBaseUrl()}${path}`;
}
