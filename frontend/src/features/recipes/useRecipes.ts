import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '@/api/errors'
import { recipeService } from '@/api/recipeService'
import type { Recipe } from '@/types/recipe'

interface RecipesState {
  recipes: Recipe[]
  isLoading: boolean
  /** Megjeleníthető magyar hibaüzenet, vagy null. */
  error: string | null
}

/** Az összes recept a hűtővel összevetve (`recipeService.getRecipes()`). */
export function useRecipes() {
  const [state, setState] = useState<RecipesState>({ recipes: [], isLoading: true, error: null })
  // Növelése új lekérést indít (lásd reload).
  const [requestId, setRequestId] = useState(0)

  useEffect(() => {
    let isCancelled = false

    recipeService.getRecipes().then(
      (recipes) => {
        if (!isCancelled) setState({ recipes, isLoading: false, error: null })
      },
      (error: unknown) => {
        if (!isCancelled) setState({ recipes: [], isLoading: false, error: getErrorMessage(error) })
      },
    )

    // Ha közben újabb lekérés indul vagy az oldal elhagyásra kerül, a régi válasz már nem számít.
    return () => {
      isCancelled = true
    }
  }, [requestId])

  /** Újratölti a listát (pl. hiba után). */
  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, isLoading: true, error: null }))
    setRequestId((id) => id + 1)
  }, [])

  return { ...state, reload }
}
