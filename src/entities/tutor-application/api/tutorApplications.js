import { API_BASE_URL, ApiUnavailableError, requestApi, requestApiBlob } from '@shared/api';

export function getTutorApplications(options = {}) {
  return requestApi('/api/tutor-applications', options);
}

export function getTutorApplicationCvUrl(id) {
  return `${API_BASE_URL}/api/tutor-applications/${encodeURIComponent(id)}/cv`;
}

export function getTutorApplicationCv(id, options = {}) {
  return requestApiBlob(
    `/api/tutor-applications/${encodeURIComponent(id)}/cv`,
    options
  );
}

export function updateTutorApplicationStatus(
  id,
  status,
  reviewPath,
  overrideOnboarding = false
) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    timeoutMs: 30_000,
    body: { status, reviewPath, overrideOnboarding },
  });
}

export function sendTutorOnboardingLink(id, courseOfferingIds) {
  return requestApi(
    `/api/tutor-applications/${encodeURIComponent(id)}/send-onboarding`,
    {
      method: 'POST',
      timeoutMs: 90_000,
      body: { courseOfferingIds },
    }
  );
}

export function scheduleTutorInterview(id, interviewAtUtc) {
  return requestApi(`/api/tutor-applications/${encodeURIComponent(id)}/interview`, {
    method: 'PUT',
    timeoutMs: 60_000,
    body: { interviewAtUtc },
  });
}

export function resendTutorInterviewInvitation(id) {
  return requestApi(
    `/api/tutor-applications/${encodeURIComponent(id)}/interview/resend-invitation`,
    { method: 'POST', timeoutMs: 60_000 }
  );
}

export function completeTutorInterview(id) {
  return requestApi(
    `/api/tutor-applications/${encodeURIComponent(id)}/interview/complete`,
    { method: 'POST' }
  );
}

export function getInterviewMeetingLinks(options = {}) {
  return requestApi('/api/google-meet-links/interview', options);
}

export function createInterviewMeetingLink(name, url) {
  return requestApi('/api/google-meet-links/interview', {
    method: 'POST',
    body: { name, url },
  });
}

export function setInterviewMeetingLinkActive(id, isActive) {
  return requestApi(
    `/api/google-meet-links/interview/${encodeURIComponent(id)}/active`,
    { method: 'PATCH', body: { isActive } }
  );
}

export async function submitTutorApplication(payload) {
  try {
    return await requestApi('/api/tutor-applications', {
      method: 'POST',
      timeoutMs: 90_000,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    if (error instanceof ApiUnavailableError && error.details === 'timeout') {
      throw new ApiUnavailableError(
        'We could not confirm the application response. It may already be saved; please contact Science Bees before submitting again.',
        { cause: error }
      );
    }
    throw error;
  }
}

export function verifyTutorOnboarding(token, signal) {
  return requestApi(
    `/api/tutor-applications/onboarding/verify?token=${encodeURIComponent(token)}`,
    { signal }
  );
}

export function submitTutorOnboarding({
  token,
  legalFullName,
  idOrPassportNumber,
  taxReferenceNumber,
  address,
  bankDetails,
  contactPersons,
  charterAccepted,
  honeypotValue = '',
  turnstileToken = '',
  bankConfirmationFile,
}) {
  const formData = new FormData();
  const append = (key, value) => formData.append(key, value == null ? '' : String(value));

  append('token', token);
  append('legalFullName', legalFullName);
  append('idOrPassportNumber', idOrPassportNumber);
  append('taxReferenceNumber', taxReferenceNumber);

  ['streetAddress', 'suburb', 'city', 'province', 'postalCode'].forEach((key) => {
    append(`address.${key}`, address?.[key]);
  });

  [
    'bankName',
    'branchCode',
    'accountType',
    'accountHolderName',
    'accountNumber',
    'confirmAccountNumber',
  ].forEach((key) => {
    append(`bankDetails.${key}`, bankDetails?.[key]);
  });

  (contactPersons || []).forEach((contact, index) => {
    ['slotNumber', 'fullName', 'relationship', 'phone', 'email'].forEach((key) => {
      append(`contactPersons[${index}].${key}`, contact?.[key]);
    });
  });

  append('charterAccepted', Boolean(charterAccepted));
  append('honeypotValue', honeypotValue);
  append('turnstileToken', turnstileToken);
  if (bankConfirmationFile) formData.append('bankConfirmationFile', bankConfirmationFile);

  return requestApi('/api/tutor-applications/onboarding/submit', {
    method: 'POST',
    body: formData,
  });
}
