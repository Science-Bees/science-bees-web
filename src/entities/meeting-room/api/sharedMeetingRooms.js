import { requestApi } from '@shared/api';

export function getInterviewMeetingLinks(options = {}) {
  return requestApi('/api/google-meet-links/interview', options);
}

export function createInterviewMeetingLink(name, url) {
  return requestApi('/api/google-meet-links/interview', {
    method: 'POST',
    body: { name, url },
  });
}

export function updateInterviewMeetingLink(id, name, url) {
  return requestApi(`/api/google-meet-links/interview/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: { name, url },
  });
}

export function setInterviewMeetingLinkActive(id, isActive) {
  return requestApi(
    `/api/google-meet-links/interview/${encodeURIComponent(id)}/active`,
    { method: 'PATCH', body: { isActive } },
  );
}

export function getOperationsMeetingRooms(options = {}) {
  return requestApi('/api/operations/meeting-rooms', options);
}

export function createOperationsMeetingRoom(name, url) {
  return requestApi('/api/operations/meeting-rooms', {
    method: 'POST',
    body: { name, url },
  });
}

export function updateOperationsMeetingRoom(id, name, url) {
  return requestApi(`/api/operations/meeting-rooms/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: { name, url },
  });
}

export function setOperationsMeetingRoomActive(id, isActive) {
  return requestApi(
    `/api/operations/meeting-rooms/${encodeURIComponent(id)}/active`,
    { method: 'PATCH', body: { isActive } },
  );
}
