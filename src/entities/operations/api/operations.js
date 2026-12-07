import { EMPTY_OPERATIONS } from '../config/operationsDefaults.js';
import { readLocalJson, requestWithOfflineFallback, writeLocalJson } from '../../../shared/api/apiClient.js';

const STORAGE_KEY = 'operations';

export async function getOperations(signal) {
  const result = await requestWithOfflineFallback(
    '/api/operations',
    { signal },
    () => ({ data: readLocalJson(STORAGE_KEY, EMPTY_OPERATIONS), offline: true })
  );
  return result.data
    ? { ...result.data, offline: true }
    : { ...result, offline: false };
}

export async function saveOperations(operations) {
  return requestWithOfflineFallback(
    '/api/operations',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(operations),
    },
    () => {
      writeLocalJson(STORAGE_KEY, operations);
      return { ...operations, offline: true };
    }
  );
}
