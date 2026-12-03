import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem, FoodItemInput } from '@/types/food'
import { API_URL } from './config'
import { httpFoodService } from './httpFoodService'

const input: FoodItemInput = {
  name: 'Kefir',
  quantity: 1,
  unit: 'l',
  expirationDate: '2026-12-20',
  caloriesPer100: 42,
}

const created: FoodItem = { id: 7, userId: 1, ingredientId: null, ...input }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('httpFoodService.addFoodItem', () => {
  it('a backend 201 Created válaszát (#44) sikeresnek veszi, és a létrehozott tételt adja vissza', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(created), { status: 201 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(httpFoodService.addFoodItem(input)).resolves.toEqual(created)
    expect(fetchMock).toHaveBeenCalledWith(
      `${API_URL}/api/fridge`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify(input), credentials: 'include' }),
    )
  })
})
