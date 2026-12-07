import { requestApi } from '../../../shared/api/apiClient.js';

export function getMyTutorPayouts(signal) {
  return requestApi('/api/finances/my-payouts', { signal });
}

export function confirmTutorPayout(id, payload) {
  return requestApi(`/api/finances/tutor-payouts/${encodeURIComponent(id)}/confirm-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
