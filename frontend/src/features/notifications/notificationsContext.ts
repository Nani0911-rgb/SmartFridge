import { createContext } from 'react'
import type { AppNotification } from '@/types/notification'

/** Ennyi időnként frissül a lista (csak ha a lap látható). */
export const NOTIFICATIONS_REFRESH_INTERVAL_MS = 60_000

export interface MarkAllResult {
  /** Ennyit nem sikerült olvasottnak jelölni (ezek olvasatlanok maradtak). */
  failed: number
  /** Az első hiba magyar üzenete, ha volt hiba. */
  error: string | null
}

export interface NotificationsContextValue {
  /** Az értesítések, legújabb elöl (a backend sorrendjében). */
  notifications: AppNotification[]
  unreadCount: number
  /** Legalább egyszer sikerült-e betölteni (addig a lista üres, és `isLoading` igaz). */
  hasLoaded: boolean
  isLoading: boolean
  /** Az utolsó lekérdezés hibája (magyarul), vagy null. */
  error: string | null
  /** Újratöltés (hiba után, vagy kézzel). */
  refresh: () => void
  /** Olvasottnak jelölés, optimistán; hibánál visszaáll, és a hibát továbbdobja. */
  markAsRead: (id: number) => Promise<void>
  /** Az összes olvasatlan olvasottnak jelölése egyenként (nincs tömeges végpont). */
  markAllAsRead: () => Promise<MarkAllResult>
  /** Elvetés (törlés), optimistán; hibánál visszaáll, és a hibát továbbdobja. */
  dismiss: (id: number) => Promise<void>
}

export const NotificationsContext = createContext<NotificationsContextValue | null>(null)
