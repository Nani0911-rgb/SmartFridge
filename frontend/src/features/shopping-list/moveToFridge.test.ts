import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import type { FoodItem, FoodItemInput, Ingredient, Unit } from '@/types/food'
import type { ShoppingListItem } from '@/types/shopping'
import { moveToFridge, type MoveToFridgeEntry } from './moveToFridge'

const ingredients: Ingredient[] = [
  { id: 1, name: 'Tej (2,8%)', defaultUnit: 'ml', caloriesPer100: 60, gramsPerPiece: null },
  { id: 4, name: 'Vaj', defaultUnit: 'g', caloriesPer100: 717, gramsPerPiece: null },
]

const listItem = (id: number, ingredientId: number, ingredientName: string, quantity: number, unit: string): ShoppingListItem => ({
  id,
  ingredientId,
  ingredientName,
  quantity,
  unit: unit as Unit,
  isChecked: true,
})

const milk = listItem(10, 1, 'Tej (2,8%)', 1, 'l')
const butter = listItem(11, 4, 'Vaj', 25, 'dkg')
const coconutMilk = listItem(12, 99, 'Kókusztej', 4, 'dl') // a listán létrehozott, ismeretlen alapanyag

const entry = (item: ShoppingListItem, expirationDate = '2026-12-10'): MoveToFridgeEntry => ({ item, expirationDate })

/** Hamis szolgáltatások: a hívások sorrendje a `calls`-ban követhető. */
function createServices() {
  const calls: string[] = []
  let nextFoodId = 100
  const foodService = {
    getIngredients: vi.fn(async () => ingredients),
    addFoodItem: vi.fn(async (input: FoodItemInput): Promise<FoodItem> => {
      calls.push(`add:${input.name}`)
      return { id: nextFoodId++, userId: 1, ingredientId: input.ingredientId ?? null, ...input }
    }),
  }
  const shoppingListService = {
    deleteItem: vi.fn(async (id: number) => {
      calls.push(`delete:${id}`)
    }),
  }
  return { foodService, shoppingListService, calls }
}

describe('moveToFridge', () => {
  it('minden tételt sorban a hűtőbe ment, és csak utána törli a listáról', async () => {
    const services = createServices()
    const onProgress = vi.fn()

    const results = await moveToFridge([entry(milk), entry(butter, '2026-12-23')], { ...services, onProgress })

    expect(results.map((r) => [r.item.id, r.status])).toEqual([
      [10, 'moved'],
      [11, 'moved'],
    ])
    expect(services.calls).toEqual(['add:Tej (2,8%)', 'delete:10', 'add:Vaj', 'delete:11'])
    expect(services.foodService.addFoodItem).toHaveBeenNthCalledWith(2, {
      name: 'Vaj',
      quantity: 25,
      unit: 'dkg',
      expirationDate: '2026-12-23',
      caloriesPer100: 717,
      ingredientId: 4,
    })
    expect(onProgress.mock.calls).toEqual([
      [1, 2],
      [2, 2],
    ])
  })

  it('a kalóriát az alapanyagból veszi; ismeretlen alapanyagnál 0', async () => {
    const services = createServices()
    await moveToFridge([entry(milk), entry(coconutMilk)], services)

    expect(services.foodService.getIngredients).toHaveBeenCalledTimes(1)
    expect(services.foodService.addFoodItem.mock.calls.map(([input]) => input.caloriesPer100)).toEqual([60, 0])
  })

  it('a backend `liter` írásmódját `l`-ként küldi a hűtőbe', async () => {
    const services = createServices()
    await moveToFridge([entry(listItem(13, 1, 'Tej (2,8%)', 2, 'liter'))], services)
    expect(services.foodService.addFoodItem.mock.calls[0][0].unit).toBe('l')
  })

  it('ha egy tétel a hűtőbe mentésnél elbukik, a listán marad, és a többivel folytatja', async () => {
    const services = createServices()
    services.foodService.addFoodItem.mockRejectedValueOnce(new ApiError('Érvénytelen lejárati dátum.', 'validation', 400))

    const results = await moveToFridge([entry(milk), entry(butter)], services)

    expect(results).toEqual([
      { item: milk, status: 'failed', error: 'Érvénytelen lejárati dátum.' },
      expect.objectContaining({ item: butter, status: 'moved' }),
    ])
    expect(services.shoppingListService.deleteItem).toHaveBeenCalledTimes(1)
    expect(services.shoppingListService.deleteItem).toHaveBeenCalledWith(11)
  })

  it('ha a hűtőbe került, de a törlés elbukik, külön jelzi (mindkét helyen szerepel)', async () => {
    const services = createServices()
    services.shoppingListService.deleteItem.mockRejectedValueOnce(new ApiError('Szerverhiba történt.', 'server_error', 500))

    const results = await moveToFridge([entry(milk), entry(butter)], services)

    expect(results[0]).toEqual({
      item: milk,
      status: 'left-on-list',
      foodItem: expect.objectContaining({ name: 'Tej (2,8%)', quantity: 1, unit: 'l' }),
      error: 'Szerverhiba történt.',
    })
    expect(results[1].status).toBe('moved')
  })

  it('ha az alapanyagok nem tölthetők be, hibát dob, és semmihez nem nyúl', async () => {
    const services = createServices()
    services.foodService.getIngredients.mockRejectedValueOnce(new ApiError('Nem sikerült kapcsolódni.', 'network'))

    await expect(moveToFridge([entry(milk)], services)).rejects.toThrow('Nem sikerült kapcsolódni.')
    expect(services.foodService.addFoodItem).not.toHaveBeenCalled()
    expect(services.shoppingListService.deleteItem).not.toHaveBeenCalled()
  })
})
