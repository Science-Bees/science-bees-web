import { requestApi } from '@shared/api';

const BANK_CHANGE_MUTATION_TIMEOUT_MS = 90_000;

export function getMyBankDetailChangeStatus(signal) {
  return requestApi('/api/bank-detail-changes/mine', { signal });
}

export function requestBankDetailChange(reason = '') {
  return requestApi('/api/bank-detail-changes/mine', {
    method: 'POST',
    timeoutMs: BANK_CHANGE_MUTATION_TIMEOUT_MS,
    body: { reason },
  });
}

export function updateMyBankDetails(details) {
  return requestApi('/api/bank-detail-changes/mine', {
    method: 'PUT',
    timeoutMs: BANK_CHANGE_MUTATION_TIMEOUT_MS,
    body: details,
  });
}

export function getBankDetailChangeRequests(signal) {
  return requestApi('/api/bank-detail-changes', { signal });
}

export function approveBankDetailChange(requestId) {
  return requestApi(`/api/bank-detail-changes/${encodeURIComponent(requestId)}/approve`, {
    method: 'POST',
    timeoutMs: BANK_CHANGE_MUTATION_TIMEOUT_MS,
  });
}

export function declineBankDetailChange(requestId, note = '') {
  return requestApi(`/api/bank-detail-changes/${encodeURIComponent(requestId)}/decline`, {
    method: 'POST',
    timeoutMs: BANK_CHANGE_MUTATION_TIMEOUT_MS,
    body: { note },
  });
}
