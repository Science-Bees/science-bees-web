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

export function updateTutorApplicationStatus(id, status) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}

export function getTutorApplicationCv(id, options = {}) {
  return requestApiBlob(`/api/tutor-applications/${encodeURIComponent(id)}/cv`, options);
}
