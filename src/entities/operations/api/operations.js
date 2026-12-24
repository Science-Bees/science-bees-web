import { requestApi } from '@shared/api';

export function getSessionDeliveryLogs({
  fromUtc,
  toUtc,
  status,
  signal,
} = {}) {
  const query = new URLSearchParams();
  if (fromUtc) query.set('fromUtc', fromUtc);
  if (toUtc) query.set('toUtc', toUtc);
  if (status) query.set('status', status);
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return requestApi(`/api/operations/session-delivery-logs${suffix}`, { signal });
}

export function getSessionComplianceSummary({
  fromDateSast,
  toDateSast,
  signal,
} = {}) {
  const query = new URLSearchParams();
  if (fromDateSast) query.set('fromDateSast', fromDateSast);
  if (toDateSast) query.set('toDateSast', toDateSast);
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return requestApi(`/api/operations/session-compliance/summary${suffix}`, { signal });
}

export function getMissingSessionChasePage({
  fromDateSast,
  toDateSast,
  page = 1,
  pageSize = 25,
  signal,
} = {}) {
  const query = new URLSearchParams();
  if (fromDateSast) query.set('fromDateSast', fromDateSast);
  if (toDateSast) query.set('toDateSast', toDateSast);
  query.set('page', String(page));
  query.set('pageSize', String(pageSize));
  return requestApi(`/api/operations/session-compliance/missing?${query}`, { signal });
}

export function getSessionQaSummary({ fromDateSast, toDateSast, signal } = {}) {
  const query = new URLSearchParams();
  if (fromDateSast) query.set('fromDateSast', fromDateSast);
  if (toDateSast) query.set('toDateSast', toDateSast);
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return requestApi(`/api/operations/session-qa/summary${suffix}`, { signal });
}

export function getSessionQaLogs({
  fromDateSast,
  toDateSast,
  page = 1,
  pageSize = 100,
  signal,
} = {}) {
  const query = new URLSearchParams();
  if (fromDateSast) query.set('fromDateSast', fromDateSast);
  if (toDateSast) query.set('toDateSast', toDateSast);
  query.set('page', String(page));
  query.set('pageSize', String(pageSize));
  return requestApi(`/api/operations/session-qa/logs?${query}`, { signal });
}

export function getRenewalSummary(signal) {
  return requestApi('/api/operations/renewals/summary', { signal });
}

export function getMySessionDeliveryLogs(signal) {
  return requestApi('/api/operations/session-delivery-logs/mine', { signal });
}

export function createSessionDeliveryLog(payload) {
  return requestApi('/api/operations/session-delivery-logs', {
    method: 'POST',
    body: payload,
  });
}

export function verifySessionDeliveryLog(id) {
  return requestApi(
    `/api/operations/session-delivery-logs/${encodeURIComponent(id)}/verify`,
    { method: 'PUT' },
  );
}

export function submitTutorWelfarePulse(id, payload) {
  return requestApi(
    `/api/operations/session-delivery-logs/${encodeURIComponent(id)}/welfare-pulse`,
    { method: 'POST', body: payload },
  );
}

export function getTutorWelfarePulses({
  fromUtc,
  toUtc,
  page = 1,
  pageSize = 100,
  signal,
} = {}) {
  const query = new URLSearchParams();
  if (fromUtc) query.set('fromUtc', fromUtc);
  if (toUtc) query.set('toUtc', toUtc);
  query.set('page', String(page));
  query.set('pageSize', String(pageSize));
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return requestApi(`/api/operations/welfare-pulses${suffix}`, { signal });
}

export function getTutorWelfarePulseSummary({ fromUtc, toUtc, signal } = {}) {
  const query = new URLSearchParams();
  if (fromUtc) query.set('fromUtc', fromUtc);
  if (toUtc) query.set('toUtc', toUtc);
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return requestApi(`/api/operations/welfare-pulses/summary${suffix}`, { signal });
}

export function getTutorWelfarePulseTrend({ months = 6, signal } = {}) {
  return requestApi('/api/operations/welfare-pulses/trend', {
    query: { months },
    signal,
  });
}
