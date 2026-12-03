import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { getErrorMessage } from '@/api/errors'
import { notificationService } from '@/api/notificationService'
import { useAuth } from '@/features/auth/useAuth'
import type { AppNotification } from '@/types/notification'
import {
  NOTIFICATIONS_REFRESH_INTERVAL_MS,
  NotificationsContext,
  type MarkAllResult,
  type NotificationsContextValue,
} from './notificationsContext'

interface State {
  notifications: AppNotification[]
  hasLoaded: boolean
  isLoading: boolean
  error: string | null
}

/** A backend sorrendje: legújabb elöl, azonos időpontnál a nagyobb azonosító. */
const byNewest = (a: AppNotification, b: AppNotification) =>
  new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime() || b.id - a.id

/**
 * Az értesítések közös állapota: a menü olvasatlan-jelzője és az Értesítések oldal is ezt
 * használja, így az oldalon végzett olvasás és elvetés azonnal látszik a jelzőn.
 *
 * Frissítés: bejelentkezéskor (az elrendezés megjelenésekor), oldalváltáskor, és
 * 60 másodpercenként – utóbbi csak látható lapon; ha a lap újra láthatóvá válik, azonnal.
 * Kijelentkezve nem kérdez le.
 */
export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const isEnabled = status === 'authenticated'
  const { pathname } = useLocation()
  const [state, setState] = useState<State>({ notifications: [], hasLoaded: false, isLoading: true, error: null })

  /** Csak a legutóbb indított lekérdezés eredménye számít. */
  const latestRequest = useRef(0)
  /**
   * Folyamatban lévő optimista műveletek: ha közben frissítés érkezik, az ne írja felül
   * (az olvasás alatt álló olvasott marad, az elvetés alatt álló nem jelenik meg újra).
   */
  const pendingRead = useRef(new Set<number>())
  const pendingDismiss = useRef(new Set<number>())

  const setNotifications = useCallback((update: (notifications: AppNotification[]) => AppNotification[]) => {
    setState((previous) => ({ ...previous, notifications: update(previous.notifications) }))
  }, [])

  /** Lekérdezés a háttérben (betöltésjelzés nélkül; az eredményt aszinkron írja az állapotba). */
  const fetchNotifications = useCallback(() => {
    const requestId = ++latestRequest.current
    notificationService.getNotifications().then(
      (fetched) => {
        if (requestId !== latestRequest.current) return
        const notifications = fetched
          .filter((notification) => !pendingDismiss.current.has(notification.id))
          .map((notification) =>
            pendingRead.current.has(notification.id) ? { ...notification, isRead: true } : notification,
          )
        setState({ notifications, hasLoaded: true, isLoading: false, error: null })
      },
      (error: unknown) => {
        if (requestId !== latestRequest.current) return
        setState((previous) => ({ ...previous, isLoading: false, error: getErrorMessage(error) }))
      },
    )
  }, [])

  /** Kézi újratöltés (pl. hiba után): közben betöltésjelzést mutat. */
  const refresh = useCallback(() => {
    setState((previous) => ({ ...previous, isLoading: true }))
    fetchNotifications()
  }, [fetchNotifications])

  // Bejelentkezéskor és minden oldalváltáskor.
  useEffect(() => {
    if (isEnabled) fetchNotifications()
  }, [isEnabled, pathname, fetchNotifications])

  // Időközönként, és amikor a lap újra láthatóvá válik – rejtett lapon nem kérdez.
  useEffect(() => {
    if (!isEnabled) return
    const isVisible = () => document.visibilityState === 'visible'
    const timer = setInterval(() => {
      if (isVisible()) fetchNotifications()
    }, NOTIFICATIONS_REFRESH_INTERVAL_MS)
    const handleVisibilityChange = () => {
      if (isVisible()) fetchNotifications()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isEnabled, fetchNotifications])

  // Kijelentkezéskor a folyamatban lévő lekérdezés eredménye már ne kerüljön be.
  useEffect(() => {
    if (!isEnabled) latestRequest.current++
  }, [isEnabled])

  const setRead = useCallback(
    (ids: ReadonlySet<number>, isRead: boolean) =>
      setNotifications((current) =>
        current.map((notification) => (ids.has(notification.id) ? { ...notification, isRead } : notification)),
      ),
    [setNotifications],
  )

  /** Egy értesítés olvasottnak jelölése a szerveren; hibánál olvasatlanra állítja vissza. */
  const markOneOnServer = useCallback(
    async (id: number) => {
      pendingRead.current.add(id)
      try {
        const saved = await notificationService.markAsRead(id)
        setNotifications((current) => current.map((notification) => (notification.id === id ? saved : notification)))
      } catch (error) {
        setRead(new Set([id]), false)
        throw error
      } finally {
        pendingRead.current.delete(id)
      }
    },
    [setNotifications, setRead],
  )

  const markAsRead = useCallback(
    async (id: number) => {
      const notification = state.notifications.find((candidate) => candidate.id === id)
      if (!notification || notification.isRead || pendingRead.current.has(id)) return
      setRead(new Set([id]), true)
      await markOneOnServer(id)
    },
    [state.notifications, setRead, markOneOnServer],
  )

  const markAllAsRead = useCallback(async (): Promise<MarkAllResult> => {
    const unreadIds = state.notifications
      .filter((notification) => !notification.isRead && !pendingRead.current.has(notification.id))
      .map((notification) => notification.id)
    setRead(new Set(unreadIds), true)

    let failed = 0
    let firstError: string | null = null
    for (const id of unreadIds) {
      try {
        await markOneOnServer(id)
      } catch (error) {
        failed++
        firstError ??= getErrorMessage(error)
      }
    }
    return { failed, error: firstError }
  }, [state.notifications, setRead, markOneOnServer])

  const dismiss = useCallback(
    async (id: number) => {
      const notification = state.notifications.find((candidate) => candidate.id === id)
      if (!notification || pendingDismiss.current.has(id)) return
      pendingDismiss.current.add(id)
      setNotifications((current) => current.filter((candidate) => candidate.id !== id))
      try {
        await notificationService.deleteNotification(id)
      } catch (error) {
        // Visszakerül a helyére (a lista sorrendje a létrehozás ideje).
        setNotifications((current) =>
          current.some((candidate) => candidate.id === id) ? current : [...current, notification].sort(byNewest),
        )
        throw error
      } finally {
        pendingDismiss.current.delete(id)
      }
    },
    [state.notifications, setNotifications],
  )

  const value = useMemo<NotificationsContextValue>(
    () => ({
      ...state,
      unreadCount: state.notifications.filter((notification) => !notification.isRead).length,
      refresh,
      markAsRead,
      markAllAsRead,
      dismiss,
    }),
    [state, refresh, markAsRead, markAllAsRead, dismiss],
  )

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>
}
