import { render, screen, within } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { NotificationsProvider } from '@/features/notifications/NotificationsProvider'
import { ProfilePage } from './ProfilePage'

// Valódi backend mód: a szolgáltatások a http változatok.
vi.mock('@/api/config', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/config')>()),
  USE_MOCK: false,
}))

const auth: AuthContextValue = {
  user: { id: 1, userName: 'teszt', email: 'teszt@smartfridge.hu', createdAt: '2026-11-29T10:00:00Z' },
  status: 'authenticated',
  sessionExpired: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}

beforeEach(() => {
  // A backend nem érhető el: minden kérés hálózati hibával zárul.
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
})

describe('ProfilePage (valódi backend mód)', () => {
  it('nincs demó jelzés és visszaállítás; a statisztika blokkjai hibát mutatnak, a fiókadatok látszanak', async () => {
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

    expect(screen.getByText('teszt@smartfridge.hu')).toBeInTheDocument()
    expect(await within(screen.getByRole('region', { name: 'Hűtő' })).findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Kijelentkezés' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Demóadatok visszaállítása' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Demó mód/)).not.toBeInTheDocument()
    expect(vi.mocked(fetch)).toHaveBeenCalled()
  })
})
