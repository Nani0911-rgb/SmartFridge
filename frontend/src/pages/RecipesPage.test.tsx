/**
 * A Receptek lista és a részletes oldal a valódi mock szolgáltatással (a mintahűtővel összevetve),
 * memóriabeli routerrel (a szűrők az URL-ben vannak).
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { recipeService } from '@/api/recipeService'
import { ROUTES } from '@/constants/routes'
import { RecipeDetailPage } from './RecipeDetailPage'
import { RecipesPage } from './RecipesPage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }

function renderApp(initialEntry: string = ROUTES.recipes) {
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      { path: ROUTES.recipes, element: <RecipesPage /> },
      { path: ROUTES.recipeDetail, element: <RecipeDetailPage /> },
    ],
    { initialEntries: [initialEntry] },
  )
  render(<RouterProvider router={router} />)
  return { user, router }
}

async function renderLoadedList(initialEntry?: string) {
  const result = renderApp(initialEntry)
  await screen.findByText('8 recept', undefined, WAIT)
  return result
}

/** A kártyák címei sorrendben (minden kártya címe egy link a részletes oldalra). */
const cardTitles = () => screen.queryAllByRole('link').map((link) => link.textContent)

const card = (title: string) => {
  const heading = screen.getByRole('heading', { name: title })
  const item = heading.closest('li')
  if (!item) throw new Error(`Nincs kártya: ${title}`)
  return item
}

const filterButton = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Szűrés elkészíthetőség szerint' })).getByRole('button', { name })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók a mintahűtővel
})

describe('RecipesPage', () => {
  it('betöltés közben jelzi a töltést, utána a recepteket rendezve mutatja', async () => {
    renderApp()
    expect(screen.getByRole('status', { name: 'Betöltés…' })).toBeInTheDocument()

    await screen.findByText('8 recept', undefined, WAIT)
    expect(screen.getByText('3 elkészíthető a hűtődből')).toBeInTheDocument()
    // Elkészíthetők elöl (ábécérendben), utána a legkevesebb hiányzóval.
    expect(cardTitles()).toEqual([
      'Krumplipüré',
      'Rántotta',
      'Tejfölös-sajtos csirkemell',
      'Rakott krumpli',
      'Sajtos melegszendvics',
      'Palacsinta',
      'Gyümölcsös joghurt',
      'Paprikás csirke rizzsel',
    ])
  })

  it('a kártya mutatja az adagot, a kalóriát és a hűtővel való összevetést', async () => {
    await renderLoadedList()

    const rantotta = within(card('Rántotta'))
    expect(rantotta.getByText('Elkészíthető')).toBeInTheDocument()
    expect(rantotta.getByText('2 adag')).toBeInTheDocument()
    expect(rantotta.getByText('257 kcal/adag')).toBeInTheDocument()
    expect(rantotta.getByText('3/3 hozzávaló megvan')).toBeInTheDocument()

    const palacsinta = within(card('Palacsinta'))
    expect(palacsinta.getByText('Hiányzik 2 hozzávaló')).toBeInTheDocument()
    expect(palacsinta.getByText('2/4 hozzávaló megvan')).toBeInTheDocument()
  })

  it('szűr elkészíthetőség szerint, a szűrő az URL-be kerül', async () => {
    const { user, router } = await renderLoadedList()

    expect(filterButton(/^Elkészíthető/)).toHaveTextContent('3')
    await user.click(filterButton(/^Elkészíthető/))
    expect(filterButton(/^Elkészíthető/)).toHaveAttribute('aria-pressed', 'true')
    expect(cardTitles()).toEqual(['Krumplipüré', 'Rántotta', 'Tejfölös-sajtos csirkemell'])
    await waitFor(() => expect(router.state.location.search).toBe('?status=can-make'))

    await user.click(filterButton(/^Hiányzik valami/))
    expect(cardTitles()).toHaveLength(5)
  })

  it('ékezetfüggetlenül keres cím szerint; a darabszámok a keresést követik', async () => {
    const { user, router } = await renderLoadedList()

    await user.type(screen.getByRole('searchbox', { name: 'Keresés cím szerint' }), 'csirke')
    expect(cardTitles()).toEqual(['Tejfölös-sajtos csirkemell', 'Paprikás csirke rizzsel'])
    expect(filterButton(/^Mind/)).toHaveTextContent('2')
    expect(filterButton(/^Elkészíthető/)).toHaveTextContent('1')
    await waitFor(() => expect(router.state.location.search).toBe('?q=csirke'))

    await user.clear(screen.getByRole('searchbox', { name: 'Keresés cím szerint' }))
    await user.type(screen.getByRole('searchbox', { name: 'Keresés cím szerint' }), 'GYUMOLCS')
    expect(cardTitles()).toEqual(['Gyümölcsös joghurt'])
  })

  it('URL-ből indul, és találat nélkül a szűrők törölhetők', async () => {
    const { user } = await renderLoadedList(`${ROUTES.recipes}?q=rantotta&status=missing`)

    expect(screen.getByRole('searchbox', { name: 'Keresés cím szerint' })).toHaveValue('rantotta')
    expect(screen.getByRole('heading', { name: 'Nincs a szűrésnek megfelelő recept' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Szűrők törlése' }))
    expect(cardTitles()).toHaveLength(8)
    expect(screen.getByRole('searchbox', { name: 'Keresés cím szerint' })).toHaveValue('')
  })

  it('hiba esetén üzenetet mutat, és újrapróbálható', async () => {
    const getRecipes = vi.spyOn(recipeService, 'getRecipes')
    getRecipes.mockRejectedValueOnce(new ApiError('Nem sikerült kapcsolódni a szerverhez.', 'network'))
    const { user } = renderApp()

    const alert = await screen.findByRole('alert', undefined, WAIT)
    expect(alert).toHaveTextContent('Nem sikerült betölteni a recepteket')
    expect(alert).toHaveTextContent('Nem sikerült kapcsolódni a szerverhez.')

    await user.click(within(alert).getByRole('button', { name: 'Újrapróbálás' }))
    expect(await screen.findByText('8 recept', undefined, WAIT)).toBeInTheDocument()
  })

  it('receptek nélkül üres állapotot mutat', async () => {
    vi.spyOn(recipeService, 'getRecipes').mockResolvedValue([])
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Még nincsenek receptek' }, WAIT)).toBeInTheDocument()
  })
})

describe('RecipeDetailPage', () => {
  it('a kártyáról a részletes oldalra visz, onnan vissza a szűrt listára', async () => {
    const { user, router } = await renderLoadedList(`${ROUTES.recipes}?status=missing`)

    await user.click(screen.getByRole('link', { name: 'Rakott krumpli' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Rakott krumpli' }, WAIT)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/receptek/4')

    await user.click(screen.getByRole('link', { name: 'Vissza a receptekhez' }))
    await screen.findByText('8 recept', undefined, WAIT)
    expect(router.state.location.search).toBe('?status=missing')
    expect(filterButton(/^Hiányzik valami/)).toHaveAttribute('aria-pressed', 'true')
  })

  it('mutatja az adagot, a kalóriát, a hozzávalókat és a hiányzókat kiemelve', async () => {
    renderApp('/receptek/4')
    await screen.findByRole('heading', { level: 1, name: 'Rakott krumpli' }, WAIT)

    expect(screen.getByText('4 adag')).toBeInTheDocument()
    expect(screen.getByText('Összesen').nextSibling).toHaveTextContent(/kcal$/)
    expect(screen.getByText('Hiányzik 1 hozzávaló')).toBeInTheDocument()
    expect(screen.getByText('3/4 hozzávaló megvan')).toBeInTheDocument()

    const rows = within(screen.getByRole('region', { name: 'Hozzávalók' })).getAllByRole('listitem')
    expect(rows).toHaveLength(4)

    const sourCream = rows.find((row) => row.textContent?.includes('Tejföl'))!
    expect(sourCream).toHaveTextContent('Hiányzik: 2 dl')
    expect(sourCream).toHaveTextContent('4 dl')
    expect(sourCream).toHaveClass('bg-peach-soft')

    const potato = rows.find((row) => row.textContent?.includes('Burgonya'))!
    expect(potato).toHaveTextContent('Megvan:')
    expect(potato).toHaveTextContent('1,5 kg')
    expect(potato).not.toHaveTextContent('Hiányzik')

    expect(within(screen.getByRole('region', { name: 'Elkészítés' })).getAllByRole('listitem')).toHaveLength(3)
  })

  it('nem létező receptnél „nem található” állapotot mutat', async () => {
    renderApp('/receptek/999')
    expect(await screen.findByRole('heading', { name: 'A recept nem található' }, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Az összes recept' })).toHaveAttribute('href', '/receptek')
  })

  it('érvénytelen azonosítónál kérés nélkül „nem található”', () => {
    const getRecipe = vi.spyOn(recipeService, 'getRecipe')
    renderApp('/receptek/abc')
    expect(screen.getByRole('heading', { name: 'A recept nem található' })).toBeInTheDocument()
    expect(getRecipe).not.toHaveBeenCalled()
  })

  it('hiba esetén újrapróbálható', async () => {
    vi.spyOn(recipeService, 'getRecipe').mockRejectedValueOnce(new ApiError('Szerverhiba történt.', 'server_error', 500))
    const { user } = renderApp('/receptek/1')

    const alert = await screen.findByRole('alert', undefined, WAIT)
    expect(alert).toHaveTextContent('Nem sikerült betölteni a receptet')
    await user.click(within(alert).getByRole('button', { name: 'Újrapróbálás' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Rántotta' }, WAIT)).toBeInTheDocument()
  })
})
