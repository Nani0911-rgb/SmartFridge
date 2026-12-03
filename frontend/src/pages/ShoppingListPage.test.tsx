/**
 * A Bevásárlólista oldal a valódi mock szolgáltatással (a demófelhasználó mintatételeivel).
 * A mock mesterséges késleltetése miatt a `findBy…` lekérdezések hosszabb időt kapnak.
 */
import { fireEvent, render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { foodService } from '@/api/foodService'
import { shoppingListService } from '@/api/shoppingListService'
import { ShoppingListPage } from './ShoppingListPage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }

const TO_BUY = 'Megvásárolandó'
const BOUGHT = 'Megvásárolva'

function renderPage() {
  const user = userEvent.setup()
  const router = createMemoryRouter(
    [
      { path: '/bevasarlolista', element: <ShoppingListPage /> },
      { path: '/hutom', element: <h1>Hűtőm oldal</h1> },
    ],
    { initialEntries: ['/bevasarlolista'] },
  )
  render(<RouterProvider router={router} />)
  return { user, router }
}

async function renderLoadedPage() {
  const result = renderPage()
  await screen.findByRole('region', { name: TO_BUY }, WAIT)
  return result
}

const group = (name: string) => screen.getByRole('region', { name })
/** A csoport tételeinek nevei sorrendben. */
const namesIn = (name: string) =>
  within(group(name))
    .queryAllByRole('checkbox')
    .map((checkbox) => checkbox.closest('label')?.querySelector('.font-semibold')?.textContent)
/** A csoport címében lévő darabszám. */
const countOf = (name: string) => within(group(name)).getByRole('heading').textContent?.replace(name, '')

const nameInput = () => screen.getByRole('combobox', { name: 'Termék neve' })

beforeEach(() => {
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók
})

describe('ShoppingListPage', () => {
  it('betöltés után két csoportban, darabszámmal mutatja a listát', async () => {
    renderPage()
    expect(screen.getByRole('status', { name: 'Betöltés…' })).toBeInTheDocument()
    await screen.findByRole('region', { name: TO_BUY }, WAIT)

    expect(namesIn(TO_BUY)).toEqual(['Búzaliszt (BL55)', 'Paradicsom', 'Banán', 'Rizs'])
    expect(namesIn(BOUGHT)).toEqual(['Napraforgóolaj', 'Natúr joghurt'])
    expect(countOf(TO_BUY)).toBe('4')
    expect(countOf(BOUGHT)).toBe('2')
    expect(within(group(BOUGHT)).getAllByRole('checkbox').every((c) => (c as HTMLInputElement).checked)).toBe(true)
  })

  describe('felvétel', () => {
    it('ismert alapanyagot vesz fel; a mértékegység az alapanyaghoz igazodik', async () => {
      const { user } = await renderLoadedPage()

      await user.type(nameInput(), 'tej (2,8%)')
      const unit = screen.getByRole('combobox', { name: 'Mértékegység' })
      expect(unit).toHaveValue('ml')
      expect(within(unit).getAllByRole('option').map((o) => o.textContent)).toEqual(['l', 'dl', 'cl', 'ml'])

      await user.type(screen.getByRole('textbox', { name: 'Mennyiség' }), '1,5')
      await user.selectOptions(unit, 'l')
      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

      expect(await screen.findByText('Tej (2,8%) felkerült a listára.', undefined, WAIT)).toBeInTheDocument()
      expect(namesIn(TO_BUY)).toContain('Tej (2,8%)')
      expect(within(group(TO_BUY)).getByRole('checkbox', { name: /Tej \(2,8%\)\s*1,5 l/ })).toBeInTheDocument()
      expect(countOf(TO_BUY)).toBe('5')
      // A sor kiürül, a fókusz a név mezőben marad a következő tételhez.
      expect(nameInput()).toHaveValue('')
      expect(nameInput()).toHaveFocus()
    })

    it('szabad szöveggel is felvehető (ismeretlen név)', async () => {
      const { user } = await renderLoadedPage()

      await user.type(nameInput(), 'Kókusztej')
      await user.type(screen.getByRole('textbox', { name: 'Mennyiség' }), '4')
      await user.selectOptions(screen.getByRole('combobox', { name: 'Mértékegység' }), 'dl')
      // Enterrel a szövegmezőből is beküldhető.
      await user.type(screen.getByRole('textbox', { name: 'Mennyiség' }), '{Enter}')

      expect(await screen.findByText('Kókusztej felkerült a listára.', undefined, WAIT)).toBeInTheDocument()
      expect(namesIn(TO_BUY)).toContain('Kókusztej')
    })

    it('hiányzó adatoknál magyar hibaüzenetet mutat, és nem küld semmit', async () => {
      const addItem = vi.spyOn(shoppingListService, 'addItem')
      const { user } = await renderLoadedPage()

      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))
      expect(screen.getByText('Add meg a termék nevét.')).toBeInTheDocument()
      expect(screen.getByText('Add meg a mennyiséget.')).toBeInTheDocument()
      expect(nameInput()).toHaveFocus()
      expect(addItem).not.toHaveBeenCalled()
    })
  })

  describe('kipipálás', () => {
    it('azonnal átkerül a Megvásárolva csoportba (optimista), és meg is marad', async () => {
      const { user } = await renderLoadedPage()

      await user.click(within(group(TO_BUY)).getByRole('checkbox', { name: /Paradicsom/ }))

      // Még a válasz előtt átkerült.
      expect(namesIn(TO_BUY)).toEqual(['Búzaliszt (BL55)', 'Banán', 'Rizs'])
      // A csoporton belül felvétel sorrendjében (a paradicsom korábban került a listára).
      expect(namesIn(BOUGHT)).toEqual(['Paradicsom', 'Napraforgóolaj', 'Natúr joghurt'])
      expect(countOf(BOUGHT)).toBe('3')
      // A fókusz a (másik csoportba került) jelölőnégyzeten marad.
      expect(within(group(BOUGHT)).getByRole('checkbox', { name: /Paradicsom/ })).toHaveFocus()

      // A mentés után is megmarad.
      await waitFor(async () => {
        const saved = await shoppingListService.getItems()
        expect(saved.find((item) => item.ingredientName === 'Paradicsom')?.isChecked).toBe(true)
      }, WAIT)
    })

    it('a kipipálás visszavonható', async () => {
      const { user } = await renderLoadedPage()

      await user.click(within(group(BOUGHT)).getByRole('checkbox', { name: /Napraforgóolaj/ }))
      expect(namesIn(TO_BUY)).toContain('Napraforgóolaj')
      expect(countOf(BOUGHT)).toBe('1')
    })

    it('sikertelen mentésnél visszaáll, és hibaüzenet jelenik meg', async () => {
      vi.spyOn(shoppingListService, 'toggleItem').mockImplementationOnce(
        () =>
          new Promise((_, reject) =>
            setTimeout(() => reject(new ApiError('Nem sikerült kapcsolódni a szerverhez.', 'network')), 50),
          ),
      )
      const { user } = await renderLoadedPage()

      await user.click(within(group(TO_BUY)).getByRole('checkbox', { name: /Banán/ }))
      expect(namesIn(BOUGHT)).toContain('Banán')

      const alert = await screen.findByRole('alert', undefined, WAIT)
      expect(alert).toHaveTextContent('Nem sikerült kipipálni: Banán.')
      expect(alert).toHaveTextContent('Nem sikerült kapcsolódni a szerverhez.')
      expect(namesIn(TO_BUY)).toEqual(['Búzaliszt (BL55)', 'Paradicsom', 'Banán', 'Rizs'])
      expect(within(group(TO_BUY)).getByRole('checkbox', { name: /Banán/ })).not.toBeChecked()
    })
  })

  describe('módosítás és törlés', () => {
    it('a mennyiség és az egység módosítható', async () => {
      const { user } = await renderLoadedPage()

      await user.click(screen.getByRole('button', { name: 'Paradicsom módosítása' }))
      const dialog = screen.getByRole('dialog', { name: 'Tétel módosítása' })
      const quantity = within(dialog).getByLabelText('Mennyiség')
      expect(quantity).toHaveValue('50')
      expect(quantity).toHaveFocus()
      await user.clear(quantity)
      await user.type(quantity, '1')
      await user.selectOptions(within(dialog).getByLabelText('Mértékegység'), 'kg')
      await user.click(within(dialog).getByRole('button', { name: 'Módosítások mentése' }))

      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
      expect(screen.getByText('Paradicsom módosítva.')).toBeInTheDocument()
      expect(within(group(TO_BUY)).getByRole('checkbox', { name: /Paradicsom\s*1 kg/ })).toBeInTheDocument()
      // A fókusz visszakerül a megnyitó gombra.
      await waitFor(() => expect(screen.getByRole('button', { name: 'Paradicsom módosítása' })).toHaveFocus())
    })

    it('törlés megerősítés után; a fókusz a következő tételre kerül', async () => {
      const { user } = await renderLoadedPage()

      await user.click(screen.getByRole('button', { name: 'Paradicsom törlése' }))
      const dialog = screen.getByRole('dialog', { name: 'Tétel törlése' })
      expect(dialog).toHaveTextContent('Biztosan törlöd a listáról: Paradicsom (50 dkg)?')
      await user.click(within(dialog).getByRole('button', { name: 'Törlés' }))

      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
      expect(screen.getByText('Paradicsom törölve.')).toBeInTheDocument()
      expect(namesIn(TO_BUY)).toEqual(['Búzaliszt (BL55)', 'Banán', 'Rizs'])
      await waitFor(() => expect(within(group(TO_BUY)).getByRole('checkbox', { name: /Banán/ })).toHaveFocus())
    })

    it('a törlés megszakítható', async () => {
      const { user } = await renderLoadedPage()

      await user.click(screen.getByRole('button', { name: 'Rizs törlése' }))
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mégse' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(namesIn(TO_BUY)).toContain('Rizs')
    })

    it('a megvásároltak egyszerre törölhetők, megerősítés után', async () => {
      const { user } = await renderLoadedPage()

      await user.click(within(group(BOUGHT)).getByRole('button', { name: 'Megvásároltak törlése' }))
      const dialog = screen.getByRole('dialog', { name: 'Megvásárolt tételek törlése' })
      expect(dialog).toHaveTextContent('Biztosan törlöd a listáról a 2 megvásárolt tételt?')
      await user.click(within(dialog).getByRole('button', { name: 'Törlés' }))

      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
      expect(screen.getByText('2 megvásárolt tétel törölve.')).toBeInTheDocument()
      expect(namesIn(BOUGHT)).toEqual([])
      expect(within(group(BOUGHT)).getByText('Még nincs kipipált tétel.')).toBeInTheDocument()
      expect(namesIn(TO_BUY)).toHaveLength(4)
      await waitFor(() => expect(nameInput()).toHaveFocus())
    })
  })

  it('üres listánál üres állapotot mutat, a beviteli sor használható', async () => {
    localStorage.setItem('smartfridge:shoppingList:1', '[]')
    renderPage()
    expect(await screen.findByRole('heading', { name: 'Üres a bevásárlólista' }, WAIT)).toBeInTheDocument()
    expect(nameInput()).toBeInTheDocument()
  })

  it('betöltési hibánál üzenetet mutat, és újrapróbálható', async () => {
    vi.spyOn(shoppingListService, 'getItems').mockRejectedValueOnce(new ApiError('Szerverhiba történt.', 'server_error', 500))
    const { user } = renderPage()

    const alert = await screen.findByRole('alert', undefined, WAIT)
    expect(alert).toHaveTextContent('Nem sikerült betölteni a bevásárlólistát')
    await user.click(within(alert).getByRole('button', { name: 'Újrapróbálás' }))
    expect(await screen.findByRole('region', { name: TO_BUY }, WAIT)).toBeInTheDocument()
  })

  describe('áthelyezés a hűtőbe', () => {
    // A mintalista kipipált tételei: Napraforgóolaj (1 l) és Natúr joghurt (30 dkg).
    const OIL_DATE = '2027-05-31' // +180 nap (tartós áru)
    const YOGURT_DATE = '2026-12-07' // +5 nap (tejtermék)

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 2, 12))
    })

    async function openMoveDialog() {
      const result = await renderLoadedPage()
      await result.user.click(within(group(BOUGHT)).getByRole('button', { name: 'Áthelyezés a hűtőbe' }))
      return { ...result, dialog: screen.getByRole('dialog', { name: 'Áthelyezés a hűtőbe' }) }
    }

    const dateInput = (name: string) => screen.getByLabelText(`${name} lejárati dátuma`)

    it('a kipipált tételeket kijelölve, javasolt lejárati dátummal mutatja', async () => {
      const { dialog } = await openMoveDialog()

      const checkboxes = within(dialog).getAllByRole('checkbox')
      expect(checkboxes).toHaveLength(2)
      expect(checkboxes.every((checkbox) => (checkbox as HTMLInputElement).checked)).toBe(true)
      expect(checkboxes[0]).toHaveFocus()
      expect(dateInput('Napraforgóolaj')).toHaveValue(OIL_DATE)
      expect(dateInput('Natúr joghurt')).toHaveValue(YOGURT_DATE)
      expect(within(dialog).getByRole('button', { name: 'Áthelyezés (2)' })).toBeEnabled()
    })

    it('mind átkerül: a tételek eltűnnek a listáról, a hűtőben megjelennek, visszajelzés linkkel', async () => {
      const { user, dialog, router } = await openMoveDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Áthelyezés (2)' }))
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)

      expect(screen.getByText(/2 termék a hűtőbe került\./)).toBeInTheDocument()
      expect(namesIn(BOUGHT)).toEqual([])
      expect(namesIn(TO_BUY)).toHaveLength(4)
      await waitFor(() => expect(nameInput()).toHaveFocus())

      const fridge = await foodService.getFoodItems()
      expect(fridge.find((item) => item.name === 'Napraforgóolaj')).toMatchObject({
        quantity: 1,
        unit: 'l',
        expirationDate: OIL_DATE,
        caloriesPer100: 828,
      })
      expect(fridge.find((item) => item.name === 'Natúr joghurt')).toMatchObject({ quantity: 30, unit: 'dkg' })
      expect(await shoppingListService.getItems()).toHaveLength(4)

      await user.click(screen.getByRole('link', { name: 'Hűtőm megnyitása' }))
      expect(router.state.location.pathname).toBe('/hutom')
    })

    it('csak a kijelölteket helyezi át', async () => {
      const { user, dialog } = await openMoveDialog()

      await user.click(within(dialog).getByRole('checkbox', { name: /Natúr joghurt/ }))
      expect(screen.queryByLabelText('Natúr joghurt lejárati dátuma')).not.toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Áthelyezés (1)' }))
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)

      expect(screen.getByText(/1 termék a hűtőbe került\./)).toBeInTheDocument()
      expect(namesIn(BOUGHT)).toEqual(['Natúr joghurt'])
    })

    it('kijelölés nélkül nem indítható', async () => {
      const { user, dialog } = await openMoveDialog()
      for (const checkbox of within(dialog).getAllByRole('checkbox')) await user.click(checkbox)

      expect(within(dialog).getByRole('button', { name: 'Áthelyezés (0)' })).toBeDisabled()
      expect(within(dialog).getByText('Jelölj ki legalább egy terméket.')).toBeInTheDocument()
    })

    it('„Mindegyiknek ugyanaz a dátum”: minden kijelölt tételre beállítja', async () => {
      const { user, dialog } = await openMoveDialog()

      fireEvent.change(within(dialog).getByLabelText('Mindegyiknek ugyanaz a dátum'), { target: { value: '2026-12-20' } })
      await user.click(within(dialog).getByRole('button', { name: 'Beállítás' }))

      expect(dateInput('Napraforgóolaj')).toHaveValue('2026-12-20')
      expect(dateInput('Natúr joghurt')).toHaveValue('2026-12-20')
    })

    it('hiányzó dátumnál hibát jelez és nem ment; múltbeli dátumnál csak figyelmeztet', async () => {
      const addFoodItem = vi.spyOn(foodService, 'addFoodItem')
      const { user, dialog } = await openMoveDialog()

      fireEvent.change(dateInput('Napraforgóolaj'), { target: { value: '' } })
      fireEvent.change(dateInput('Natúr joghurt'), { target: { value: '2026-11-30' } })
      expect(within(dialog).getByText('Már elmúlt: lejártként kerül a hűtőbe.')).toBeInTheDocument()

      await user.click(within(dialog).getByRole('button', { name: 'Áthelyezés (2)' }))
      expect(within(dialog).getByText('Add meg a lejárati dátumot.')).toBeInTheDocument()
      expect(dateInput('Napraforgóolaj')).toHaveFocus()
      expect(addFoodItem).not.toHaveBeenCalled()

      fireEvent.change(dateInput('Napraforgóolaj'), { target: { value: '2027-01-15' } })
      await user.click(within(dialog).getByRole('button', { name: 'Áthelyezés (2)' }))
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
      const fridge = await foodService.getFoodItems()
      expect(fridge.find((item) => item.name === 'Natúr joghurt')?.expirationDate).toBe('2026-11-30')
    })

    it('mentés közben folyamatot mutat, és az ablak nem zárható be', async () => {
      const { user, dialog } = await openMoveDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Áthelyezés (2)' }))

      expect(within(dialog).getByRole('button', { name: /\d\/2 áthelyezve/ })).toBeDisabled()
      expect(within(dialog).getByRole('button', { name: 'Bezárás' })).toBeDisabled()
      await user.keyboard('{Escape}')
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
    })

    it('részleges hibánál nyitva marad: a sikeres eltűnik, a hibás mellett ott a hiba, és újrapróbálható', async () => {
      vi.spyOn(foodService, 'addFoodItem').mockRejectedValueOnce(
        new ApiError('Nem sikerült kapcsolódni a szerverhez.', 'network'),
      )
      const { user, dialog } = await openMoveDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Áthelyezés (2)' }))

      expect(await within(dialog).findByText(/1 termék a hűtőbe került, 1 tételnél hiba történt/, undefined, WAIT)).toBeInTheDocument()
      expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1)
      expect(within(dialog).getByRole('checkbox', { name: /Napraforgóolaj/ })).toBeChecked()
      expect(within(dialog).getByText('Nem sikerült kapcsolódni a szerverhez.')).toBeInTheDocument()
      // A háttérben a lista már frissült.
      expect(namesIn(BOUGHT)).toEqual(['Napraforgóolaj'])
      expect(screen.getByText(/^1 termék a hűtőbe került\./)).toBeInTheDocument()

      await user.click(within(dialog).getByRole('button', { name: 'Újrapróbálás (1)' }))
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
      expect(namesIn(BOUGHT)).toEqual([])
    })

    it('ha a hűtőbe került, de a listáról nem törlődött, jelzi, és nem engedi újra áthelyezni', async () => {
      vi.spyOn(shoppingListService, 'deleteItem').mockRejectedValueOnce(new ApiError('Szerverhiba történt.', 'server_error', 500))
      const { user, dialog } = await openMoveDialog()

      await user.click(within(dialog).getByRole('button', { name: 'Áthelyezés (2)' }))

      expect(
        await within(dialog).findByText(
          'A hűtőbe került, de a bevásárlólistáról nem sikerült törölni: Szerverhiba történt.',
          undefined,
          WAIT,
        ),
      ).toBeInTheDocument()
      const oil = within(dialog).getByRole('checkbox', { name: /Napraforgóolaj/ })
      expect(oil).not.toBeChecked()
      expect(oil).toBeDisabled()
      expect(namesIn(BOUGHT)).toEqual(['Napraforgóolaj'])
    })
  })
})
