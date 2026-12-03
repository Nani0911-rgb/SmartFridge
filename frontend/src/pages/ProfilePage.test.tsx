import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { shoppingListService } from '@/api/shoppingListService'
import { ROUTES } from '@/constants/routes'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { NotificationsProvider } from '@/features/notifications/NotificationsProvider'
import { ProfilePage } from './ProfilePage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }

const auth: AuthContextValue = {
  user: { id: 1, userName: 'demo', email: 'demo@smartfridge.hu', createdAt: '2026-11-25T08:00:00Z' },
  status: 'authenticated',
  sessionExpired: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(async () => {}),
}

function renderProfile() {
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      {
        element: (
          <NotificationsProvider>
            <Outlet />
          </NotificationsProvider>
        ),
        children: [{ path: ROUTES.profile, element: <ProfilePage /> }],
      },
    ],
    { initialEntries: [ROUTES.profile] },
  )
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
  return { user }
}

const group = (name: string) => screen.getByRole('region', { name })
/** A statisztika egy sorának értéke a felirata alapján. */
const stat = (label: string) => screen.getByText(label, { selector: 'dt, dt *' }).closest('div')!.querySelector('dd')!.textContent

async function renderLoaded() {
  const result = renderProfile()
  await within(group('Hűtő')).findByText('Élelmiszerek a hűtőben', undefined, WAIT)
  await within(group('Receptek')).findByText('Most elkészíthető', undefined, WAIT)
  await within(group('Bevásárlólista')).findByText('Megvásárolandó / megvásárolt', undefined, WAIT)
  await within(group('Értesítések')).findByText('Olvasatlan értesítés', undefined, WAIT)
  return result
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók a mintaadatokkal
})

describe('ProfilePage (mock mód)', () => {
  it('a fiókadatok megjelennek: avatar, név, e-mail, regisztráció dátuma, és őszinte jelzés a módosításról', async () => {
    await renderLoaded()

    expect(screen.getByRole('heading', { level: 2, name: 'demo' })).toBeInTheDocument()
    expect(screen.getByText('D')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByText('demo@smartfridge.hu')).toBeInTheDocument()
    expect(screen.getByText('2026. november 25.')).toBeInTheDocument()
    expect(screen.getByText('7 napja vagy velünk')).toBeInTheDocument()
    expect(screen.getByText(/módosítása jelenleg nem érhető el/)).toBeInTheDocument()
    // Nincs szerkesztő űrlap.
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('statisztika a mintaadatokból', async () => {
    await renderLoaded()

    expect(stat('Élelmiszerek a hűtőben')).toBe('10')
    expect(stat('Ebből lejárt / hamarosan lejár')).toBe('2 / 4')
    // 600 + 550 + 408 + 1315 + 720 + 892,5 + 600 + 1792,5 + 1540, és a 10 tojás: 10 × 55 g × 1,55 = 852,5 (#12)
    await waitFor(() => expect(stat('Becsült összes kalória')).toBe('9271 kcal'))
    // Minden darabos tételnél ismert a darabtömeg, így nincs kihagyott tétel.
    expect(screen.queryByText(/darabos tétel nélkül/)).not.toBeInTheDocument()
    expect(stat('Most elkészíthető')).toBe('3')
    expect(stat('Megvásárolandó / megvásárolt')).toBe('4 / 2')
    expect(stat('Olvasatlan értesítés')).toBe('6')
  })

  it('egy forrás hibája csak a saját blokkját érinti, és újrapróbálható', async () => {
    vi.spyOn(shoppingListService, 'getItems').mockRejectedValueOnce(new ApiError('Szerverhiba történt.', 'server_error', 500))
    const { user } = renderProfile()

    const shopping = group('Bevásárlólista')
    expect(await within(shopping).findByRole('alert', undefined, WAIT)).toHaveTextContent('Szerverhiba történt.')
    expect(await within(group('Hűtő')).findByText('Élelmiszerek a hűtőben', undefined, WAIT)).toBeInTheDocument()

    await user.click(within(shopping).getByRole('button', { name: 'Újrapróbálás' }))
    expect(await within(shopping).findByText('Megvásárolandó / megvásárolt', undefined, WAIT)).toBeInTheDocument()
  })

  it('kijelentkezés gomb', async () => {
    const { user } = await renderLoaded()
    await user.click(screen.getByRole('button', { name: 'Kijelentkezés' }))
    expect(auth.logout).toHaveBeenCalled()
  })

  it('demó mód: látszik a jelzés és a visszaállítás; megerősítés után visszatölti a mintaadatokat', async () => {
    localStorage.setItem('smartfridge:foodItems:1', '[]')
    localStorage.setItem('smartfridge:shoppingList:1', '[]')
    const { user } = await renderLoaded()
    expect(stat('Élelmiszerek a hűtőben')).toBe('0')
    expect(stat('Megvásárolandó / megvásárolt')).toBe('0 / 0')
    expect(screen.getByText('Demó mód – az adatok csak ebben a böngészőben tárolódnak.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Demóadatok visszaállítása' }))
    const dialog = screen.getByRole('dialog', { name: 'Demóadatok visszaállítása' })
    await user.click(within(dialog).getByRole('button', { name: 'Visszaállítás' }))

    expect(await screen.findByText('A demóadatok visszaálltak a mintaadatokra.', undefined, WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(stat('Élelmiszerek a hűtőben')).toBe('10'), WAIT)
    await waitFor(() => expect(stat('Megvásárolandó / megvásárolt')).toBe('4 / 2'), WAIT)
    await waitFor(() => expect(stat('Olvasatlan értesítés')).toBe('6'), WAIT)
  })

  it('a visszaállítás megszakítható', async () => {
    const { user } = await renderLoaded()
    await user.click(screen.getByRole('button', { name: 'Demóadatok visszaállítása' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mégse' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
