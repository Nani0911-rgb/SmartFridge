/** A receptek megjelenítési szövegei (magyar szám- és mértékformátum). */
import type { Recipe } from '@/types/recipe'
import { formatNumber } from '@/utils/number'

/** Kalória egész kcal-ra kerekítve, pl. 1234,56 → „1 235 kcal”. */
export function formatCalories(calories: number): string {
  return `${formatNumber(Math.round(calories))} kcal`
}

/** Pl. „3/5 hozzávaló megvan”; hűtővel való összevetés nélkül (kijelentkezve) null. */
export function formatIngredientProgress(recipe: Recipe): string | null {
  if (recipe.matchedIngredientsCount === null) return null
  return `${recipe.matchedIngredientsCount}/${recipe.totalIngredientsCount} hozzávaló megvan`
}

/** Az elkészítés lépései: soronként egy lépés, az üres sorok nélkül. */
export function splitInstructions(instructions: string): string[] {
  return instructions
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
}
