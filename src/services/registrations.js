import { INITIAL_REGISTRATIONS } from '../data/mockStudents';
import {
  ApiUnavailableError,
  readLocalJson,
  requestApi,
  requestApiBlob,
  requestWithOfflineFallback,
  writeLocalJson,
} from './apiClient';
import { HS_GRADES, SUBJECTS } from '../data/subjects';

const STORAGE_KEY = 'registrations';

function getLocalRegistrations() {
  return readLocalJson(STORAGE_KEY, INITIAL_REGISTRATIONS).map((registration) => ({
    ...registration,
    studentEmail: registration.studentEmail || registration.email || '',
    invoiceEmail: registration.invoiceEmail || registration.email || '',
    availability: registration.availability || [],
    directorRead: registration.directorRead ?? registration.status !== 'Registered',
  }));
}

function filterPage(items, { cursor, limit, division, status, search }) {
  const searchTerm = search?.trim().toLowerCase();
  const filtered = items
    .filter((item) => !division || item.division === division)
    .filter((item) => !status || item.status === status)
    .filter((item) => !searchTerm || [
      item.studentName,
      item.studentEmail,
      item.gradeOrYear,
      ...(item.subjects || []),
    ].some((value) => String(value || '').toLowerCase().includes(searchTerm)));
  const decodedCursor = cursor ? atob(cursor) : '';
  const offset = decodedCursor.startsWith('offset:')
    ? Number.parseInt(decodedCursor.slice(7), 10)
    : 0;
  const pageItems = filtered.slice(offset, offset + limit);
  const nextCursor = offset + limit < filtered.length
    ? btoa(`offset:${offset + limit}`)
    : null;
  return { items: pageItems, nextCursor, limit, offline: true };
}

export async function getRegistrationPage(query = {}, signal) {
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
  const normalizedQuery = { limit, ...query };
  const params = new URLSearchParams();
  Object.entries(normalizedQuery).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') {
      params.set(key, String(value));
    }
  });

  const page = await requestWithOfflineFallback(
    `/api/registrations?${params.toString()}`,
    { signal },
    () => filterPage(getLocalRegistrations(), normalizedQuery)
  );
  return { ...page, offline: page.offline === true };
}

export function getRegistrationById(id, signal) {
  return requestApi(`/api/registrations/${encodeURIComponent(id)}`, { signal });
}

export function getRegistrationRenewalSource(id, signal) {
  return requestApi(
    `/api/registrations/${encodeURIComponent(id)}/renewal-source`,
    { signal }
  );
}

export function getRegistrationRenewalToken(token, signal) {
  return requestApi(`/api/registrations/renew/verify?token=${encodeURIComponent(token)}`, { signal });
}

export async function renewRegistration(payload) {
  const result = await requestApi('/api/registrations/renew', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const invoicePdf = typeof result.invoicePdf === 'string' && result.invoicePdf.length > 0
    ? new Blob([
        Uint8Array.from(
          window.atob(result.invoicePdf),
          (character) => character.charCodeAt(0),
        ),
      ], { type: 'application/pdf' })
    : null;
  return {
    ...result.registration,
    emailSent: result.emailSent,
    emailPending: result.emailPending,
    emailError: result.emailError,
    invoicePdf,
  };
}

export function getMarketingRegistrationSummary(signal) {
  return requestApi('/api/registrations/marketing-summary', { signal });
}

export async function createRegistration(payload) {
  let result;
  try {
    result = await requestApi(
      '/api/registrations',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
  } catch (error) {
    if (error instanceof ApiUnavailableError && error.message.includes('timed out')) {
      throw new ApiUnavailableError(
        'We could not confirm the registration response. It may already be saved; please contact Science Bees Admin before submitting again.',
        { cause: error }
      );
    }
    throw error;
  }
  const invoicePdf = typeof result.invoicePdf === 'string' && result.invoicePdf.length > 0
    ? new Blob([
        Uint8Array.from(
          window.atob(result.invoicePdf),
          (character) => character.charCodeAt(0),
        ),
      ], { type: 'application/pdf' })
    : null;
  return {
    ...result.registration,
    emailSent: result.emailSent,
    emailPending: result.emailPending,
    emailError: result.emailError,
    invoicePdf,
  };
}

export async function updateRegistration(id, update) {
  const registration = await requestWithOfflineFallback(
    `/api/registrations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(update),
    },
    () => {
      const updatedList = getLocalRegistrations().map((item) =>
        item.id === id ? { ...item, ...update } : item
      );
      writeLocalJson(STORAGE_KEY, updatedList);
      return updatedList.find((item) => item.id === id) || null;
    }
  );
  return registration;
}

export async function enrollRegistration(id) {
  return requestApi(`/api/registrations/${encodeURIComponent(id)}/enroll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirmedPayment: true }),
  });
}

export async function retryRegistrationEnrollment(id) {
  return requestApi(`/api/registrations/${encodeURIComponent(id)}/retry-enrollment`, {
    method: 'POST',
  });
}

export async function replaceRegistrationSubject(id, currentSubject, replacementSubject) {
  return requestApi(`/api/registrations/${encodeURIComponent(id)}/replace-subject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentSubject, replacementSubject }),
  });
}

export function getRegistrationDocument(id, documentType = 'invoice') {
  return requestApiBlob(
    `/api/registrations/${encodeURIComponent(id)}/documents/${encodeURIComponent(documentType)}`
  );
}

export async function getAvailableCourseOptions(division, gradeOrYear, intake, signal) {
  const params = new URLSearchParams({ division });
  if (gradeOrYear) params.set('gradeOrYear', gradeOrYear);
  if (intake) params.set('intake', intake);
  let options;
  try {
    options = await requestApi(
      `/api/course-offerings/available?${params.toString()}`,
      { signal }
    );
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

export function getCourseOfferings(signal) {
  return requestApi('/api/course-offerings', { signal });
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
  return requestApi(`/api/course-offerings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function rollOverSemester(academicYear, sendRenewalEmails) {
  return requestApi('/api/registrations/rollover-semester', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ academicYear, sendRenewalEmails }),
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

export async function getManagedCourseOfferings(signal) {
  const managed = await requestApi('/api/course-offerings/manage', { signal });
  return managed.map(({ offering, ...counts }) => ({ ...offering, ...counts }));
}

