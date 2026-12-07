import { requestApi } from '../../../shared/api/apiClient.js';

export function getFinancialSummary(period, signal) {
  return requestApi(`/api/finances/summary?period=${encodeURIComponent(period)}`, { signal });
}

export function closeFinancialMonth(period) {
  return requestApi('/api/finances/close-month', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ period }),
  });
}

export function adjustCompanyReserve(adjustment) {
  return requestApi('/api/finances/reserve-adjustment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(adjustment),
  });
}

export function getAnnualFinancialSummary(year, signal) {
  return requestApi(`/api/finances/annual?year=${encodeURIComponent(year)}`, { signal });
}
