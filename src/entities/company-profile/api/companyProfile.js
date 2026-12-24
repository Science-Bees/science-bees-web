import { requestApi } from '@shared/api';

export const COMPANY_PROFILE_QUERY_KEY = ['company-profile'];

export function getCompanyProfile(signal) {
  return requestApi('/api/company-profile', { signal });
}

export function updateCompanyProfile(profile) {
  return requestApi('/api/company-profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
}

export function createCompanySocialLink(link) {
  return requestApi('/api/company-profile/social-links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(link),
  });
}

export function updateCompanySocialLink(id, link) {
  return requestApi(`/api/company-profile/social-links/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(link),
  });
}

export function deleteCompanySocialLink(id) {
  return requestApi(`/api/company-profile/social-links/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

function uploadFormFile(path, file, message, allowedTypes) {
  if (!allowedTypes.includes(file.type) || file.size < 1 || file.size > 10 * 1024 * 1024) {
    throw new Error(message);
  }

  const formData = new FormData();
  formData.append('file', file);
  return requestApi(path, {
    method: 'POST',
    body: formData,
  });
}

export function uploadCompanyLogo(file) {
  return uploadFormFile(
    '/api/company-profile/logo',
    file,
    'Choose a JPEG or PNG logo no larger than 10 MiB.',
    ['image/jpeg', 'image/png'],
  );
}

export function uploadCompanyFile(file) {
  return uploadFormFile(
    '/api/company-profile/files',
    file,
    'Choose a PDF, JPEG, or PNG file no larger than 10 MiB.',
    ['application/pdf', 'image/jpeg', 'image/png'],
  );
}

export function getCompanyFileUrl(id, signal) {
  return requestApi(
    `/api/company-profile/files/${encodeURIComponent(id)}/url`,
    { signal },
  );
}

export function deleteCompanyFile(id) {
  return requestApi(`/api/company-profile/files/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
