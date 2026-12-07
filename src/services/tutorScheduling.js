import { requestApi } from './apiClient';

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
