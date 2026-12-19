import { requestApi } from '@shared/api';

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

export function generatePayouts(period) {
  return requestApi('/api/finances/payouts/generate', {
    method: 'POST',
    body: { period },
  });
}

export function confirmPayout(id, paymentReference) {
  return requestApi(`/api/finances/payouts/${encodeURIComponent(id)}/confirm`, {
    method: 'POST',
    body: { paymentReference },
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
