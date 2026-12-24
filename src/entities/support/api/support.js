import { requestApi } from '@shared/api';

export function getFinanceSupportSummary(signal) {
  return requestApi('/api/support/finance/summary', { signal });
}

export function getFinanceRenewalFollowUps({
  page = 1,
  pageSize = 25,
  signal,
} = {}) {
  return requestApi('/api/support/finance/renewals/due', {
    query: { page, pageSize },
    signal,
  });
}

export function getOperationsSupportSummary(signal) {
  return requestApi('/api/support/operations/summary', { signal });
}

export function getOperationsRenewalFollowUps({
  page = 1,
  pageSize = 25,
  signal,
} = {}) {
  return requestApi('/api/support/operations/renewals/due', {
    query: { page, pageSize },
    signal,
  });
}

export function getOperationsMissingSessionChasePage({
  fromDateSast,
  toDateSast,
  page = 1,
  pageSize = 25,
  signal,
} = {}) {
  return requestApi('/api/support/operations/session-compliance/missing', {
    query: { fromDateSast, toDateSast, page, pageSize },
    signal,
  });
}

export function getAcademicsSupportSummary(signal) {
  return requestApi('/api/support/academics/summary', { signal });
}

export function getAcademicsApplicationCompleteness(signal) {
  return requestApi('/api/support/academics/application-completeness', { signal });
}

export function getMarketingSupportSummary(signal) {
  return requestApi('/api/support/marketing/summary', { signal });
}

export function getWelfareSupportMoraleSummary(signal) {
  return requestApi('/api/support/social-welfare/morale-summary', { signal });
}
