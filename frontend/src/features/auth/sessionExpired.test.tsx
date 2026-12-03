import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { routes } from '@/routes/routes'
import { AuthProvider } from './AuthProvider'

const WAIT = { timeout: 5000 }
const SESSION_KEY = 'smartfridge:mock-session-user-id'

describe('lejárt munkamenet (401)', () => {
  it('a bejelentkezési oldalra visz az üzenettel, majd belépés után oda tér vissza, ahonnan jött', async () => {
    sessionStorage.setItem(SESSION_KEY, '1')
    const router = createMemoryRouter(routes, { initialEntries: [ROUTES.home] })
    const user = userEvent.setup()
    render(
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>,
    )
    expect(await screen.findByRole('heading', { level: 1, name: /^Szia/ }, WAIT)).toBeInTheDocument()

    // A munkamenet a háttérben lejár: a következő adatlekérés 401-et kap.
    sessionStorage.removeItem(SESSION_KEY)
    const nav = screen.getAllByRole('navigation')[0]
    await user.click(within(nav).getByRole('link', { name: /Hűtőm/ }))

    expect(await screen.findByText('A munkameneted lejárt, jelentkezz be újra.', undefined, WAIT)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(ROUTES.login)

    await user.type(screen.getByLabelText('E-mail-cím'), 'demo@smartfridge.hu')
    await user.type(screen.getByLabelText('Jelszó'), 'Demo1234')
    await user.click(screen.getByRole('button', { name: 'Bejelentkezés' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Hűtőm' }, WAIT)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(ROUTES.fridge)
    expect(screen.queryByText('A munkameneted lejárt, jelentkezz be újra.')).not.toBeInTheDocument()
  })

  it('kijelentkezett látogatónak nem írja ki, hogy lejárt a munkamenete', async () => {
    const router = createMemoryRouter(routes, { initialEntries: [ROUTES.fridge] })
    render(
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>,
    )

    expect(await screen.findByRole('button', { name: 'Bejelentkezés' }, WAIT)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(ROUTES.login)
    expect(screen.queryByText('A munkameneted lejárt, jelentkezz be újra.')).not.toBeInTheDocument()
  })
})
