import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { notificationService } from '@/api/notificationService'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import type { AppNotification } from '@/types/notification'
import { UnreadBadge } from './components/UnreadBadge'
import { NOTIFICATIONS_REFRESH_INTERVAL_MS } from './notificationsContext'
import { NotificationsProvider } from './NotificationsProvider'
import { formatUnreadCount } from './unreadBadge'
import { useNotifications, useUnreadNotificationCount } from './useNotifications'

const notification = (id: number, isRead = false): AppNotification => ({
  id,
  foodItemId: id,
  foodItemName: `Tétel ${id}`,
  expirationDate: '2026-12-03',
  message: `A(z) Tétel ${id} ma lejár!`,
  isRead,
  createdAt: '2026-12-03T10:00:00Z',
})

const authAs = (status: AuthContextValue['status']): AuthContextValue => ({
  user: status === 'authenticated' ? { id: 1, userName: 'demo', email: 'demo@smartfridge.hu', createdAt: '2026-01-01T00:00:00Z' } : null,
  status,
  sessionExpired: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
})

function Probe() {
  const count = useUnreadNotificationCount()
  const { markAsRead } = useNotifications()
  return (
    <>
      <p data-testid="count">{count}</p>
      <UnreadBadge count={count} />
      <Link to="/masik">Másik oldal</Link>
      <button type="button" onClick={() => void markAsRead(1)}>
        Első olvasása
      </button>
    </>
  )
}

function renderProvider(status: AuthContextValue['status'] = 'authenticated') {
  const layout = (
    <NotificationsProvider>
      <Probe />
      <Outlet />
    </NotificationsProvider>
  )
  const router = createMemoryRouter(
    [{ element: layout, children: [{ path: '/', element: null }, { path: '/masik', element: null }] }],
    { initialEntries: ['/'] },
  )
  render(
    <AuthContext.Provider value={authAs(status)}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
  return router
}

const count = () => screen.getByTestId('count').textContent

let visibility: DocumentVisibilityState = 'visible'

beforeEach(() => {
  visibility = 'visible'
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
})

describe('formatUnreadCount', () => {
  it('9-ig a szám, felette „9+”', () => {
    expect(formatUnreadCount(1)).toBe('1')
    expect(formatUnreadCount(9)).toBe('9')
    expect(formatUnreadCount(10)).toBe('9+')
    expect(formatUnreadCount(130)).toBe('9+')
  })
})

describe('NotificationsProvider', () => {
  it('betöltéskor lekérdez, és az olvasatlanokat számolja; 0-nál nincs jelző', async () => {
    vi.spyOn(notificationService, 'getNotifications').mockResolvedValue([notification(1), notification(2, true)])
    renderProvider()

    await screen.findByRole('img', { name: '1 olvasatlan értesítés' })
    expect(count()).toBe('1')
  })

  it('olvasás után a jelző azonnal frissül', async () => {
    vi.spyOn(notificationService, 'getNotifications').mockResolvedValue([notification(1), notification(2)])
    vi.spyOn(notificationService, 'markAsRead').mockResolvedValue(notification(1, true))
    renderProvider()
    await screen.findByRole('img', { name: '2 olvasatlan értesítés' })

    act(() => screen.getByRole('button', { name: 'Első olvasása' }).click())

    expect(screen.getByRole('img', { name: '1 olvasatlan értesítés' })).toBeInTheDocument()
    await act(async () => {})
    expect(notificationService.markAsRead).toHaveBeenCalledWith(1)
  })

  it('kijelentkezve nem kérdez le', async () => {
    const getNotifications = vi.spyOn(notificationService, 'getNotifications').mockResolvedValue([])
    renderProvider('unauthenticated')

    await act(async () => vi.advanceTimersByTime(NOTIFICATIONS_REFRESH_INTERVAL_MS * 2))
    expect(getNotifications).not.toHaveBeenCalled()
  })

  it('oldalváltáskor újra lekérdez', async () => {
    const getNotifications = vi.spyOn(notificationService, 'getNotifications').mockResolvedValue([notification(1)])
    renderProvider()
    await screen.findByRole('img', { name: '1 olvasatlan értesítés' })
    expect(getNotifications).toHaveBeenCalledTimes(1)

    getNotifications.mockResolvedValue([notification(1), notification(2)])
    act(() => screen.getByRole('link', { name: 'Másik oldal' }).click())

    await screen.findByRole('img', { name: '2 olvasatlan értesítés' })
    expect(getNotifications).toHaveBeenCalledTimes(2)
  })

  it('60 másodpercenként frissít, de csak ha a lap látható; láthatóvá váláskor azonnal', async () => {
    const getNotifications = vi.spyOn(notificationService, 'getNotifications').mockResolvedValue([])
    renderProvider()
    await act(async () => {})
    expect(getNotifications).toHaveBeenCalledTimes(1)

    await act(async () => vi.advanceTimersByTime(NOTIFICATIONS_REFRESH_INTERVAL_MS))
    expect(getNotifications).toHaveBeenCalledTimes(2)

    visibility = 'hidden'
    await act(async () => vi.advanceTimersByTime(NOTIFICATIONS_REFRESH_INTERVAL_MS * 3))
    expect(getNotifications).toHaveBeenCalledTimes(2)

    getNotifications.mockResolvedValue([notification(5)])
    visibility = 'visible'
    await act(async () => document.dispatchEvent(new Event('visibilitychange')))
    expect(getNotifications).toHaveBeenCalledTimes(3)
    expect(await screen.findByRole('img', { name: '1 olvasatlan értesítés' })).toBeInTheDocument()
  })
})
