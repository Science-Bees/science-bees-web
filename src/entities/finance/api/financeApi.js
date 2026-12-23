import { requestApi, requestApiBlob } from '@shared/api';

export function getFinancePricingDetails(signal) {
  return requestApi('/api/finances/pricing-details', { signal });
}

export function getRegistrationPriceCorrectionCandidates({ limit = 50, search = '' } = {}, signal) {
  return requestApi('/api/finances/registration-price-corrections', {
    query: { limit, search },
    signal,
  });
}

export function correctRegistrationPrice(registrationId, correction) {
  return requestApi(
    `/api/finances/registrations/${encodeURIComponent(registrationId)}/price-correction`,
    {
      method: 'PUT',
      body: correction,
    }
  );
}

export function getFinancialSummary(period, signal) {
  return requestApi('/api/finances/summary', { query: { period }, signal });
}

export function getFinanceReadiness(period, signal) {
  return requestApi('/api/finances/readiness', { query: { period }, signal });
}

export function getFinancePeriodPack(period, format = 'json', signal) {
  const options = { query: { period, format }, signal };
  return format === 'csv'
    ? requestApiBlob('/api/finances/period-pack', options)
    : requestApi('/api/finances/period-pack', options);
}

export function getComplianceDocumentCategories(signal) {
  return requestApi('/api/compliance-documents/categories', { signal });
}

export function getComplianceDocuments(filters = {}, signal) {
  return requestApi('/api/compliance-documents', { query: filters, signal });
}

export function uploadComplianceDocument(formData) {
  return requestApi('/api/compliance-documents', {
    method: 'POST',
    body: formData,
  });
}

export function getComplianceDocumentUrl(id, signal) {
  return requestApi(`/api/compliance-documents/${encodeURIComponent(id)}/url`, { signal });
}

export function verifyComplianceDocument(id, dates) {
  return requestApi(`/api/compliance-documents/${encodeURIComponent(id)}/verify`, {
    method: 'PATCH',
    body: dates,
  });
}

export function archiveComplianceDocument(id) {
  return requestApi(`/api/compliance-documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function getAnnualFinancialSummary(year, signal) {
  return requestApi('/api/finances/annual', { query: { year }, signal });
}

export function getFinanceTransactions(period, signal) {
  return requestApi('/api/finances/transactions', { query: { period }, signal });
}

export function createFinanceTransaction(transaction) {
  return requestApi('/api/finances/transactions', {
    method: 'POST',
    body: transaction,
  });
}

export function updateFinanceTransaction(id, transaction) {
  return requestApi(`/api/finances/transactions/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: transaction,
  });
}

export function deleteFinanceTransaction(id) {
  return requestApi(`/api/finances/transactions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function getPayouts(period, signal) {
  return requestApi('/api/finances/payouts', { query: { period }, signal });
}

export function generatePayouts(period, overrideReason = '') {
  return requestApi('/api/finances/payouts/generate', {
    method: 'POST',
    body: { period, overrideReason },
  });
}

export function confirmPayout(id, paymentReference, overrideReason = '', proofDocumentId = '') {
  return requestApi(`/api/finances/payouts/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
    body: { paymentReference, overrideReason, proofDocumentId: proofDocumentId || null },
  });
}

export function getDepartmentBudgets(period, signal) {
  return requestApi('/api/finances/budgets', { query: { period }, signal });
}

export function getReserveAdjustments(period, signal) {
  return requestApi('/api/finances/reserve-adjustments', { query: { period }, signal });
}

export function saveDepartmentBudget(budget) {
  return requestApi('/api/finances/budgets', {
    method: 'PUT',
    body: budget,
  });
}

export function closeFinancialMonth(period) {
  return requestApi('/api/finances/close-month', {
    method: 'POST',
    body: { period },
  });
}

export function adjustCompanyReserve(adjustment) {
  return requestApi('/api/finances/reserve-adjustment', {
    method: 'POST',
    body: adjustment,
  });
}
