const RAW_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || '';

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '');

let authTokenProvider = null;

export function setAuthTokenProvider(provider) {
  authTokenProvider = typeof provider === 'function' ? provider : null;
}

function buildUrl(path, query) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(
    `${API_BASE_URL}${normalizedPath}`,
    window.location.origin
  );

  if (query && typeof query === 'object') {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

export class ApiError extends Error {
  constructor(message, { status, code, details, url } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status ?? 0;
    this.code = code ?? 'API_ERROR';
    this.details = details ?? null;
    this.url = url ?? '';
  }
}

export class ApiUnavailableError extends ApiError {
  constructor(message = 'Unable to reach the API server.', options = {}) {
    super(message, { ...options, status: 0, code: 'NETWORK_ERROR' });
    this.name = 'ApiUnavailableError';
  }
}

export const getApiBaseUrl = () => API_BASE_URL;

export async function requestApi(path, options = {}) {
  const {
    responseType,
    timeoutMs = 20_000,
    signal,
    ...requestOptions
  } = options;

  const controller = new AbortController();
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const result = await apiRequest(path, {
      ...requestOptions,
      signal: controller.signal,
    });

    if (responseType === 'blob') {
      if (result instanceof Blob) return result;
      if (typeof result === 'string') {
        return new Blob([result], { type: 'application/pdf' });
      }
    }
    return result;
  } catch (error) {
    if (controller.signal.aborted) {
      if (signal?.aborted) {
        throw new ApiUnavailableError('Request was cancelled.', {
          details: 'cancelled',
        });
      }
      throw new ApiUnavailableError(
        `The API request timed out after ${timeoutMs / 1000} seconds.`,
        { details: 'timeout' }
      );
    }
    if (error instanceof ApiError && error.code === 'NETWORK_ERROR') {
      throw new ApiUnavailableError(error.message, { url: error.url });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', abortFromCaller);
  }
}

export function requestApiBlob(path, options = {}) {
  return requestApi(path, { ...options, responseType: 'blob' });
}

export async function requestWithOfflineFallback(path, options = {}, fallback) {
  try {
    return await requestApi(path, options);
  } catch (error) {
    if (error instanceof ApiUnavailableError && !import.meta.env.PROD) {
      return fallback(error);
    }
    throw error;
  }
}

export function readLocalJson(key, fallbackValue) {
  const prefix = 'sciencebees.demo.v1.';
  try {
    const saved = window.localStorage.getItem(`${prefix}${key}`);
    return saved === null
      ? JSON.parse(JSON.stringify(fallbackValue))
      : JSON.parse(saved);
  } catch (error) {
    throw new Error(`Offline data could not be read: ${error.message}`, {
      cause: error,
    });
  }
}

export function writeLocalJson(key, value) {
  const prefix = 'sciencebees.demo.v1.';
  try {
    window.localStorage.setItem(`${prefix}${key}`, JSON.stringify(value));
  } catch (error) {
    throw new Error(`Offline data could not be saved: ${error.message}`, {
      cause: error,
    });
  }
}

async function parseResponseBody(response) {
  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json') || contentType.includes('+json')) {
    return response.json().catch(() => null);
  }

  const text = await response.text().catch(() => '');
  return text || null;
}

export async function apiRequest(
  path,
  {
    method = 'GET',
    body,
    query,
    headers: customHeaders = {},
    signal,
    credentials = 'include',
  } = {}
) {
  const url = buildUrl(path, query);
  const headers = new Headers(customHeaders);

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  const token = authTokenProvider ? await authTokenProvider() : null;
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let serializedBody;
  if (body !== undefined && body !== null) {
    if (body instanceof FormData || body instanceof URLSearchParams || body instanceof Blob) {
      serializedBody = body;
    } else if (typeof body === 'string') {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      serializedBody = body;
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      serializedBody = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: serializedBody,
      signal,
      credentials,
    });
  } catch (err) {
    throw new ApiError(
      err?.name === 'AbortError'
        ? 'Request was cancelled.'
        : 'Unable to reach the API server. Check that the .NET API is running and CORS is enabled.',
      { status: 0, code: 'NETWORK_ERROR', details: err, url }
    );
  }

  const payload = await parseResponseBody(response);

  if (!response.ok) {
    const message =
      (payload && (payload.title || payload.detail || payload.message || payload.error)) ||
      (typeof payload === 'string' && payload) ||
      `Request failed with status ${response.status}`;

    throw new ApiError(message, {
      status: response.status,
      code: payload?.code || `HTTP_${response.status}`,
      details: payload?.errors || payload,
      url,
    });
  }

  return payload;
}

export const apiClient = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) =>
    apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options) =>
    apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) =>
    apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};