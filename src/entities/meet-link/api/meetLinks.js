import { requestApi } from '../../../shared/api/apiClient.js';

export function getMeetLinks(signal) {
  return requestApi('/api/meet-links', { signal });
}

export function createMeetLink(payload) {
  return requestApi('/api/meet-links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateMeetLink(id, payload) {
  return requestApi(`/api/meet-links/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function setMeetLinkStatus(id, isActive) {
  return requestApi(`/api/meet-links/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive }),
  });
}
