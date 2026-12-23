import { requestApi } from '@shared/api';

export function getTutorGroups({
  tutorAccountId,
  courseOfferingId,
  includeInactive = false,
  signal,
} = {}) {
  const query = new URLSearchParams();
  if (tutorAccountId) query.set('tutorAccountId', tutorAccountId);
  if (courseOfferingId) query.set('courseOfferingId', courseOfferingId);
  if (includeInactive) query.set('includeInactive', 'true');
  return requestApi(`/api/tutor-groups?${query.toString()}`, { signal });
}

export function getTutorGroupOverview({ includeInactive = false, signal } = {}) {
  const query = new URLSearchParams({ includeInactive: String(includeInactive) });
  return requestApi(`/api/tutor-groups/overview?${query.toString()}`, { signal });
}

export function getApprovedTutorGroupCandidates(signal) {
  return requestApi('/api/tutor-groups/approved-tutors', { signal });
}

export function assignTutorGroup(groupId, tutorApplicationId) {
  return requestApi(`/api/tutor-groups/${encodeURIComponent(groupId)}/tutor`, {
    method: 'PUT',
    body: { tutorApplicationId },
  });
}

export function createTutorGroup(payload) {
  return requestApi('/api/tutor-groups', {
    method: 'POST',
    body: payload,
  });
}

export function getAvailableTutorGroupMeetLinks(groupId, signal) {
  return requestApi(
    `/api/tutor-groups/${encodeURIComponent(groupId)}/available-meet-links`,
    { signal },
  );
}

export function assignTutorGroupMeetLink(groupId, meetLinkId) {
  return requestApi(
    `/api/tutor-groups/${encodeURIComponent(groupId)}/meeting-link`,
    { method: 'PUT', body: { meetLinkId } },
  );
}

export function getTutorGroupWhatsappAssignments(signal) {
  return requestApi('/api/operations/tutor-group-whatsapp', { signal });
}

export function setTutorGroupWhatsappLink(groupId, url) {
  return requestApi(
    `/api/operations/tutor-group-whatsapp/${encodeURIComponent(groupId)}`,
    { method: 'PUT', body: { url } },
  );
}

export function removeTutorGroupWhatsappLink(groupId) {
  return requestApi(
    `/api/operations/tutor-group-whatsapp/${encodeURIComponent(groupId)}`,
    { method: 'DELETE' },
  );
}
