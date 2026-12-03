import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { notificationService } from '@/api/notificationService'
import { ROUTES } from '@/constants/routes'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { getDateFromToday } from '@/features/fridge/expiration'
import { AppLayout } from '@/layouts/AppLayout'
import type { FoodItem } from '@/types/food'
import { NotificationsPage } from './NotificationsPage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }
const NOW = new Date(2026, 11, 3, 14, 0) // 2026. december 3., 14:00
const HOUR_MS = 60 * 60 * 1000

const auth: AuthContextValue = {
  user: { id: 1, userName: 'demo', email: 'demo@smartfridge.hu', createdAt: '2026-01-01T00:00:00Z' },
  status: 'authenticated',
  sessionExpired: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}

const fridgeItem = (id: number, name: string, daysLeft: number): FoodItem => ({
  id,
  userId: 1,
  name,
  quantity: 1,
  unit: 'db',
  // Az értesítés szövege ebből a dátumból számolódik (#45).
  expirationDate: getDateFromToday(daysLeft, NOW),
  caloriesPer100: 0,
  ingredientId: null,
})

interface SeedNotification {
  id: number
  foodItemId: number
  message: string
  isRead: boolean
  hoursAgo: number
}

const DEFAULT_NOTIFICATIONS: SeedNotification[] = [
  { id: 3, foodItemId: 1, message: 'A(z) Tej (2,8%) ma lejár!', isRead: false, hoursAgo: 2 },
  { id: 2, foodItemId: 2, message: 'A(z) Trappista sajt 2 nap múlva lejár.', isRead: false, hoursAgo: 20 },
  // A hűtőtétel azóta törlődött.
  { id: 1, foodItemId: 99, message: 'A(z) Kefir lejárt!', isRead: true, hoursAgo: 72 },
]

/**
 * A mock tárolóinak feltöltése: hűtő és értesítések (a `mockNotificationService` formátumában).
 * `daysLeft`: a Tej és a Trappista sajt hány nap múlva jár le; a 3 napon túliakhoz nem készül értesítés.
 */
function seed(notifications: SeedNotification[] = DEFAULT_NOTIFICATIONS, daysLeft: [number, number] = [0, 2]) {
  const fridge = [fridgeItem(1, 'Tej (2,8%)', daysLeft[0]), fridgeItem(2, 'Trappista sajt', daysLeft[1])]
  localStorage.setItem('smartfridge:foodItems:1', JSON.stringify(fridge))
  localStorage.setItem(
    'smartfridge:notifications:1',
    JSON.stringify(
      notifications.map(({ hoursAgo, ...notification }) => ({
        ...notification,
        userId: 1,
        // A tétel jelenlegi dátumára szól, így aktuális, és a lekérdezés nem hoz létre újat (#45).
        expirationDate: fridge.find((item) => item.id === notification.foodItemId)?.expirationDate ?? null,
        createdAt: new Date(NOW.getTime() - hoursAgo * HOUR_MS).toISOString(),
      })),
    ),
  )
  localStorage.setItem('smartfridge:notifications:nextId', '100')
}

const storedNotifications = () =>
  JSON.parse(localStorage.getItem('smartfridge:notifications:1') ?? '[]') as { id: number; isRead: boolean; isDismissed?: boolean }[]

function FridgeProbe() {
  const location = useLocation()
  return <h1>Hűtőm: {location.search}</h1>
}

function renderApp(initialPath: string = ROUTES.notifications) {
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      {
        element: <AppLayout />,
        children: [
          { path: ROUTES.notifications, element: <NotificationsPage /> },
          { path: ROUTES.fridge, element: <FridgeProbe /> },
        ],
      },
    ],
    { initialEntries: [initialPath] },
  )
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
  return { user, router }
}

async function renderLoaded() {
  const result = renderApp()
  await screen.findByRole('list', { name: 'Értesítések listája' }, WAIT)
  return result
}

const items = () => within(screen.getByRole('list', { name: 'Értesítések listája' })).getAllByRole('listitem')
const messagesShown = () =>
  items().map((item) => within(item).getAllByText(/A\(z\)/)[0].textContent?.replace('Olvasatlan: ', ''))
/** A menü és a fejléc jelzője (a menüpontban és a csengőn is megjelenik). */
const badges = (count: number) => screen.queryAllByRole('img', { name: `${count} olvasatlan értesítés` })
const sidebarLink = () =>
  within(screen.getByRole('navigation', { name: 'Fő navigáció' })).getByRole('link', { name: /^Értesítések/ })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  sessionStorage.setItem(SESSION_KEY, '1')
  seed()
})

describe('NotificationsPage', () => {
  it('listázza az értesítéseket: üzenet, élelmiszer, relatív idő; az olvasatlanok kiemelve', async () => {
    await renderLoaded()

    expect(messagesShown()).toEqual([
      'A(z) Tej (2,8%) ma lejár!',
      'A(z) Trappista sajt 2 nap múlva lejár.',
      'A(z) Kefir lejárt!',
    ])
    const [milk, cheese, kefir] = items()
    expect(within(milk).getByText('Tej (2,8%)')).toBeInTheDocument()
    expect(within(milk).getByText('2 órája')).toBeInTheDocument()
    expect(within(cheese).getByText('tegnap')).toBeInTheDocument()
    expect(within(kefir).getByText('3 napja')).toBeInTheDocument()
    expect(within(kefir).getByText('A tétel már nincs a hűtőben')).toBeInTheDocument()

    // Olvasatlan: képernyőolvasónak is jelölve, és van „olvasottnak jelölés” gombja.
    expect(within(milk).getByText('Olvasatlan:', { exact: false })).toBeInTheDocument()
    expect(within(kefir).queryByText('Olvasatlan:', { exact: false })).not.toBeInTheDocument()
    expect(within(kefir).queryByRole('button', { name: /Olvasottnak jelölés/ })).not.toBeInTheDocument()
  })

  it('az olvasatlanok száma a menüben és a fejléc csengőjén', async () => {
    await renderLoaded()
    expect(badges(2)).toHaveLength(2)
    expect(sidebarLink()).toHaveAccessibleName('Értesítések 2 olvasatlan értesítés')
    // Menüpont és fejléc-csengő.
    expect(screen.getAllByRole('link', { name: 'Értesítések 2 olvasatlan értesítés' })).toHaveLength(2)
  })

  it('olvasottnak jelölés gombbal: a jelző azonnal csökken, és mentődik', async () => {
    const { user } = await renderLoaded()

    await user.click(screen.getByRole('button', { name: 'Olvasottnak jelölés: Tej (2,8%)' }))

    expect(badges(1)).toHaveLength(2)
    expect(within(items()[0]).queryByRole('button', { name: /Olvasottnak jelölés/ })).not.toBeInTheDocument()
    await waitFor(() => expect(storedNotifications().find((n) => n.id === 3)?.isRead).toBe(true), WAIT)
    expect(badges(1)).toHaveLength(2)
  })

  it('ha az olvasottnak jelölés nem sikerül, visszaáll és hibát mutat', async () => {
    vi.spyOn(notificationService, 'markAsRead').mockRejectedValueOnce(new ApiError('Szerverhiba történt.', 'server_error', 500))
    const { user } = await renderLoaded()

    await user.click(screen.getByRole('button', { name: 'Olvasottnak jelölés: Tej (2,8%)' }))

    expect(await screen.findByText(/Nem sikerült olvasottnak jelölni: .*Szerverhiba történt\./)).toBeInTheDocument()
    expect(badges(2)).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Olvasottnak jelölés: Tej (2,8%)' })).toBeInTheDocument()
  })

  it('„Összes olvasottnak jelölése”: mind olvasott lesz, a jelző eltűnik', async () => {
    const { user } = await renderLoaded()

    await user.click(screen.getByRole('button', { name: 'Összes olvasottnak jelölése' }))

    expect(badges(2)).toHaveLength(0)
    expect(screen.queryAllByRole('img', { name: /olvasatlan értesítés/ })).toHaveLength(0)
    await waitFor(() => expect(storedNotifications().every((n) => n.isRead)).toBe(true), WAIT)
    expect(screen.queryByRole('button', { name: 'Összes olvasottnak jelölése' })).not.toBeInTheDocument()
  })

  it('elvetés: azonnal eltűnik (a jelző is frissül), és elvetettként marad meg (nem jön vissza)', async () => {
    const { user } = await renderLoaded()

    await user.click(screen.getByRole('button', { name: 'Elvetés: Trappista sajt' }))

    expect(messagesShown()).toEqual(['A(z) Tej (2,8%) ma lejár!', 'A(z) Kefir lejárt!'])
    expect(badges(1)).toHaveLength(2)
    // A fókusz a következő értesítés „Elvetés” gombjára kerül.
    expect(screen.getByRole('button', { name: 'Elvetés: A(z) Kefir lejárt!' })).toHaveFocus()
    // A backendhez hasonlóan nem törlődik, hanem elvetettnek jelölődik (#11), így a lekérdezés sem hozza vissza.
    await waitFor(
      () => expect(storedNotifications().find((n) => n.id === 2)).toMatchObject({ isDismissed: true, isRead: true }),
      WAIT,
    )
    expect((await notificationService.getNotifications()).map((n) => n.id)).toEqual([3, 1])
  })

  it('ha az elvetés nem sikerül, a helyére visszakerül és hibát mutat', async () => {
    vi.spyOn(notificationService, 'deleteNotification').mockRejectedValueOnce(
      new ApiError('Nem sikerült kapcsolódni a szerverhez.', 'network'),
    )
    const { user } = await renderLoaded()

    await user.click(screen.getByRole('button', { name: 'Elvetés: Trappista sajt' }))

    expect(await screen.findByText(/Nem sikerült elvetni: .*Nem sikerült kapcsolódni a szerverhez\./)).toBeInTheDocument()
    expect(messagesShown()).toEqual([
      'A(z) Tej (2,8%) ma lejár!',
      'A(z) Trappista sajt 2 nap múlva lejár.',
      'A(z) Kefir lejárt!',
    ])
    expect(badges(2)).toHaveLength(2)
  })

  it('az értesítésre kattintva a Hűtőmre visz, az élelmiszer nevére szűrve, és olvasottnak jelöli', async () => {
    const { user, router } = await renderLoaded()

    await user.click(screen.getByRole('link', { name: /A\(z\) Tej \(2,8%\) ma lejár!/ }))

    expect(router.state.location.pathname).toBe(ROUTES.fridge)
    expect(new URLSearchParams(router.state.location.search).get('q')).toBe('Tej (2,8%)')
    await waitFor(() => expect(storedNotifications().find((n) => n.id === 3)?.isRead).toBe(true), WAIT)
    await waitFor(() => expect(badges(1).length).toBeGreaterThan(0), WAIT)
  })

  it('a törölt tétel értesítése nem link', async () => {
    await renderLoaded()
    expect(screen.queryByRole('link', { name: /Kefir/ })).not.toBeInTheDocument()
  })

  it('szűrő: Mind / Olvasatlan (az URL-ben)', async () => {
    const { user, router } = await renderLoaded()
    const filter = (name: RegExp) => within(screen.getByRole('group', { name: 'Szűrés olvasottság szerint' })).getByRole('button', { name })

    expect(filter(/^Mind/)).toHaveAttribute('aria-pressed', 'true')
    await user.click(filter(/^Olvasatlan/))

    expect(filter(/^Olvasatlan/)).toHaveAttribute('aria-pressed', 'true')
    expect(router.state.location.search).toBe('?szures=olvasatlan')
    expect(messagesShown()).toEqual(['A(z) Tej (2,8%) ma lejár!', 'A(z) Trappista sajt 2 nap múlva lejár.'])

    await user.click(screen.getByRole('button', { name: 'Összes olvasottnak jelölése' }))
    expect(screen.getByText('Nincs olvasatlan értesítés.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Összes értesítés mutatása' }))
    expect(messagesShown()).toHaveLength(3)
  })

  it('üres állapot', async () => {
    seed([], [30, 30])
    renderApp()
    expect(
      await screen.findByText('Nincs új értesítés – minden élelmiszered rendben van.', undefined, WAIT),
    ).toBeInTheDocument()
    expect(screen.queryAllByRole('img', { name: /olvasatlan értesítés/ })).toHaveLength(0)
  })

  it('betöltés, majd hiba esetén újrapróbálható', async () => {
    vi.spyOn(notificationService, 'getNotifications').mockRejectedValueOnce(
      new ApiError('Nem sikerült kapcsolódni a szerverhez.', 'network'),
    )
    const { user } = renderApp()
    expect(screen.getByRole('status', { name: 'Betöltés…' })).toBeInTheDocument()

    expect(await screen.findByText('Nem sikerült betölteni az értesítéseket', undefined, WAIT)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Újrapróbálás' }))

    expect(await screen.findByRole('list', { name: 'Értesítések listája' }, WAIT)).toBeInTheDocument()
  })

  it('9-nél több olvasatlan esetén a jelző „9+”', async () => {
    seed(
      Array.from({ length: 12 }, (_, index) => ({
        id: index + 1,
        foodItemId: 1,
        message: `A(z) Tej (2,8%) ${index + 1}. figyelmeztetés`,
        isRead: false,
        hoursAgo: index + 1,
      })),
      [0, 30], // a sajthoz ne jöjjön létre 13. értesítés
    )
    await renderLoaded()

    const [badge] = badges(12)
    expect(badge).toHaveTextContent('9+')
    expect(badges(12)).toHaveLength(2)
  })
})
