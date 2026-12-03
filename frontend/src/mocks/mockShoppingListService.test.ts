import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Unit } from '@/types/food'
import type { ShoppingListItemInput } from '@/types/shopping'
import { INGREDIENT_IDS } from './ingredients'
import { mockAuthService } from './mockAuthService'
import { mockFoodService } from './mockFoodService'
import { INVALID_UNIT_MESSAGE } from './backendMessages'
import { mockShoppingListService as service } from './mockShoppingListService'

/** A mock munkamenet kulcsa (lásd mockAuthService); a teszt ezzel „jelentkezteti be” a felhasználót. */
const SESSION_KEY = 'smartfridge:mock-session-user-id'
const loginAs = (userId: number) => sessionStorage.setItem(SESSION_KEY, String(userId))

/** Lefuttatja a mock hívást; a mesterséges késleltetést a hamis időzítők átugorják. */
async function call<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
  await vi.runAllTimersAsync()
  const result = await settled
  if (!result.ok) throw result.error
  return result.value
}

const flour: ShoppingListItemInput = { ingredientId: INGREDIENT_IDS.liszt, quantity: 2, unit: 'kg' }

/** Üres listával indít (a mintatételek nélkül), hogy a teszt csak a saját tételeit lássa. */
const startWithEmptyList = (userId = 1) => localStorage.setItem(`smartfridge:shoppingList:${userId}`, '[]')

beforeEach(() => {
  vi.useFakeTimers()
  loginAs(1)
})

describe('mockShoppingListService', () => {
  it('bejelentkezés nélkül minden művelet 401-es hibát ad', async () => {
    sessionStorage.removeItem(SESSION_KEY)
    const unauthorized = { code: 'unauthorized', status: 401, message: 'Bejelentkezés szükséges.' }
    await expect(call(service.getItems())).rejects.toMatchObject(unauthorized)
    await expect(call(service.addItem(flour))).rejects.toMatchObject(unauthorized)
    await expect(call(service.toggleItem(1))).rejects.toMatchObject(unauthorized)
    await expect(call(service.deleteItem(1))).rejects.toMatchObject(unauthorized)
  })

  it('első betöltéskor mintatételekkel indul; előbb a ki nem pipáltak, azonosító szerint', async () => {
    const items = await call(service.getItems())
    expect(items.length).toBeGreaterThan(0)
    const firstChecked = items.findIndex((item) => item.isChecked)
    expect(items.slice(firstChecked).every((item) => item.isChecked)).toBe(true)
    expect(items.slice(0, firstChecked).map((i) => i.id)).toEqual(
      [...items.slice(0, firstChecked).map((i) => i.id)].sort((a, b) => a - b),
    )
    expect(items.find((i) => i.ingredientId === INGREDIENT_IDS.liszt)?.ingredientName).toBe('Búzaliszt (BL55)')
  })

  describe('felvétel', () => {
    beforeEach(() => startWithEmptyList())

    it('alapanyag-azonosítóval: a név az alapanyagból jön, a tétel nincs kipipálva', async () => {
      const added = await call(service.addItem(flour))
      expect(added).toEqual({
        id: expect.any(Number),
        ingredientId: INGREDIENT_IDS.liszt,
        ingredientName: 'Búzaliszt (BL55)',
        quantity: 2,
        unit: 'kg',
        isChecked: false,
      })
      expect(await call(service.getItems())).toEqual([added])
    })

    it('a mértékegységet kisbetűsítve, szóközök nélkül tárolja, mint a backend', async () => {
      const added = await call(service.addItem({ ...flour, unit: ' KG ' as Unit }))
      expect(added.unit).toBe('kg')
    })

    it('név alapján: kis- és nagybetűtől, szélső szóközöktől függetlenül a meglévő alapanyagot használja', async () => {
      const added = await call(service.addItem({ ingredientName: '  búzaliszt (bl55) ', quantity: 1, unit: 'kg' }))
      expect(added).toMatchObject({ ingredientId: INGREDIENT_IDS.liszt, ingredientName: 'Búzaliszt (BL55)' })
    })

    it('ismeretlen névnél új alapanyagot hoz létre (a kategória alapegységével, 0 kcal), ami utána mindenhol ismert', async () => {
      const added = await call(service.addItem({ ingredientName: '  Kókusztej ', quantity: 4, unit: 'dl' }))
      expect(added).toMatchObject({ ingredientName: 'Kókusztej', quantity: 4, unit: 'dl' })

      const ingredients = await call(mockFoodService.getIngredients())
      expect(ingredients.find((i) => i.id === added.ingredientId)).toEqual({
        id: added.ingredientId,
        name: 'Kókusztej',
        defaultUnit: 'ml', // dl-ben kérték: térfogat → ml
        caloriesPer100: 0,
        gramsPerPiece: null,
      })

      // Másodszor (más írásmóddal) már a létrehozottat használja.
      const again = await call(service.addItem({ ingredientName: 'kókuszTEJ', quantity: 1, unit: 'l' }))
      expect(again.ingredientId).toBe(added.ingredientId)
      const after = await call(mockFoodService.getIngredients())
      expect(after.filter((i) => i.name.toLowerCase() === 'kókusztej')).toHaveLength(1)
    })

    it('ugyanabból az alapanyagból újabb tételt vesz fel (nem vonja össze)', async () => {
      await call(service.addItem(flour))
      await call(service.addItem(flour))
      expect(await call(service.getItems())).toHaveLength(2)
    })

    it.each([
      ['nulla mennyiség', { ...flour, quantity: 0 }, 'A mennyiségnek nagyobbnak kell lennie 0-nál.'],
      ['negatív mennyiség', { ...flour, quantity: -1 }, 'A mennyiségnek nagyobbnak kell lennie 0-nál.'],
      ['ismeretlen egység', { ...flour, unit: 'csomag' as Unit }, INVALID_UNIT_MESSAGE],
      ['nem létező alapanyag', { ...flour, ingredientId: 9999 }, 'A megadott alapanyag nem található.'],
      ['se azonosító, se név', { ingredientName: '   ', quantity: 1, unit: 'kg' as Unit }, 'Az alapanyag azonosítója vagy neve kötelező.'],
      // A backend előbb a mennyiséget nézi, csak utána az alapanyagot.
      ['hibás mennyiség és alapanyag', { ingredientId: 9999, quantity: 0, unit: 'kg' as Unit }, 'A mennyiségnek nagyobbnak kell lennie 0-nál.'],
    ])('400-as hiba: %s', async (_, input, message) => {
      await expect(call(service.addItem(input as ShoppingListItemInput))).rejects.toMatchObject({
        code: 'validation',
        status: 400,
        message,
      })
      expect(await call(service.getItems())).toEqual([])
    })

    it('a backend üzenete a `liter` írásmódot is felsorolja, elfogadja, de `l`-ként tárolja', async () => {
      expect(INVALID_UNIT_MESSAGE).toBe('Érvénytelen mértékegység. Engedélyezett: kg, dkg, g, liter, l, dl, cl, ml, db.')
      const added = await call(service.addItem({ ingredientId: INGREDIENT_IDS.tej, quantity: 1, unit: ' Liter ' as Unit }))
      expect(added.unit).toBe('l')
    })

    it.each([
      ['darab → db', { ingredientName: 'Pogácsa', quantity: 6, unit: 'db' as Unit }, 'db'],
      ['tömeg → g', { ingredientName: 'Zabpehely', quantity: 1, unit: 'kg' as Unit }, 'g'],
    ])('új alapanyagnál a kért egység kategóriájának alapegysége lesz az alapértelmezés (%s)', async (_, input, defaultUnit) => {
      const added = await call(service.addItem(input))
      const ingredients = await call(mockFoodService.getIngredients())
      expect(ingredients.find((i) => i.id === added.ingredientId)?.defaultUnit).toBe(defaultUnit)
    })

    it.each([
      ['azonosítóval', { ingredientId: INGREDIENT_IDS.tej, quantity: 1, unit: 'kg' as Unit }],
      ['névvel', { ingredientName: 'tej (2,8%)', quantity: 1, unit: 'g' as Unit }],
    ])('a meglévő alapanyaghoz nem illő egységnél 400 (%s)', async (_, input) => {
      await expect(call(service.addItem(input))).rejects.toMatchObject({
        code: 'validation',
        status: 400,
        message: 'A(z) „Tej (2,8%)” térfogatban (l, dl, cl, ml) adható meg.',
      })
      expect(await call(service.getItems())).toEqual([])
    })
  })

  describe('módosítás, kipipálás, törlés', () => {
    beforeEach(() => startWithEmptyList())

    it('módosítja a mennyiséget, az egységet és a kipipáltságot', async () => {
      const added = await call(service.addItem(flour))
      const updated = await call(service.updateItem(added.id, { quantity: 50, unit: 'DKG' as Unit, isChecked: true }))
      expect(updated).toEqual({ ...added, quantity: 50, unit: 'dkg', isChecked: true })
      expect(await call(service.getItems())).toEqual([updated])
    })

    it('módosításnál is validál', async () => {
      const added = await call(service.addItem(flour))
      await expect(call(service.updateItem(added.id, { quantity: 0, unit: 'kg', isChecked: false }))).rejects.toMatchObject({
        status: 400,
        message: 'A mennyiségnek nagyobbnak kell lennie 0-nál.',
      })
    })

    it('módosításnál is ellenőrzi, hogy az egység illik-e az alapanyaghoz', async () => {
      const added = await call(service.addItem(flour))
      await expect(call(service.updateItem(added.id, { quantity: 1, unit: 'l', isChecked: false }))).rejects.toMatchObject({
        code: 'validation',
        message: 'A(z) „Búzaliszt (BL55)” tömegben (kg, dkg, g) adható meg.',
      })
      expect(await call(service.getItems())).toEqual([added])
    })

    it('a kipipálás oda-vissza vált, és a kipipált tétel a lista végére kerül', async () => {
      const first = await call(service.addItem(flour))
      const second = await call(service.addItem({ ...flour, quantity: 1 }))

      expect(await call(service.toggleItem(first.id))).toMatchObject({ id: first.id, isChecked: true })
      expect((await call(service.getItems())).map((i) => i.id)).toEqual([second.id, first.id])

      expect(await call(service.toggleItem(first.id))).toMatchObject({ isChecked: false })
      expect((await call(service.getItems())).map((i) => i.id)).toEqual([first.id, second.id])
    })

    it('törlés után a tétel eltűnik; újabb törlésnél 404', async () => {
      const added = await call(service.addItem(flour))
      await call(service.deleteItem(added.id))
      expect(await call(service.getItems())).toEqual([])

      await expect(call(service.deleteItem(added.id))).rejects.toMatchObject({
        code: 'not_found',
        status: 404,
        message: 'A keresett bevásárlólista-tétel nem található.',
      })
    })

    it('nem létező tételnél 404', async () => {
      const notFound = { code: 'not_found', status: 404 }
      await expect(call(service.toggleItem(9999))).rejects.toMatchObject(notFound)
      await expect(call(service.updateItem(9999, { quantity: 1, unit: 'kg', isChecked: false }))).rejects.toMatchObject(notFound)
    })
  })

  describe('felhasználónkénti elkülönítés', () => {
    // A mock csak létező felhasználót fogad el bejelentkezettnek, ezért a második felhasználót regisztráljuk.
    let otherUserId: number | undefined

    beforeEach(async () => {
      otherUserId ??= (
        await call(mockAuthService.register({ userName: 'vasarlo', email: 'vasarlo@pelda.hu', password: 'Jelszo123' }))
      ).id
      startWithEmptyList(1)
      startWithEmptyList(otherUserId)
      loginAs(1)
    })

    it('mindenki csak a saját listáját látja', async () => {
      const mine = await call(service.addItem(flour))
      loginAs(otherUserId!)
      expect(await call(service.getItems())).toEqual([])

      const theirs = await call(service.addItem({ ingredientName: 'Tej (2,8%)', quantity: 1, unit: 'l' }))
      loginAs(1)
      expect(await call(service.getItems())).toEqual([mine])
      expect(theirs.id).not.toBe(mine.id)
    })

    it('más felhasználó tételére 403-at ad (mint a backend), és nem módosítja', async () => {
      const mine = await call(service.addItem(flour))
      loginAs(otherUserId!)

      const forbidden = { code: 'forbidden', status: 403, message: 'Nincs jogosultságod ehhez a tételhez.' }
      await expect(call(service.toggleItem(mine.id))).rejects.toMatchObject(forbidden)
      await expect(call(service.deleteItem(mine.id))).rejects.toMatchObject(forbidden)
      // A jogosultság a validáció előtt dől el.
      await expect(call(service.updateItem(mine.id, { quantity: 0, unit: 'kg', isChecked: true }))).rejects.toMatchObject(forbidden)

      loginAs(1)
      expect(await call(service.getItems())).toEqual([mine])
    })
  })
})
