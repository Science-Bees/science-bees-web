import { requestApi } from '../../../shared/api/apiClient.js';

export function getSystemAuditLogs({ cursor, limit = 100, signal } = {}) {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set('cursor', cursor);
  return requestApi(`/api/audit-logs?${query}`, { signal });
}
