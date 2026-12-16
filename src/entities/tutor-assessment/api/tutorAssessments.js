import { API_BASE_URL, requestApi, requestApiBlob } from '@shared/api';

export function getTutorAssessmentQuestions(options = {}) {
  const { courseOfferingId, ...requestOptions } = options;
  return requestApi('/api/tutor-assessments/questions', {
    ...requestOptions,
    query: { courseOfferingId },
  });
}

export function createTutorAssessmentQuestion(question) {
  return requestApi('/api/tutor-assessments/questions', {
    method: 'POST',
    body: question,
  });
}

export function uploadTutorAssessmentMedia(file) {
  const formData = new FormData();
  formData.append('file', file);
  return requestApi('/api/tutor-assessments/media', {
    method: 'POST',
    body: formData,
  });
}

export function getTutorAssessmentMedia(mediaId, options = {}) {
  return requestApiBlob(
    `/api/tutor-assessments/media/${encodeURIComponent(mediaId)}`,
    options
  );
}

export function createTutorAssessmentAssignment(assignment) {
  return requestApi('/api/tutor-assessments/assignments', {
    method: 'POST',
    body: assignment,
  });
}

export function getTutorAssessmentAssignments(options = {}) {
  return requestApi('/api/tutor-assessments/assignments', options);
}

export function getTutorAssessmentAssignment(id, options = {}) {
  return requestApi(
    `/api/tutor-assessments/assignments/${encodeURIComponent(id)}`,
    options
  );
}

export function resendTutorAssessmentInvitation(id) {
  return requestApi(
    `/api/tutor-assessments/assignments/${encodeURIComponent(id)}/resend`,
    { method: 'POST' }
  );
}

export function reviewTutorAssessment(id, review) {
  return requestApi(
    `/api/tutor-assessments/assignments/${encodeURIComponent(id)}/review`,
    { method: 'POST', body: review }
  );
}

export function getCandidateTutorAssessment(token, options = {}) {
  return requestApi(
    `/api/tutor-assessments/candidate/${encodeURIComponent(token)}`,
    options
  );
}

export function saveCandidateTutorAssessmentAnswer(token, answer) {
  return requestApi(
    `/api/tutor-assessments/candidate/${encodeURIComponent(token)}/answers`,
    { method: 'PUT', body: answer }
  );
}

export function submitCandidateTutorAssessment(token) {
  return requestApi(
    `/api/tutor-assessments/candidate/${encodeURIComponent(token)}/submit`,
    { method: 'POST' }
  );
}

export function getCandidateTutorAssessmentMediaUrl(path) {
  return `${API_BASE_URL}${path}`;
}
