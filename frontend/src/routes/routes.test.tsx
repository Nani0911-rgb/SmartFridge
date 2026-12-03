import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { routes } from './routes'

// A Hűtőm oldal megjelenítése hibát dob: így ellenőrizhető az útvonalak hibahatára.
vi.mock('@/pages/FridgePage', () => ({
  FridgePage: () => {
    throw new Error('Teszthiba')
  },
}))

const WAIT = { timeout: 5000 }
const SESSION_KEY = 'smartfridge:mock-session-user-id'

function renderApp(path: string) {
  // A demófiók (id = 1) bejelentkezett mock munkamenete.
  sessionStorage.setItem(SESSION_KEY, '1')
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>,
  )
  return { router, user: userEvent.setup() }
}

describe('útvonalak – hibahatár', () => {
  it('ha egy oldal hibát dob, barátságos hibaoldal jelenik meg az elrendezésen belül, a navigáció megmarad', async () => {
    // A React és a hibaoldal is naplózza a hibát; a tesztkimenetet ne szemetelje.
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { router, user } = renderApp(ROUTES.fridge)

    expect(await screen.findByRole('heading', { level: 1, name: 'Valami hiba történt' }, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Újratöltés' })).toBeInTheDocument()
    expect(consoleError).toHaveBeenCalled()

    // A menü használható marad.
    const nav = screen.getAllByRole('navigation')[0]
    expect(within(nav).getByRole('link', { name: /Receptek/ })).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Vissza a kezdőlapra' }))
    expect(router.state.location.pathname).toBe(ROUTES.home)
    expect(screen.queryByRole('heading', { name: 'Valami hiba történt' })).not.toBeInTheDocument()
  })
})
