/**
 * Az értesítések valódi adatelérése a backend `NotificationsController` végpontjain.
 * A felhasználót a backend a bejelentkezési sütiből azonosítja.
 */
import type { AppNotification, NotificationService } from '@/types/notification'
import { api } from './apiClient'

export const httpNotificationService: NotificationService = {
  getNotifications() {
    return api.get<AppNotification[]>('/api/notifications')
  },

  markAsRead(id: number) {
    return api.patch<AppNotification>(`/api/notifications/${id}/read`)
  },

  deleteNotification(id: number) {
    return api.delete(`/api/notifications/${id}`)
  },
}
