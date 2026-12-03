import { getApiBaseUrl, requestApi } from '../services/apiClient';

export function getTutorApplications() {
  return requestApi('/api/tutor-applications');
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

export function getTutorApplicationCvUrl(id) {
  return `${getApiBaseUrl()}/api/tutor-applications/${encodeURIComponent(id)}/cv`;
}
