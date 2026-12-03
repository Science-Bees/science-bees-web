import { DEFAULT_PRICING } from '../data/subjects';
import { readLocalJson, requestWithOfflineFallback, writeLocalJson } from './apiClient';

const STORAGE_KEY = 'pricing';

export async function getPricing(signal) {
  return requestWithOfflineFallback(
    '/api/pricing',
    { signal },
    () => ({ ...readLocalJson(STORAGE_KEY, DEFAULT_PRICING), offline: true })
  );
}

export async function savePricing(pricing) {
  const settings = Object.fromEntries(
    Object.entries(pricing).filter(([key]) => key !== 'offline')
  );
  return requestWithOfflineFallback(
    '/api/pricing',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    },
    () => {
      const localPricing = { ...settings, offline: true };
      writeLocalJson(STORAGE_KEY, localPricing);
      return localPricing;
    }
  );
}
