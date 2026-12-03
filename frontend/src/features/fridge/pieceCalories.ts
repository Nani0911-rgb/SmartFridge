import type { FoodItem, Ingredient } from '@/types/food'

/**
 * Egy hűtőtétel alapanyagának darabtömege (g / db) az alapanyag-törzsadatokból (#12),
 * vagy null, ha a tétel nincs alapanyaghoz kötve, vagy az alapanyagnál nincs megadva.
 */
export function findGramsPerPiece(item: Pick<FoodItem, 'ingredientId'>, ingredients: Ingredient[]): number | null {
  if (item.ingredientId == null) return null
  const gramsPerPiece = ingredients.find((ingredient) => ingredient.id === item.ingredientId)?.gramsPerPiece
  return gramsPerPiece != null && gramsPerPiece > 0 ? gramsPerPiece : null
}

/** Egy darab kalóriája: darabtömeg / 100 × kcal / 100 g, pl. 55 g-os tojás, 155 kcal → 85,25 kcal. */
export function getCaloriesPerPiece(caloriesPer100: number, gramsPerPiece: number): number {
  return (gramsPerPiece / 100) * caloriesPer100
}
