import { requestApi } from '../../../shared/api/apiClient.js';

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

export async function uploadCompanyLogo(file) {
  if (file.type !== 'image/jpeg' || file.size > 5 * 1024 * 1024) {
    throw new Error('Choose a JPEG logo no larger than 5 MB.');
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }

  return requestApi('/api/company-profile/logo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
      contentBase64: window.btoa(binary),
    }),
  });
}
