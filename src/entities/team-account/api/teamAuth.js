import { requestApi } from '@shared/api';

export function loginTeam(identifier, password, botProtection = {}) {
  return requestApi('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password, ...botProtection }),
  });
}

export function forgotPasswordTeam(username) {
  return requestApi('/api/auth/forgot-password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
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

export function getMyProfile(signal) {
  return requestApi('/api/auth/profile', { signal });
}

export function updateMyProfile(payload) {
  return requestApi('/api/auth/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function logoutTeam() {
  try {
    return await requestApi('/api/auth/logout', { method: 'POST' });
  } finally {
    window.sessionStorage.removeItem('science_bees_auth_token');
    window.sessionStorage.removeItem('science_bees_team_session');
  }
}

export function getTeamTutors({ cursor, limit = 50, search, division, subject, signal } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  if (search) params.set('search', search);
  if (division) params.set('division', division);
  if (subject) params.set('subject', subject);
  return requestApi(`/api/team/tutors?${params}`, { signal });
}

export function getStaffMembers({ cursor, limit = 50, search, status, roleTitle, signal } = {}) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (cursor) params.set('cursor', cursor);
  if (search) params.set('search', search);
  if (status) params.set('status', status);
  if (roleTitle) params.set('roleTitle', roleTitle);
  return requestApi(`/api/staff-members?${params}`, { signal });
}

export function getSupportDirectorySummary(signal) {
  return requestApi('/api/support/directory-summary', { signal });
}

export function getTutorDetail(id, signal) {
  return requestApi(`/api/team/tutors/${encodeURIComponent(id)}`, { signal });
}

export function getStaffMemberDetail(id, signal) {
  return requestApi(`/api/staff-members/${encodeURIComponent(id)}`, { signal });
}

export function deleteStaffMember(id) {
  return requestApi(`/api/staff-members/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function addStaffMember(payload) {
  return requestApi('/api/auth/addStaffMember', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function getHonorificTitles(signal) {
  return requestApi('/api/team/honorific-titles', { signal });
}

export function updateTeamAccount(id, payload) {
  return requestApi(`/api/team/accounts/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateStaffMember(id, payload) {
  return requestApi(`/api/staff-members/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function updateTutorProfile(id, payload) {
  return requestApi(`/api/team/tutors/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteTutorMember(id) {
  return requestApi(`/api/team/tutors/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function getNotifications(signal) {
  return requestApi('/api/notifications', { signal });
}

export function markNotificationRead(id) {
  return requestApi(`/api/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  });
}

export function markAllNotificationsRead() {
  return requestApi('/api/notifications/read-all', {
    method: 'POST',
  });
}

export function getAuditLogs({
  page = 1,
  pageSize = 15,
  category = 'all',
  signal,
} = {}) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    category,
  });
  return requestApi(`/api/audit-logs?${params}`, { signal });
}

export function getAuditMetrics24h({ signal } = {}) {
  return requestApi('/api/audit-logs/metrics-24h', { signal });
}
