import { describe, expect, it } from 'vitest'
import type { FoodItem, Unit } from '@/types/food'
import { estimateFridgeCalories } from './fridgeCalories'

let nextId = 1
const item = (quantity: number, unit: Unit, caloriesPer100: number): FoodItem => ({
  id: nextId++,
  userId: 1,
  name: 'Tétel',
  quantity,
  unit,
  expirationDate: '2026-12-10',
  caloriesPer100,
  ingredientId: null,
})

describe('estimateFridgeCalories', () => {
  it('az egységet alapegységre (g / ml) váltja, és kcal / 100-zal szoroz', () => {
    expect(estimateFridgeCalories([item(1, 'kg', 100)]).totalCalories).toBe(1000)
    expect(estimateFridgeCalories([item(25, 'dkg', 357)]).totalCalories).toBe(893) // 250 g → 892,5
    expect(estimateFridgeCalories([item(1, 'l', 60)]).totalCalories).toBe(600)
    expect(estimateFridgeCalories([item(2, 'dl', 204)]).totalCalories).toBe(408)
    expect(estimateFridgeCalories([item(5, 'cl', 100)]).totalCalories).toBe(50)
    expect(estimateFridgeCalories([item(150, 'ml', 40)]).totalCalories).toBe(60)
  })

  it('összeadja a tételeket', () => {
    expect(estimateFridgeCalories([item(500, 'g', 110), item(1, 'l', 60)])).toEqual({
      totalCalories: 1150,
      skippedCountItems: 0,
    })
  })

  it('a darabos tételeket kihagyja, és megszámolja őket (#12)', () => {
    expect(estimateFridgeCalories([item(10, 'db', 143), item(100, 'g', 717), item(2, 'db', 50)])).toEqual({
      totalCalories: 717,
      skippedCountItems: 2,
    })
  })

  it('üres hűtőnél 0', () => {
    expect(estimateFridgeCalories([])).toEqual({ totalCalories: 0, skippedCountItems: 0 })
  })
})
