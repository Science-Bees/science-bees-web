import { requestApi } from '@shared/api';

export function getMyBankDetailChangeStatus(signal) {
  return requestApi('/api/bank-detail-changes/mine', { signal });
}

export function requestBankDetailChange(reason = '') {
  return requestApi('/api/bank-detail-changes/mine', {
    method: 'POST',
    body: { reason },
  });
}

export function updateMyBankDetails(details) {
  return requestApi('/api/bank-detail-changes/mine', {
    method: 'PUT',
    body: details,
  });
}

export function getBankDetailChangeRequests(signal) {
  return requestApi('/api/bank-detail-changes', { signal });
}

export function approveBankDetailChange(requestId) {
  return requestApi(`/api/bank-detail-changes/${encodeURIComponent(requestId)}/approve`, {
    method: 'POST',
  });
}

export function declineBankDetailChange(requestId, note = '') {
  return requestApi(`/api/bank-detail-changes/${encodeURIComponent(requestId)}/decline`, {
    method: 'POST',
    body: { note },
  });
}
