import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import type { FoodItemInput, Unit } from '@/types/food'
import { INGREDIENT_IDS } from './ingredients'
import { mockAuthService } from './mockAuthService'
import { mockFoodService } from './mockFoodService'

/** A mock munkamenet kulcsa (lásd mockAuthService); a teszt ezzel „jelentkezteti be” a felhasználót. */
const SESSION_KEY = 'smartfridge:mock-session-user-id'

const loginAs = (userId: number) => sessionStorage.setItem(SESSION_KEY, String(userId))
const logout = () => sessionStorage.removeItem(SESSION_KEY)

/**
 * Lefuttatja a mock hívást: a szolgáltatás mesterséges hálózati késleltetését
 * a hamis időzítők átugorják, így a teszt nem vár valódi időt.
 */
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

const butter: FoodItemInput = {
  name: 'Vaj',
  quantity: 250,
  unit: 'g',
  expirationDate: '2026-12-20',
  caloriesPer100: 717,
  ingredientId: INGREDIENT_IDS.vaj,
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  loginAs(1)
})

describe('mockFoodService', () => {
  it('bejelentkezés nélkül 401-es hibát ad', async () => {
    logout()
    await expect(call(mockFoodService.getFoodItems())).rejects.toMatchObject({
      code: 'unauthorized',
      status: 401,
      message: 'Bejelentkezés szükséges.',
    })
  })

  it('első betöltéskor mintaadatokkal tölti fel a felhasználó hűtőjét', async () => {
    const items = await call(mockFoodService.getFoodItems())
    expect(items).toHaveLength(10)
    expect(items.every((item) => item.userId === 1)).toBe(true)
  })

  describe('hozzáadás', () => {
    it('elmenti a tételt, azonosítót és tulajdonost kap', async () => {
      const added = await call(mockFoodService.addFoodItem(butter))

      expect(added).toMatchObject({ ...butter, userId: 1 })
      expect(added.id).toEqual(expect.any(Number))
      const items = await call(mockFoodService.getFoodItems())
      expect(items).toContainEqual(added)
    })

    it('az alapanyagot a név alapján is hozzárendeli', async () => {
      const added = await call(
        mockFoodService.addFoodItem({ ...butter, name: '  vaj ', ingredientId: undefined }),
      )
      expect(added.ingredientId).toBe(INGREDIENT_IDS.vaj)
      expect(added.name).toBe('vaj')
    })

    it('ismeretlen névnél alapanyag nélkül menti', async () => {
      const added = await call(
        mockFoodService.addFoodItem({ ...butter, name: 'Maradék lecsó', ingredientId: undefined }),
      )
      expect(added.ingredientId).toBeNull()
    })
  })

  describe('módosítás', () => {
    it('módosítja a tételt', async () => {
      const added = await call(mockFoodService.addFoodItem(butter))
      const updated = await call(
        mockFoodService.updateFoodItem(added.id, { ...butter, quantity: 0.1, unit: 'kg' }),
      )

      expect(updated).toMatchObject({ id: added.id, quantity: 0.1, unit: 'kg', userId: 1 })
      const items = await call(mockFoodService.getFoodItems())
      expect(items.find((item) => item.id === added.id)).toEqual(updated)
    })

    it('nem létező tételnél 404-es hibát ad', async () => {
      await expect(call(mockFoodService.updateFoodItem(9999, butter))).rejects.toMatchObject({
        code: 'not_found',
        status: 404,
        message: 'A keresett élelmiszer nem található.',
      })
    })
  })

  describe('törlés', () => {
    it('törli a tételt', async () => {
      const added = await call(mockFoodService.addFoodItem(butter))
      await call(mockFoodService.deleteFoodItem(added.id))

      const items = await call(mockFoodService.getFoodItems())
      expect(items.some((item) => item.id === added.id)).toBe(false)
    })

    it('már törölt tételnél 404-es hibát ad', async () => {
      const added = await call(mockFoodService.addFoodItem(butter))
      await call(mockFoodService.deleteFoodItem(added.id))
      await expect(call(mockFoodService.deleteFoodItem(added.id))).rejects.toMatchObject({
        code: 'not_found',
      })
    })
  })

  describe('validáció', () => {
    it.each([
      ['negatív mennyiség', { quantity: -1 }, 'A mennyiségnek nagyobbnak kell lennie 0-nál.'],
      ['nulla mennyiség', { quantity: 0 }, 'A mennyiségnek nagyobbnak kell lennie 0-nál.'],
      ['üres név', { name: '   ' }, 'Az élelmiszer neve kötelező.'],
      ['negatív kalória', { caloriesPer100: -5 }, 'A kalóriaérték nem lehet negatív.'],
      ['hibás dátum', { expirationDate: '2026.12.20' }, 'Érvénytelen lejárati dátum.'],
      ['ismeretlen alapanyag', { ingredientId: 999 }, 'A megadott alapanyag nem található.'],
      [
        'ismeretlen mértékegység (a backend üzenete szó szerint, a `liter`-rel együtt)',
        { unit: 'tonna' as Unit },
        'Érvénytelen mértékegység. Engedélyezett: kg, dkg, g, liter, l, dl, cl, ml, db.',
      ],
      [
        'az alapanyaghoz nem illő mértékegység',
        { unit: 'l' as Unit },
        'A(z) „Vaj” tömegben (kg, dkg, g) adható meg.',
      ],
    ])('%s → 400-as hiba', async (_case, override, message) => {
      const error = await call(mockFoodService.addFoodItem({ ...butter, ...override })).catch(
        (e: unknown) => e,
      )

      expect(error).toBeInstanceOf(ApiError)
      expect(error).toMatchObject({ code: 'validation', status: 400, message })
    })

    it('a `liter` és a nagybetűs írásmódot elfogadja, de egységes alakban (`l`) menti, mint a backend', async () => {
      const milk = await call(
        mockFoodService.addFoodItem({ ...butter, name: 'Tej (2,8%)', unit: ' Liter ' as Unit, ingredientId: INGREDIENT_IDS.tej }),
      )
      expect(milk.unit).toBe('l')
    })

    it('név szerint megtalált alapanyagnál is ellenőrzi az egység kategóriáját', async () => {
      const error = await call(mockFoodService.addFoodItem({ ...butter, name: 'tej (2,8%)', unit: 'kg', ingredientId: undefined })).catch((e: unknown) => e)
      expect(error).toMatchObject({ status: 400, message: 'A(z) „Tej (2,8%)” térfogatban (l, dl, cl, ml) adható meg.' })
    })

    it('hibás módosítás nem változtat a tételen', async () => {
      const added = await call(mockFoodService.addFoodItem(butter))
      await expect(
        call(mockFoodService.updateFoodItem(added.id, { ...butter, quantity: -3 })),
      ).rejects.toMatchObject({ code: 'validation' })

      const items = await call(mockFoodService.getFoodItems())
      expect(items.find((item) => item.id === added.id)).toEqual(added)
    })
  })

  describe('felhasználónkénti elkülönítés', () => {
    // A mock csak létező felhasználót fogad el bejelentkezettnek, ezért a második
    // felhasználót valóban regisztráljuk (a mock felhasználói a modul memóriájában élnek).
    let otherUserId: number | undefined

    beforeEach(async () => {
      otherUserId ??= (
        await call(
          mockAuthService.register({ userName: 'masik', email: 'masik@pelda.hu', password: 'Jelszo123' }),
        )
      ).id
      loginAs(1)
    })

    const loginAsOther = () => loginAs(otherUserId!)

    it('minden felhasználó csak a saját tételeit látja', async () => {
      const added = await call(mockFoodService.addFoodItem(butter))

      loginAsOther()
      const otherItems = await call(mockFoodService.getFoodItems())
      expect(otherItems.every((item) => item.userId === otherUserId)).toBe(true)
      expect(otherItems.some((item) => item.id === added.id)).toBe(false)

      loginAs(1)
      const ownItems = await call(mockFoodService.getFoodItems())
      expect(ownItems).toContainEqual(added)
    })

    it('más felhasználó tételét nem lehet módosítani vagy törölni (403, mint a backend)', async () => {
      const added = await call(mockFoodService.addFoodItem(butter))

      loginAsOther()
      const forbidden = { code: 'forbidden', status: 403, message: 'Nincs jogosultságod ehhez a tételhez.' }
      await expect(call(mockFoodService.updateFoodItem(added.id, butter))).rejects.toMatchObject(forbidden)
      // A jogosultság a validáció előtt dől el (hibás adatnál is 403).
      await expect(
        call(mockFoodService.updateFoodItem(added.id, { ...butter, quantity: -1 })),
      ).rejects.toMatchObject(forbidden)
      await expect(call(mockFoodService.deleteFoodItem(added.id))).rejects.toMatchObject(forbidden)

      loginAs(1)
      const ownItems = await call(mockFoodService.getFoodItems())
      expect(ownItems).toContainEqual(added)
    })

    it('az azonosítók felhasználók között sem ütköznek', async () => {
      const first = await call(mockFoodService.addFoodItem(butter))
      loginAsOther()
      const second = await call(mockFoodService.addFoodItem(butter))
      expect(second.id).not.toBe(first.id)
    })
  })
})
