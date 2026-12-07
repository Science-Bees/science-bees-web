import { requestApi } from '../../../shared/api/apiClient.js';

export function getTutorAvailability(signal) {
  return requestApi('/api/tutor-availability', { signal });
}

export function createTutorAvailability(payload) {
  return requestApi('/api/tutor-availability', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
