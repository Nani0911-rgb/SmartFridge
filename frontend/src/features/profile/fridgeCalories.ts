import { findGramsPerPiece, getCaloriesPerPiece } from '@/features/fridge/pieceCalories'
import { getUnitCategory, toBaseUnit } from '@/features/fridge/units'
import type { FoodItem, Ingredient } from '@/types/food'

export interface FridgeCalories {
  /** Becsült összes kalória (kcal), az ismeretlen darabtömegű darabos tételek nélkül. */
  totalCalories: number
  /** Ennyi darabos (`db`) tétel maradt ki, mert az alapanyagánál nincs megadva egy darab tömege. */
  skippedCountItems: number
}

/**
 * A hűtő becsült összes kalóriája: mennyiség alapegységben (g / ml) × kcal / 100.
 * Darabos tételnél darabszám × az alapanyag darabtömege (`gramsPerPiece`) / 100 × kcal / 100 g (#12);
 * ha a darabtömeg nem ismert, a tétel kimarad (és megszámoljuk).
 */
export function estimateFridgeCalories(items: FoodItem[], ingredients: Ingredient[]): FridgeCalories {
  let totalCalories = 0
  let skippedCountItems = 0
  for (const item of items) {
    if (getUnitCategory(item.unit) === 'count') {
      const gramsPerPiece = findGramsPerPiece(item, ingredients)
      if (gramsPerPiece == null) {
        skippedCountItems++
        continue
      }
      totalCalories += item.quantity * getCaloriesPerPiece(item.caloriesPer100, gramsPerPiece)
      continue
    }
    totalCalories += (toBaseUnit(item.quantity, item.unit) / 100) * item.caloriesPer100
  }
  return { totalCalories: Math.round(totalCalories), skippedCountItems }
}
