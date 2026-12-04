import { requestApi, requestApiBlob } from '../services/apiClient';

export function getTutorApplications(options = {}) {
  return requestApi('/api/tutor-applications', options);
}

export function submitTutorApplication(application) {
  return requestApi('/api/tutor-applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(application),
  });
}

export function updateTutorApplicationStatus(id, status, reviewPath) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status, reviewPath }),
  });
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
