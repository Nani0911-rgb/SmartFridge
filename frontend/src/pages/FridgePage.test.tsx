/**
 * A Hűtőm oldal a valódi mock szolgáltatással (`VITE_USE_MOCK` alapértelmezés: mock),
 * memóriabeli routerrel (a szűrők az URL-ben vannak). A mock mesterséges késleltetése
 * miatt a `findBy…` lekérdezések hosszabb időt kapnak.
 */
import { fireEvent, render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { foodService } from '@/api/foodService'
import type { FoodItem } from '@/types/food'
import { FridgePage } from './FridgePage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }

function renderPage(initialEntry = '/hutom') {
  const user = userEvent.setup()
  const router = createMemoryRouter([{ path: '/hutom', element: <FridgePage /> }], {
    initialEntries: [initialEntry],
  })
  render(<RouterProvider router={router} />)
  return { user, router }
}

async function renderLoadedPage(initialEntry?: string) {
  const result = renderPage(initialEntry)
  await screen.findByText('10 tétel', undefined, WAIT)
  return result
}

/** A demófelhasználó hűtőjének felülírása saját tételekkel. */
function seedItems(names: string[]) {
  const items: FoodItem[] = names.map((name, index) => ({
    id: 100 + index,
    name,
    quantity: 1,
    unit: 'db',
    expirationDate: `2026-12-${String(10 + index).padStart(2, '0')}`,
    caloriesPer100: 100,
    userId: 1,
    ingredientId: null,
  }))
  localStorage.setItem('smartfridge:foodItems:1', JSON.stringify(items))
}

const cardNames = () =>
  screen.queryAllByRole('listitem').map((li) => within(li).getByRole('heading').textContent)

const statusButton = (name: RegExp) =>
  within(screen.getByRole('group', { name: 'Szűrés állapot szerint' })).getByRole('button', { name })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók
})

describe('FridgePage', () => {
  describe('hozzáadás, módosítás, törlés', () => {
    it('hozzáadás után megjelenik az új tétel és a visszajelzés', async () => {
      const { user } = await renderLoadedPage()

      await user.click(screen.getByRole('button', { name: 'Új élelmiszer' }))
      const dialog = screen.getByRole('dialog', { name: 'Új élelmiszer' })
      expect(within(dialog).getByLabelText('Élelmiszer neve')).toHaveFocus()
      expect(within(dialog).getByLabelText('Mértékegység')).toHaveValue('g')

      await user.type(within(dialog).getByLabelText('Élelmiszer neve'), 'Maradék lecsó')
      await user.type(within(dialog).getByLabelText('Mennyiség'), '0,5')
      await user.selectOptions(within(dialog).getByLabelText('Mértékegység'), 'kg')
      fireEvent.change(within(dialog).getByLabelText('Lejárati dátum'), { target: { value: '2026-12-04' } })
      await user.type(within(dialog).getByLabelText(/^Kalória/), '95')
      await user.click(within(dialog).getByRole('button', { name: 'Hozzáadás' }))

      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
      expect(screen.getByText('Maradék lecsó hozzáadva.')).toBeInTheDocument()
      expect(await screen.findByRole('heading', { name: 'Maradék lecsó' }, WAIT)).toBeInTheDocument()
      expect(screen.getByText('11 tétel')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Új élelmiszer' })).toHaveFocus()
    })

    it('módosítás után a kártya az új mennyiséget mutatja', async () => {
      const { user } = await renderLoadedPage()

      await user.click(screen.getByRole('button', { name: 'Vaj módosítása' }))
      const dialog = screen.getByRole('dialog', { name: 'Élelmiszer módosítása' })
      const quantity = within(dialog).getByLabelText('Mennyiség')
      expect(quantity).toHaveValue('250')
      await user.clear(quantity)
      await user.type(quantity, '125,5')
      await user.click(within(dialog).getByRole('button', { name: 'Módosítások mentése' }))

      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
      expect(screen.getByText('Vaj módosítva.')).toBeInTheDocument()
      const card = (await screen.findByRole('heading', { name: 'Vaj' }, WAIT)).closest('li')!
      await waitFor(() => expect(within(card).getByText('125,5')).toBeInTheDocument(), WAIT)
    })

    it('törlés megerősítés után a tétel eltűnik', async () => {
      const { user } = await renderLoadedPage()

      await user.click(screen.getByRole('button', { name: 'Vaj törlése' }))
      const dialog = screen.getByRole('dialog', { name: 'Élelmiszer törlése' })
      expect(dialog).toHaveTextContent('Biztosan törlöd: Vaj (250 g)?')

      await user.click(within(dialog).getByRole('button', { name: 'Törlés' }))

      await waitForElementToBeRemoved(() => screen.queryByRole('heading', { name: 'Vaj' }), WAIT)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByText('Vaj törölve.')).toBeInTheDocument()
      expect(screen.getByText('9 tétel')).toBeInTheDocument()
    })

    it('a Mégse gomb nem töröl', async () => {
      const { user } = await renderLoadedPage()
      const deleteSpy = vi.spyOn(foodService, 'deleteFoodItem')

      await user.click(screen.getByRole('button', { name: 'Vaj törlése' }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mégse' }))

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(deleteSpy).not.toHaveBeenCalled()
      expect(screen.getByRole('heading', { name: 'Vaj' })).toBeInTheDocument()
      expect(screen.getByText('10 tétel')).toBeInTheDocument()
    })

    it('üres hűtőnél az EmptyState gombjával is lehet hozzáadni', async () => {
      seedItems([])
      const { user } = renderPage()

      await user.click(await screen.findByRole('button', { name: 'Első élelmiszer hozzáadása' }, WAIT))
      expect(screen.getByRole('dialog', { name: 'Új élelmiszer' })).toBeInTheDocument()
    })
  })

  describe('fókusz törlés után', () => {
    async function deleteItem(user: ReturnType<typeof userEvent.setup>, name: string) {
      await user.click(screen.getByRole('button', { name: `${name} törlése` }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Törlés' }))
      await waitForElementToBeRemoved(() => screen.queryByRole('heading', { name }), WAIT)
    }

    it('a következő kártya Módosítás gombjára kerül', async () => {
      seedItems(['Első', 'Középső', 'Utolsó'])
      const { user } = renderPage()
      await screen.findByText('3 tétel', undefined, WAIT)

      await deleteItem(user, 'Középső')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Utolsó módosítása' })).toHaveFocus(), WAIT)
    })

    it('ha nincs következő, az előzőére', async () => {
      seedItems(['Első', 'Középső', 'Utolsó'])
      const { user } = renderPage()
      await screen.findByText('3 tétel', undefined, WAIT)

      await deleteItem(user, 'Utolsó')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Középső módosítása' })).toHaveFocus(), WAIT)
    })

    it('ha üres lett a hűtő, az EmptyState hozzáadás gombjára', async () => {
      seedItems(['Egyetlen'])
      const { user } = renderPage()
      await screen.findByText('1 tétel', undefined, WAIT)

      await deleteItem(user, 'Egyetlen')
      const addFirst = await screen.findByRole('button', { name: 'Első élelmiszer hozzáadása' }, WAIT)
      await waitFor(() => expect(addFirst).toHaveFocus(), WAIT)
    })

    it('a szűrt nézetben a szűrt lista szomszédjára, az utolsó találat után a Szűrők törlése gombra', async () => {
      seedItems(['Alma', 'Körte', 'Almás pite'])
      const { user } = renderPage('/hutom?q=alma')
      await screen.findByText('3 tétel', undefined, WAIT)
      expect(cardNames()).toEqual(['Alma', 'Almás pite'])

      await deleteItem(user, 'Alma')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Almás pite módosítása' })).toHaveFocus(), WAIT)

      await deleteItem(user, 'Almás pite')
      const clear = await screen.findByRole('button', { name: 'Szűrők törlése' }, WAIT)
      await waitFor(() => expect(clear).toHaveFocus(), WAIT)
    })
  })

  describe('keresés és szűrés', () => {
    it('ékezet és kisbetű nélkül is keres, az URL-be írja, az összesítő a teljes hűtőre vonatkozik', async () => {
      const { user, router } = await renderLoadedPage()

      await user.type(screen.getByRole('searchbox', { name: 'Keresés név szerint' }), 'tojas')

      // A lista azonnal szűr, az URL-be rövid gépelési szünet után kerül.
      expect(cardNames()).toEqual(['Tojás'])
      expect(screen.getByText('10 tétel')).toBeInTheDocument()
      await waitFor(() => expect(router.state.location.search).toBe('?q=tojas'))
    })

    it('az állapotszűrő gombjain a darabszám, és a kiválasztott állapot tételei látszanak', async () => {
      const { user, router } = await renderLoadedPage()

      expect(statusButton(/^Mind/)).toHaveTextContent('Mind10')
      expect(statusButton(/^Mind/)).toHaveAttribute('aria-pressed', 'true')
      expect(statusButton(/^Lejárt/)).toHaveTextContent('Lejárt2')
      expect(statusButton(/^Hamarosan lejár/)).toHaveTextContent('Hamarosan lejár4')
      expect(statusButton(/^Rendben/)).toHaveTextContent('Rendben4')

      await user.click(statusButton(/^Lejárt/))

      expect(statusButton(/^Lejárt/)).toHaveAttribute('aria-pressed', 'true')
      expect(cardNames()).toEqual(['Tej (2,8%)', 'Csirkemell'])
      // Az összesítő továbbra is a teljes hűtőre vonatkozik.
      const summary = screen.getByText('10 tétel').closest('p')!
      expect(summary).toHaveTextContent('10 tétel · 2 lejárt · 4 hamarosan lejár')
      expect(router.state.location.search).toBe('?status=expired')
    })

    it('a darabszámok a keresésnek megfelelő tételekre vonatkoznak', async () => {
      const { user } = await renderLoadedPage()
      await user.type(screen.getByRole('searchbox'), 'tej')

      expect(cardNames()).toEqual(['Tej (2,8%)', 'Tejföl (20%)', 'Tej (2,8%)'])
      expect(statusButton(/^Mind/)).toHaveTextContent('Mind3')
      expect(statusButton(/^Lejárt/)).toHaveTextContent('Lejárt1')
      expect(statusButton(/^Hamarosan lejár/)).toHaveTextContent('Hamarosan lejár1')
      expect(statusButton(/^Rendben/)).toHaveTextContent('Rendben1')
    })

    it('rendezés név szerint és hozzáadás sorrendjében', async () => {
      const { user, router } = await renderLoadedPage()

      await user.selectOptions(screen.getByRole('combobox', { name: 'Rendezés' }), 'name')
      expect(cardNames().slice(0, 3)).toEqual(['Burgonya', 'Csirkemell', 'Darált sertéshús'])
      expect(router.state.location.search).toBe('?sort=name')

      await user.selectOptions(screen.getByRole('combobox', { name: 'Rendezés' }), 'added')
      expect(cardNames().slice(0, 3)).toEqual(['Tej (2,8%)', 'Csirkemell', 'Tejföl (20%)'])
    })

    it('az URL-ből betöltött szűrőkkel indul (frissítés, vissza gomb)', async () => {
      renderPage('/hutom?q=TEJ&status=soon&sort=name')
      await screen.findByText('10 tétel', undefined, WAIT)

      expect(screen.getByRole('searchbox')).toHaveValue('TEJ')
      expect(statusButton(/^Hamarosan lejár/)).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('combobox', { name: 'Rendezés' })).toHaveValue('name')
      expect(cardNames()).toEqual(['Tejföl (20%)'])
    })

    it('ha nincs találat, külön üzenet jelenik meg, és a Szűrők törlése visszaállítja a listát', async () => {
      const { user, router } = await renderLoadedPage('/hutom?sort=name')

      await user.type(screen.getByRole('searchbox'), 'kaviár')

      expect(screen.getByRole('heading', { name: 'Nincs a szűrésnek megfelelő élelmiszer' })).toBeInTheDocument()
      expect(screen.queryByText('Üres a hűtőd')).not.toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Szűrők törlése' }))

      expect(cardNames()).toHaveLength(10)
      expect(screen.getByRole('searchbox')).toHaveValue('')
      // A rendezés megmarad, csak a szűrők törlődnek.
      await waitFor(() => expect(router.state.location.search).toBe('?sort=name'))
    })
  })
})
