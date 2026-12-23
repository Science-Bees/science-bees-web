import { ApiUnavailableError, requestApi } from '@shared/api';
import { HS_GRADES, SUBJECTS } from '@shared/config';

export async function getAvailableCourseOptions(division, gradeOrYear, intake, signal) {
  const params = new URLSearchParams({ division });
  const normalizedLevel = division === 'HS' && typeof gradeOrYear === 'string'
    ? gradeOrYear.trim().replace(/^Grade\s+/i, '')
    : gradeOrYear;
  if (normalizedLevel) params.set('gradeOrYear', normalizedLevel);
  if (intake) params.set('intake', intake);
  let options;
  try {
    options = await requestApi(`/api/course-offerings/available?${params.toString()}`, { signal });
  } catch (error) {
    if (!(error instanceof ApiUnavailableError) || signal?.aborted) throw error;
    const levels = division === 'HS'
      ? gradeOrYear ? [gradeOrYear] : HS_GRADES
      : [gradeOrYear || 'First Year'];
    return levels.flatMap((level) => (SUBJECTS[division] || []).map((subject) => ({
      offeringId: '',
      division,
      gradeOrYear: level,
      subject,
      code: subject.replace(/\s+/g, '-').toUpperCase(),
      name: subject,
      academicYear: new Date().getFullYear(),
      term: 'FULL_YEAR',
      openForMidYearIntake: false,
      isDemo: false,
      isFallback: true,
      groups: [],
    })));
  }
  if (!Array.isArray(options) || options.some((option) => !Array.isArray(option?.groups))) {
    throw new Error(
      'The API returned an invalid course-offering response. Refresh and try again; if the problem persists, contact Science Bees Admin.'
    );
  }
  return options;
}

export function getTutorApplicationCourseOptions(division, signal) {
  const params = new URLSearchParams({ division });
  return requestApi(
    `/api/course-offerings/tutor-application-options?${params.toString()}`,
    { signal },
  );
}

export function getCourseOfferings(signal) {
  return requestApi('/api/course-offerings', { signal });
}

export async function getCourseOfferingDetails(id, signal) {
  const managed = await requestApi(
    `/api/course-offerings/${encodeURIComponent(id)}`,
    { signal },
  );
  const { offering, ...counts } = managed;
  return { ...offering, ...counts };
}

export function createCourseOffering(payload) {
  return requestApi('/api/course-offerings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateCourseOffering(id, payload) {
  return requestApi(`/api/course-offerings/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function toggleCourseOfferingStatus(id, isActive) {
  return requestApi(`/api/course-offerings/${encodeURIComponent(id)}/archive`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isActive }),
  });
}

export function deleteCourseOffering(id) {
  return requestApi(`/api/course-offerings/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function rollOverSemester(academicYear, sendRenewalEmails, fromTerm = 'S1') {
  return requestApi('/api/registrations/rollover-semester', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ academicYear, sendRenewalEmails, fromTerm }),
  });
}

export function getSemesterRolloverPreview(academicYear, fromTerm = 'S1', signal) {
  const query = new URLSearchParams({ academicYear: String(academicYear), fromTerm });
  return requestApi(`/api/registrations/rollover-preview?${query}`, { signal });
}

export async function getTutorGroups(signal) {
  return requestApi('/api/course-offerings/tutor-groups/manage', { signal });
}

export async function saveTutorGroups(groups) {
  return requestApi('/api/course-offerings/tutor-groups/manage', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groups }),
  });
}

export async function getManagedCourseOfferings(signal, filters = {}) {
  const query = new URLSearchParams({ status: filters.status || 'all' });
  for (const [key, value] of Object.entries(filters)) {
    if (key !== 'status' && value !== undefined && value !== null && value !== '') {
      query.set(key, String(value));
    }
  }
  const managed = await requestApi(
    `/api/course-offerings/manage?${query.toString()}`,
    { signal },
  );
  return managed.map(({ offering, ...counts }) => ({ ...offering, ...counts }));
}
