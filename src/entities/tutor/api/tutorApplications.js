import { requestApi, requestApiBlob } from '../../../shared/api/apiClient.js';

export function getTutorApplications(options = {}) {
  return requestApi('/api/tutor-applications', options);
}

export function getTutorFinancialMetadata(options = {}) {
  return requestApi('/api/tutor-applications/financial-metadata', options);
}

export function submitTutorApplication(application) {
  return requestApi('/api/tutor-applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(application),
  });
}

export function updateTutorApplicationStatus(id, status, reviewPath, overrideOnboarding = false) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, reviewPath, overrideOnboarding }),
  });
}

export function sendTutorOnboardingLink(id) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}/send-onboarding`, {
    method: 'POST',
  });
}

export function verifyTutorOnboarding(token, signal) {
  return requestApi(`/api/tutor-applications/onboarding/verify?token=${encodeURIComponent(token)}`, { signal });
}

export function submitTutorOnboarding(
  token,
  values,
  bankConfirmationFile,
  honeypotValue = '',
  turnstileToken = ''
) {
  const formData = new FormData();
  formData.append('token', token);
  formData.append('honeypotValue', honeypotValue);
  formData.append('turnstileToken', turnstileToken);
  Object.entries(values).forEach(([key, value]) => {
    formData.append(key, value == null ? '' : String(value));
  });
  if (bankConfirmationFile) formData.append('bankConfirmationFile', bankConfirmationFile);
  return requestApi('/api/tutor-applications/onboarding/submit', {
    method: 'POST',
    body: formData,
  });
}

export function getTutorBankingDetails(applicationId, options = {}) {
  return requestApi(
    `/api/tutor-applications/${encodeURIComponent(applicationId)}/banking-details`,
    options
  );
}

export function getTutorBankConfirmation(applicationId, options = {}) {
  return requestApi(
    `/api/tutor-applications/${encodeURIComponent(applicationId)}/bank-confirmation`,
    { ...options, responseType: 'blob' }
  );
}

export function scheduleTutorInterview(id, interviewAt) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}/interview`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ interviewAt }),
  });
}

export function completeTutorInterview(id) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}/interview/complete`, {
    method: 'POST',
  });
}

export function getTutorInterviewMeetingLinks(options = {}) {
  return requestApi('/api/tutor-interview-meeting-links', options);
}

export function createTutorInterviewMeetingLink(name, url) {
  return requestApi('/api/tutor-interview-meeting-links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, url }),
  });
}

export function setTutorInterviewMeetingLinkActive(id, isActive) {
  return requestApi(`/api/tutor-interview-meeting-links/${encodeURIComponent(id)}/active`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive }),
  });
}

export function getTutorApplicationCv(id, options = {}) {
  return requestApiBlob(`/api/tutor-applications/${encodeURIComponent(id)}/cv`, options);
}
