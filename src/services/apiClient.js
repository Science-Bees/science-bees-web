const DEFAULT_API_BASE_URL = 'http://localhost:5000';
const REQUEST_TIMEOUT_MS = 8_000;
const LOCAL_STORAGE_PREFIX = 'sciencebees.demo.v1.';
const TEAM_AUTH_TOKEN_KEY = 'science_bees_auth_token';

export class ApiUnavailableError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'ApiUnavailableError';
  }
}

export function getApiBaseUrl() {
  const configuredUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  return (configuredUrl || DEFAULT_API_BASE_URL).replace(/\/+$/, '');
}

export async function requestApi(path, options = {}) {
  const controller = new AbortController();
  const externalSignal = options.signal;
  const responseType = options.responseType || 'json';
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const fetchOptions = { ...options };
  delete fetchOptions.responseType;
  delete fetchOptions.timeoutMs;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const abortFromCaller = () => controller.abort();
  externalSignal?.addEventListener('abort', abortFromCaller, { once: true });

  try {
    const headers = new Headers(options.headers);
    const token = window.sessionStorage.getItem(TEAM_AUTH_TOKEN_KEY);
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...fetchOptions,
      headers,
      signal: controller.signal,
      credentials: 'include',
    });
    if (response.status === 204) return null;

    const contentType = response.headers.get('content-type') || '';
    let body = null;
    if (contentType.includes('application/json')) {
      body = await response.json();
    }

    if (!response.ok) {
      const error = new Error(
        body?.error ||
        body?.title ||
        'The API request failed.'
      );
      error.status = response.status;
      throw error;
    }

    if (responseType === 'blob') return response.blob();
    if (body === null) {
      throw new Error('The API service returned an unexpected response.');
    }
    return body;
  } catch (error) {
    if (externalSignal?.aborted || error instanceof ApiUnavailableError) throw error;
    if (controller.signal.aborted) {
      throw new ApiUnavailableError(
        `The API request timed out after ${timeoutMs / 1000} seconds.`,
        { cause: error }
      );
    }
    if (error instanceof TypeError) {
      throw new ApiUnavailableError(`Cannot reach the API at ${getApiBaseUrl()}.`, { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', abortFromCaller);
  }
}

export function requestApiBlob(path, options = {}) {
  return requestApi(path, { ...options, responseType: 'blob' });
}

export async function requestWithOfflineFallback(path, options, fallback) {
  try {
    return await requestApi(path, options);
  } catch (error) {
    if (!(error instanceof ApiUnavailableError) || import.meta.env.PROD) throw error;
    return fallback(error);
  }
}

export function readLocalJson(key, fallbackValue) {
  try {
    const savedValue = window.localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${key}`);
    return savedValue === null
      ? JSON.parse(JSON.stringify(fallbackValue))
      : JSON.parse(savedValue);
  } catch (error) {
    throw new Error(`Offline data could not be read: ${error.message}`, { cause: error });
  }
}

export function writeLocalJson(key, value) {
  try {
    window.localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${key}`, JSON.stringify(value));
  } catch (error) {
    throw new Error(`Offline data could not be saved: ${error.message}`, { cause: error });
  }
}

export function createUniqueId(prefix) {
  const identifier = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${identifier}`;
}
