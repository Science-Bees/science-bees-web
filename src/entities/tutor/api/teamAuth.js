import { requestApi } from '../../../shared/api/apiClient.js';

export function loginTeam(email, password, botProtection = {}) {
  return requestApi('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, ...botProtection }),
  });
}

export function forgotPasswordTeam(email) {
  return requestApi('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

export function changeTeamPassword(currentPassword, newPassword) {
  return requestApi('/api/auth/change-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export async function getTeamSession() {
  try {
    return await requestApi('/api/auth/session');
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}

export async function logoutTeam() {
  try {
    return await requestApi('/api/auth/logout', { method: 'POST' });
  } finally {
    window.sessionStorage.removeItem('science_bees_auth_token');
    window.sessionStorage.removeItem('science_bees_team_session');
  }
}

export function getTeamTutors(signal) {
  return requestApi('/api/team/tutors', { signal });
}
