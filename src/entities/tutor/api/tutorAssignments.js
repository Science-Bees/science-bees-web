import { requestApi } from '../../../shared/api/apiClient.js';

export function getTutorAssignments(signal) {
  return requestApi('/api/tutor-assignments', { signal });
}

export function createTutorAssignment(payload) {
  return requestApi('/api/tutor-assignments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteTutorAssignment(id) {
  return requestApi(`/api/tutor-assignments/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
