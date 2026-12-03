/**
 * A recept részletes oldalának „Hiányzók a bevásárlólistára” funkciója a valódi mock
 * szolgáltatásokkal (mintahűtő + saját bevásárlólista).
 */
import { render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { recipeService } from '@/api/recipeService'
import { shoppingListService } from '@/api/shoppingListService'
import { ROUTES } from '@/constants/routes'
import { INGREDIENT_IDS } from '@/mocks/ingredients'
import type { StoredShoppingListItem } from '@/mocks/shoppingListStore'
import { RecipeDetailPage } from './RecipeDetailPage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }

/** A mintahűtőből: a Rakott krumplihoz csak 2 dl tejföl hiányzik, a Palacsintához liszt és olaj. */
const RAKOTT_KRUMPLI = 4
const PALACSINTA = 6
const RANTOTTA = 1

const ADD_BUTTON = { name: 'Hiányzók a bevásárlólistára' }

function setShoppingList(items: Omit<StoredShoppingListItem, 'userId'>[]) {
  localStorage.setItem('smartfridge:shoppingList:1', JSON.stringify(items.map((item) => ({ ...item, userId: 1 }))))
}

async function renderRecipe(id: number) {
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      { path: ROUTES.recipeDetail, element: <RecipeDetailPage /> },
      { path: ROUTES.shoppingList, element: <h1>Bevásárlólista oldal</h1> },
    ],
    { initialEntries: [`/receptek/${id}`] },
  )
  render(<RouterProvider router={router} />)
  // Betöltés közben is van (rejtett) h1, ezért a betöltött recept hozzávalóira várunk.
  await screen.findByRole('region', { name: 'Hozzávalók' }, WAIT)
  return { user, router }
}

/** A gomb, amint a bevásárlólista is betöltődött (addig tiltott). */
async function enabledAddButton() {
  const button = screen.getByRole('button', ADD_BUTTON)
  await waitFor(() => expect(button).toBeEnabled(), WAIT)
  return button
}

const ingredientRow = (name: string) =>
  within(screen.getByRole('region', { name: 'Hozzávalók' }))
    .getAllByRole('listitem')
    .find((row) => row.textContent?.includes(name))!

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók a mintahűtővel
  setShoppingList([])
})

describe('RecipeDetailPage – hiányzók a bevásárlólistára', () => {
  it('a gomb csak akkor jelenik meg, ha van hiányzó hozzávaló', async () => {
    await renderRecipe(RANTOTTA)
    expect(screen.getByText('Elkészíthető')).toBeInTheDocument()
    expect(screen.queryByRole('button', ADD_BUTTON)).not.toBeInTheDocument()
  })

  it('kijelentkezve (nincs hűtővel összevetve) nincs gomb', async () => {
    sessionStorage.removeItem(SESSION_KEY)
    await renderRecipe(RAKOTT_KRUMPLI)
    expect(screen.queryByText(/Hiányzik/)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', ADD_BUTTON)).not.toBeInTheDocument()
  })

  it('ha semmi sincs fent, megerősítés nélkül felveszi; utána jelzi, hogy már a listán van', async () => {
    const { user, router } = await renderRecipe(RAKOTT_KRUMPLI)
    expect(ingredientRow('Tejföl')).not.toHaveTextContent('már a bevásárlólistán')

    await user.click(await enabledAddButton())

    expect(await screen.findByText(/1 új tétel felkerült a bevásárlólistára\./, undefined, WAIT)).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(ingredientRow('Tejföl')).toHaveTextContent('már a bevásárlólistán')
    // Minden hiányzó fent van: gomb helyett tájékoztatás.
    expect(screen.getByText(/Minden hiányzó hozzávaló a bevásárlólistán van\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', ADD_BUTTON)).not.toBeInTheDocument()

    const items = await shoppingListService.getItems()
    expect(items).toEqual([expect.objectContaining({ ingredientId: INGREDIENT_IDS.tejfol, quantity: 2, unit: 'dl' })])

    await user.click(screen.getByRole('link', { name: 'Bevásárlólista megnyitása' }))
    expect(router.state.location.pathname).toBe('/bevasarlolista')
  })

  it('a hozzávaló mellett jelzi, ha már legalább a hiányzó mennyiségben a listán van', async () => {
    setShoppingList([
      { id: 100, ingredientId: INGREDIENT_IDS.liszt, quantity: 1, unit: 'kg', isChecked: false },
      // Kipipálva: nem számít.
      { id: 101, ingredientId: INGREDIENT_IDS.napraforgoolaj, quantity: 1, unit: 'l', isChecked: true },
    ])
    await renderRecipe(PALACSINTA)
    await enabledAddButton()

    expect(ingredientRow('Búzaliszt')).toHaveTextContent('már a bevásárlólistán')
    expect(ingredientRow('Napraforgóolaj')).not.toHaveTextContent('már a bevásárlólistán')
  })

  it('ha minden hiányzó fent van, gomb helyett ezt írja ki, linkkel', async () => {
    setShoppingList([{ id: 100, ingredientId: INGREDIENT_IDS.tejfol, quantity: 0.5, unit: 'l', isChecked: false }])
    await renderRecipe(RAKOTT_KRUMPLI)

    expect(await screen.findByText(/Minden hiányzó hozzávaló a bevásárlólistán van\./, undefined, WAIT)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Bevásárlólista megnyitása' })).toHaveAttribute('href', '/bevasarlolista')
    expect(screen.queryByRole('button', ADD_BUTTON)).not.toBeInTheDocument()
  })

  describe('ha már van fent valami a hiányzókból', () => {
    beforeEach(() => {
      setShoppingList([{ id: 100, ingredientId: INGREDIENT_IDS.liszt, quantity: 1, unit: 'kg', isChecked: false }])
    })

    it('megerősítést kér, felsorolja, mi kerül fel és miből van elég; csak megerősítés után hív', async () => {
      const addMissing = vi.spyOn(recipeService, 'addMissingToShoppingList')
      const { user } = await renderRecipe(PALACSINTA)

      await user.click(await enabledAddButton())
      const dialog = screen.getByRole('dialog', { name: 'Hiányzók a bevásárlólistára' })
      expect(dialog).toHaveTextContent('Új tételként felkerül:Napraforgóolaj: 3 cl')
      expect(dialog).toHaveTextContent('Már elég van a listán, nem változik:Búzaliszt (BL55): kell 20 dkg, a listán 1 kg')
      expect(dialog).not.toHaveTextContent('Nő a mennyisége')
      expect(dialog).toHaveTextContent('csak a különbség kerül fel')
      expect(addMissing).not.toHaveBeenCalled()

      await user.click(within(dialog).getByRole('button', { name: 'Felvétel a listára' }))
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)

      expect(addMissing).toHaveBeenCalledTimes(1)
      expect(screen.getByText(/^1 új tétel felkerült a bevásárlólistára\./)).toBeInTheDocument()
      expect(ingredientRow('Napraforgóolaj')).toHaveTextContent('már a bevásárlólistán')
      // A lisztből elég volt fent: nem nőtt.
      const items = await shoppingListService.getItems()
      expect(items.find((item) => item.id === 100)).toMatchObject({ quantity: 1, unit: 'kg' })
    })

    it('a megerősítés elvethető, ilyenkor nem hív', async () => {
      const addMissing = vi.spyOn(recipeService, 'addMissingToShoppingList')
      const { user } = await renderRecipe(PALACSINTA)

      await user.click(await enabledAddButton())
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mégse' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(addMissing).not.toHaveBeenCalled()
    })

    it('részben fent lévő hozzávalónál megmutatja, mennyivel nő a meglévő tétel, és csak a különbséget adja hozzá', async () => {
      setShoppingList([{ id: 100, ingredientId: INGREDIENT_IDS.liszt, quantity: 5, unit: 'dkg', isChecked: false }])
      const { user } = await renderRecipe(PALACSINTA)

      expect(ingredientRow('Búzaliszt')).not.toHaveTextContent('már a bevásárlólistán')
      await user.click(await enabledAddButton())
      const dialog = screen.getByRole('dialog')
      expect(dialog).toHaveTextContent('Nő a mennyisége a listán:Búzaliszt (BL55): 5 dkg → 20 dkg (+15 dkg)')
      expect(dialog).toHaveTextContent('Új tételként felkerül:Napraforgóolaj: 3 cl')

      await user.click(within(dialog).getByRole('button', { name: 'Felvétel a listára' }))
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)

      expect(screen.getByText(/^1 új tétel felkerült a bevásárlólistára, 1 tétel mennyisége nőtt\./)).toBeInTheDocument()
      const items = await shoppingListService.getItems()
      expect(items.find((item) => item.id === 100)).toMatchObject({ quantity: 20, unit: 'dkg' })
    })
  })

  it('mentés közben a gomb tiltott és töltést mutat; a dupla kattintás csak egyszer hív', async () => {
    const addMissing = vi.spyOn(recipeService, 'addMissingToShoppingList')
    const { user } = await renderRecipe(RAKOTT_KRUMPLI)
    const button = await enabledAddButton()

    await user.dblClick(button)

    expect(screen.getByRole('button', { name: 'Mentés…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Mentés…' })).toHaveAttribute('aria-busy', 'true')
    expect(await screen.findByText(/1 új tétel felkerült a bevásárlólistára\./, undefined, WAIT)).toBeInTheDocument()
    expect(addMissing).toHaveBeenCalledTimes(1)
    expect(await shoppingListService.getItems()).toEqual([expect.objectContaining({ quantity: 2 })])
  })

  it('ha a szerver szerint már minden fent van (üres válasz), ezt jelzi, és frissíti a listát', async () => {
    vi.spyOn(recipeService, 'addMissingToShoppingList').mockResolvedValueOnce([])
    const getItems = vi.spyOn(shoppingListService, 'getItems')
    const { user } = await renderRecipe(RAKOTT_KRUMPLI)
    const button = await enabledAddButton()
    const callsBefore = getItems.mock.calls.length
    await user.click(button)

    expect(
      await screen.findByText(/^Minden hiányzó hozzávaló már a bevásárlólistán van\./, undefined, WAIT),
    ).toBeInTheDocument()
    await waitFor(() => expect(getItems.mock.calls.length).toBeGreaterThan(callsBefore), WAIT)
  })

  it('hibánál az ApiError üzenetét mutatja, és a gomb újra használható', async () => {
    vi.spyOn(recipeService, 'addMissingToShoppingList').mockRejectedValueOnce(
      new ApiError('Nem sikerült kapcsolódni a szerverhez.', 'network'),
    )
    const { user } = await renderRecipe(RAKOTT_KRUMPLI)

    await user.click(await enabledAddButton())

    expect(await screen.findByRole('alert', undefined, WAIT)).toHaveTextContent('Nem sikerült kapcsolódni a szerverhez.')
    expect(screen.getByRole('button', ADD_BUTTON)).toBeEnabled()
    expect(ingredientRow('Tejföl')).not.toHaveTextContent('már a bevásárlólistán')
  })
})
