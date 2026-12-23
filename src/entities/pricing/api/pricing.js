import { DEFAULT_PRICING } from '@shared/config';
import {
  readLocalJson,
  requestApi,
  requestWithOfflineFallback,
  writeLocalJson,
} from '@shared/api';

const STORAGE_KEY = 'pricing';

function publicPricing(settings) {
  return {
    hs1Subject: settings.hs1Subject,
    hs2Subjects: settings.hs2Subjects,
    hs3PlusSubjects: settings.hs3PlusSubjects,
    hsExtraSubjectPrice: settings.hsExtraSubjectPrice,
    hs2PromotionPrice: settings.hs2PromotionPrice,
    hs3PromotionPrice: settings.hs3PromotionPrice,
    uniPerModule: settings.uniPerModule,
    discountActive: settings.discountActive,
    discountDivision: settings.discountDivision,
    discountName: settings.discountName,
    discountPercent: settings.discountPercent,
    ...(settings.offline ? { offline: true } : {}),
  };
}

export async function getPricing(signal) {
  return requestWithOfflineFallback(
    '/api/pricing',
    { signal },
    () => publicPricing({ ...readLocalJson(STORAGE_KEY, DEFAULT_PRICING), offline: true })
  );
}

export function getPricingManagement(signal) {
  return requestApi('/api/pricing/management', { signal });
}

export function savePricingManagement(settings) {
  return requestApi('/api/pricing', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
}

export function getCommissionNotice(signal) {
  return requestApi('/api/pricing/commission-notice', { signal });
}

export function updateCommissionNotice(settings) {
  return requestApi('/api/pricing/commission-notice', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
}

export async function savePricing(pricing) {
  const settings = Object.fromEntries(
    Object.entries(pricing).filter(([key]) => key !== 'offline')
  );
  const saved = await requestWithOfflineFallback(
    '/api/pricing',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    },
    () => {
      const localPricing = publicPricing({ ...settings, offline: true });
      writeLocalJson(STORAGE_KEY, localPricing);
      return localPricing;
    }
  );
  return publicPricing(saved);
}
