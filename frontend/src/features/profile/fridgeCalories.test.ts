import { describe, expect, it } from 'vitest'
import type { FoodItem, Ingredient, Unit } from '@/types/food'
import { estimateFridgeCalories } from './fridgeCalories'

let nextId = 1
const item = (quantity: number, unit: Unit, caloriesPer100: number, ingredientId: number | null = null): FoodItem => ({
  id: nextId++,
  userId: 1,
  name: 'Tétel',
  quantity,
  unit,
  expirationDate: '2026-12-10',
  caloriesPer100,
  ingredientId,
})

const ingredients: Ingredient[] = [
  { id: 19, name: 'Tojás', defaultUnit: 'db', caloriesPer100: 155, gramsPerPiece: 55 },
  { id: 30, name: 'Zsemle', defaultUnit: 'db', caloriesPer100: 270, gramsPerPiece: null },
]

describe('estimateFridgeCalories', () => {
  it('az egységet alapegységre (g / ml) váltja, és kcal / 100-zal szoroz', () => {
    expect(estimateFridgeCalories([item(1, 'kg', 100)], ingredients).totalCalories).toBe(1000)
    expect(estimateFridgeCalories([item(25, 'dkg', 357)], ingredients).totalCalories).toBe(893) // 250 g → 892,5
    expect(estimateFridgeCalories([item(1, 'l', 60)], ingredients).totalCalories).toBe(600)
    expect(estimateFridgeCalories([item(2, 'dl', 204)], ingredients).totalCalories).toBe(408)
    expect(estimateFridgeCalories([item(5, 'cl', 100)], ingredients).totalCalories).toBe(50)
    expect(estimateFridgeCalories([item(150, 'ml', 40)], ingredients).totalCalories).toBe(60)
  })

  it('összeadja a tételeket', () => {
    expect(estimateFridgeCalories([item(500, 'g', 110), item(1, 'l', 60)], ingredients)).toEqual({
      totalCalories: 1150,
      skippedCountItems: 0,
    })
  })

  it('a darabos tételt a darabtömeggel számolja (#12)', () => {
    // 3 tojás × 55 g = 165 g → 1,65 × 155 = 255,75; + 100 g vaj 717
    expect(estimateFridgeCalories([item(3, 'db', 155, 19), item(100, 'g', 717)], ingredients)).toEqual({
      totalCalories: 973,
      skippedCountItems: 0,
    })
  })

  it('az ismeretlen darabtömegű darabos tételeket kihagyja, és megszámolja őket', () => {
    // Zsemle: nincs darabtömeg; az utolsó tétel nincs alapanyaghoz kötve.
    expect(estimateFridgeCalories([item(2, 'db', 270, 30), item(100, 'g', 717), item(2, 'db', 50)], ingredients)).toEqual({
      totalCalories: 717,
      skippedCountItems: 2,
    })
  })

  it('üres hűtőnél 0', () => {
    expect(estimateFridgeCalories([], ingredients)).toEqual({ totalCalories: 0, skippedCountItems: 0 })
  })
})
