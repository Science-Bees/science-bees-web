function getApiBaseUrl() {
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim();
  if (!baseUrl) {
    throw new Error('VITE_API_BASE_URL is missing. Set it in science-bees-web/.env.');
  }
  return baseUrl.replace(/\/+$/, '');
}

async function readResponse(response) {
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The local application service is unavailable. Start the app with npm run dev.');
  }

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.error || 'The application request failed.');
  }
  return result;
}

async function request(path, options) {
  const url = `${getApiBaseUrl()}${path}`;
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error(`Cannot reach the API at ${url}. Start the science-bees-api project.`);
  }
  return readResponse(response);
}

export async function getTutorApplications() {
  return request('/api/tutor-applications');
}

export async function submitTutorApplication(application) {
  return request('/api/tutor-applications', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(application),
  });
}

export async function updateTutorApplicationStatus(id, status) {
  return request(`/api/tutor-applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}

export function getTutorApplicationCvUrl(id) {
  return `${getApiBaseUrl()}/api/tutor-applications/${encodeURIComponent(id)}/cv`;
}
