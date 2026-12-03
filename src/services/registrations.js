import { INITIAL_REGISTRATIONS } from '../data/mockStudents';
import {
  createUniqueId,
  readLocalJson,
  requestWithOfflineFallback,
  writeLocalJson,
} from './apiClient';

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

export async function createRegistration(payload, billing) {
  return requestWithOfflineFallback(
    '/api/registrations',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
    () => {
      const registration = {
        ...payload,
        id: createUniqueId('SB'),
        baseAmount: billing.baseTotal,
        packageAmount: billing.packageTotal,
        additionalAmount: billing.addOnTotal || 0,
        discountAmount: billing.discountAmount || 0,
        totalAmount: billing.finalTotal,
        discountApplied: billing.discountApplied || 'None',
        status: 'Registered',
        tutorConfirmed: false,
        directorRead: false,
        createdAt: new Date().toISOString(),
      };
      writeLocalJson(STORAGE_KEY, [registration, ...getLocalRegistrations()]);
      return { ...registration, offline: true };
    }
  );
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

