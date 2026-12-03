import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { recipeService } from '@/api/recipeService'
import { shoppingListService } from '@/api/shoppingListService'
import { ROUTES } from '@/constants/routes'
import { AuthContext, type AuthContextValue } from '@/features/auth/authContext'
import { HomePage } from './HomePage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }

const auth: AuthContextValue = {
  user: { id: 1, userName: 'demo', email: 'demo@smartfridge.hu', createdAt: '2026-01-01T00:00:00Z' },
  status: 'authenticated',
  sessionExpired: false,
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
}

function renderHome() {
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      { path: ROUTES.home, element: <HomePage /> },
      { path: '*', element: <h1>Másik oldal</h1> },
    ],
    { initialEntries: [ROUTES.home] },
  )
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
  return { user, router }
}

const section = (name: string) => screen.getByRole('region', { name })
/** Az összesítő kártya linkje a felirata alapján. */
const summaryLink = (label: string) => screen.getByRole('link', { name: new RegExp(`^${label}`) })

/** Megvárja, hogy mindhárom adatforrás betöltődjön (a mintaadatokkal). */
async function renderLoaded() {
  const result = renderHome()
  await screen.findByRole('list', { name: 'Hamarosan lejáró élelmiszerek' }, WAIT)
  await screen.findByRole('list', { name: 'Ajánlott receptek listája' }, WAIT)
  await screen.findByRole('link', { name: /^Megvásárolandó/ }, WAIT)
  return result
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók a mintahűtővel és -listával
})

describe('HomePage', () => {
  it('üdvözöl, és az adatokból összerakott mondatot mutat', async () => {
    await renderLoaded()
    expect(screen.getByRole('heading', { level: 1, name: 'Szia, demo!' })).toBeInTheDocument()
    expect(
      screen.getByText(/^2 élelmiszered lejárt, 4 hamarosan lejár, és \d+ receptet most is elkészíthetsz\.$/),
    ).toBeInTheDocument()
  })

  it('összesítő kártyák a megfelelő számokkal és linkekkel', async () => {
    await renderLoaded()

    // Mintahűtő: 10 tétel, ebből 2 lejárt és 4 hamarosan lejár; mintalista: 4 megvásárolandó.
    expect(summaryLink('A hűtőben')).toHaveAttribute('href', '/hutom')
    expect(summaryLink('A hűtőben')).toHaveTextContent('10')
    expect(summaryLink('Lejárt vagy hamarosan lejár')).toHaveTextContent('6')
    expect(summaryLink('Lejárt vagy hamarosan lejár')).toHaveTextContent('2 lejárt · 4 hamarosan')
    expect(summaryLink('Lejárt vagy hamarosan lejár')).toHaveAttribute('href', '/hutom?status=expired')
    expect(summaryLink('Megvásárolandó')).toHaveTextContent('4')
    expect(summaryLink('Megvásárolandó')).toHaveAttribute('href', '/bevasarlolista')

    const canMake = (await recipeService.getRecipes()).filter((recipe) => recipe.canMake).length
    expect(summaryLink('Elkészíthető recept')).toHaveTextContent(String(canMake))
    expect(summaryLink('Elkészíthető recept')).toHaveAttribute('href', '/receptek?status=can-make')
  })

  it('„Hamarosan lejár”: legfeljebb 5 tétel lejárat szerint, badge-dzsel és „Összes megtekintése” linkkel', async () => {
    const { user, router } = await renderLoaded()
    const block = section('Hamarosan lejár')

    const rows = within(within(block).getByRole('list')).getAllByRole('listitem')
    expect(rows).toHaveLength(5)
    expect(rows[0]).toHaveTextContent('Tej (2,8%)')
    expect(rows[0]).toHaveTextContent('Lejárt 2 napja')
    expect(rows[1]).toHaveTextContent('Tegnap járt le')
    expect(rows[2]).toHaveTextContent('Holnap jár le')

    await user.click(within(block).getByRole('link', { name: 'Összes megtekintése' }))
    expect(router.state.location.pathname + router.state.location.search).toBe('/hutom?status=expired')
  })

  it('„Ajánlott receptek”: legfeljebb 3, elkészíthetők elöl, jelölve a lejáró alapanyagot', async () => {
    await renderLoaded()
    const block = section('Ajánlott receptek')

    const cards = [...within(block).getByRole('list', { name: 'Ajánlott receptek listája' }).children]
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.length).toBeLessThanOrEqual(3)
    // A mintahűtőben a tejföl, a darált hús és a trappista jár le hamarosan.
    expect(within(block).getAllByText('Felhasználja:').length).toBeGreaterThan(0)
    expect(within(block).getByRole('link', { name: 'Összes recept' })).toHaveAttribute('href', '/receptek')
  })

  it('üres hűtőnél felhívás az első élelmiszer hozzáadására', async () => {
    localStorage.setItem('smartfridge:foodItems:1', '[]')
    const { user, router } = renderHome()

    const cta = await screen.findByRole('link', { name: 'Kezdd az első élelmiszer hozzáadásával' }, WAIT)
    expect(summaryLink('A hűtőben')).toHaveTextContent('0')
    expect(screen.getByText(/A hűtőd még üres/)).toBeInTheDocument()

    await user.click(cta)
    expect(router.state.location.pathname).toBe('/hutom')
  })

  it('ha nincs lejáró tétel: „Minden élelmiszered friss.”', async () => {
    localStorage.setItem(
      'smartfridge:foodItems:1',
      JSON.stringify([
        { id: 1, userId: 1, name: 'Vaj', quantity: 250, unit: 'g', expirationDate: '2026-12-30', caloriesPer100: 717, ingredientId: null },
      ]),
    )
    renderHome()
    expect(
      await within(section('Hamarosan lejár')).findByText('Minden élelmiszered friss.', undefined, WAIT),
    ).toBeInTheDocument()
  })

  it('egy szolgáltatás hibája csak a saját blokkját érinti, és újrapróbálható', async () => {
    vi.spyOn(recipeService, 'getRecipes').mockRejectedValueOnce(new ApiError('Szerverhiba történt.', 'server_error', 500))
    vi.spyOn(shoppingListService, 'getItems').mockRejectedValueOnce(
      new ApiError('Nem sikerült kapcsolódni a szerverhez.', 'network'),
    )
    const { user } = renderHome()

    const recipesBlock = section('Ajánlott receptek')
    const recipesError = await within(recipesBlock).findByRole('alert', undefined, WAIT)
    expect(recipesError).toHaveTextContent('Nem sikerült betölteni a recepteket')
    expect(recipesError).toHaveTextContent('Szerverhiba történt.')

    // A hűtő adatai ettől függetlenül megjelennek.
    expect(await screen.findByRole('list', { name: 'Hamarosan lejáró élelmiszerek' }, WAIT)).toBeInTheDocument()
    expect(summaryLink('A hűtőben')).toHaveTextContent('10')
    expect(screen.getByText(/^2 élelmiszered lejárt, 4 hamarosan lejár\.$/)).toBeInTheDocument()
    // A hibás források kártyái nem linkek, hanem újrapróbálhatók.
    expect(screen.queryByRole('link', { name: /^Elkészíthető recept/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Megvásárolandó/ })).not.toBeInTheDocument()

    await user.click(within(recipesBlock).getByRole('button', { name: 'Újrapróbálás' }))
    expect(await within(recipesBlock).findByRole('list', { name: 'Ajánlott receptek listája' }, WAIT)).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /^Elkészíthető recept/ }, WAIT)).toBeInTheDocument()
  })
})
