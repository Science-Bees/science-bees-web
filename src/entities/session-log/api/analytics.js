import { requestApi } from '../../../shared/api/apiClient.js';

export function getAnalyticsOverview(signal) {
  return requestApi('/api/analytics/overview', { signal });
}

export function getWorkflowExperiments(signal) {
  return requestApi('/api/analytics/experiments', { signal });
}

export function createWorkflowExperiment(experiment) {
  return requestApi('/api/analytics/experiments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(experiment),
  });
}

export function updateWorkflowExperiment(id, update) {
  return requestApi(`/api/analytics/experiments/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(update),
  });
}

export function getSessionDeliveryLogs(signal) {
  return requestApi('/api/analytics/session-logs', { signal });
}

export function verifySessionDeliveryLog(id) {
  return requestApi(`/api/analytics/session-logs/${encodeURIComponent(id)}/verify`, {
    method: 'POST',
  });
}

export function getTutorWelfareCheckIns(signal) {
  return requestApi('/api/analytics/session-logs/welfare', { signal });
}

export function getTutorSessionGroups(signal) {
  return requestApi('/api/analytics/session-groups', { signal });
}

export function createSessionDeliveryLog(sessionLog) {
  return requestApi('/api/analytics/session-logs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(sessionLog),
  });
}
