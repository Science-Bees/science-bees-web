import { requestApi } from '../../../shared/api/apiClient.js';

export function getStaffMembers(signal) {
  return requestApi('/api/staff-members?includeSensitive=true', { signal });
}

export function createStaffMember(member) {
  return requestApi('/api/staff-members', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(member),
  });
}

export function updateStaffMember(id, member) {
  return requestApi(`/api/staff-members/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(member),
  });
}

export function toggleStaffMemberStatus(id, status) {
  return requestApi(`/api/staff-members/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
}

export function deleteStaffMember(id) {
  return requestApi(`/api/staff-members/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}
