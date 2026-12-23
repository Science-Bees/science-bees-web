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

export function getTutorWelfarePulses({ fromUtc, toUtc, signal } = {}) {
  const query = new URLSearchParams();
  if (fromUtc) query.set('fromUtc', fromUtc);
  if (toUtc) query.set('toUtc', toUtc);
  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return requestApi(`/api/operations/welfare-pulses${suffix}`, { signal });
}
