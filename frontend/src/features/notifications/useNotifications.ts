import { useContext } from 'react'
import { NotificationsContext, type NotificationsContextValue } from './notificationsContext'

/** Az értesítések közös állapota (a `NotificationsProvider` adja, az `AppLayout` része). */
export function useNotifications(): NotificationsContextValue {
  const context = useContext(NotificationsContext)
  if (!context) {
    throw new Error('A useNotifications hook csak NotificationsProvider-en belül használható.')
  }
  return context
}

/** Az olvasatlan értesítések száma a menü jelzőjéhez; provider nélkül (pl. tesztben) 0. */
export function useUnreadNotificationCount(): number {
  return useContext(NotificationsContext)?.unreadCount ?? 0
}
