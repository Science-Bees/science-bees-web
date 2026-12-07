import { requestApi } from '../../../shared/api/apiClient.js';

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
