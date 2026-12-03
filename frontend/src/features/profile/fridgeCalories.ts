import { getUnitCategory, toBaseUnit } from '@/features/fridge/units'
import type { FoodItem } from '@/types/food'

export interface FridgeCalories {
  /** Becsült összes kalória (kcal), a darabos tételek nélkül. */
  totalCalories: number
  /** Ennyi darabos (`db`) tétel maradt ki. */
  skippedCountItems: number
}

/**
 * A hűtő becsült összes kalóriája: mennyiség alapegységben (g / ml) × kcal / 100.
 * A darabos tételek kimaradnak, mert a backend a darabot 100 g-ként kezeli, így a kalóriájuk hibás (#12).
 */
export function estimateFridgeCalories(items: FoodItem[]): FridgeCalories {
  let totalCalories = 0
  let skippedCountItems = 0
  for (const item of items) {
    if (getUnitCategory(item.unit) === 'count') {
      skippedCountItems++
      continue
    }
    totalCalories += (toBaseUnit(item.quantity, item.unit) / 100) * item.caloriesPer100
  }
  return { totalCalories: Math.round(totalCalories), skippedCountItems }
}
