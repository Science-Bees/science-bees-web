import { requestApi } from '@shared/api';

export function getMyTutorTeachingSetup(signal) {
  return requestApi('/api/tutor-availability/mine', { signal });
}

export function getTutorAvailabilityOverview(signal) {
  return requestApi('/api/tutor-availability', { signal });
}

export function getTutorAvailabilitySummary(signal) {
  return requestApi('/api/tutor-availability/summary', { signal });
}

export function syncTutorModuleAssignment(tutorAccountId) {
  return requestApi(
    `/api/tutor-availability/${encodeURIComponent(tutorAccountId)}/sync`,
    { method: 'POST' },
  );
}

export function moveTutorAvailabilityToGroup(tutorAccountId, groupId) {
  return requestApi(
    `/api/tutor-availability/${encodeURIComponent(tutorAccountId)}/group`,
    { method: 'PUT', body: { groupId } },
  );
}

export function saveMyTutorAvailability(slots) {
  return requestApi('/api/tutor-availability/mine', {
    method: 'PUT',
    body: { slots },
  });
}
