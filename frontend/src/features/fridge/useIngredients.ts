import { useEffect, useState } from 'react'
import { foodService } from '@/api/foodService'
import type { Ingredient } from '@/types/food'

/**
 * Az alapanyag-törzsadatok (`foodService.getIngredients()`), az űrlap névajánlásaihoz.
 * Ha a betöltés nem sikerül, üres listát ad: az űrlap ilyenkor is használható szabad szöveggel.
 */
export function useIngredients(): Ingredient[] {
  const [ingredients, setIngredients] = useState<Ingredient[]>([])

  useEffect(() => {
    let isCancelled = false
    foodService.getIngredients().then(
      (result) => {
        if (!isCancelled) setIngredients(result)
      },
      () => {
        // Nem kritikus: a név szabad szövegként továbbra is megadható.
      },
    )
    return () => {
      isCancelled = true
    }
  }, [])

  return ingredients
}
