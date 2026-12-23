import { requestApi } from '@shared/api';

export function getWorkflowAnalytics(signal) {
  return requestApi('/api/analytics/workflows', { signal });
}

export function getWorkflowExperiments(signal) {
  return requestApi('/api/analytics/experiments', { signal });
}

export function createWorkflowExperiment(payload) {
  return requestApi('/api/analytics/experiments', {
    method: 'POST',
    body: payload,
  });
}

export function updateWorkflowExperiment(id, payload) {
  return requestApi(`/api/analytics/experiments/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteWorkflowExperiment(id) {
  return requestApi(`/api/analytics/experiments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
