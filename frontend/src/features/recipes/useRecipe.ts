import { useCallback, useEffect, useState } from 'react'
import { ApiError, getErrorMessage } from '@/api/errors'
import { recipeService } from '@/api/recipeService'
import type { Recipe } from '@/types/recipe'

interface RecipeState {
  /** Melyik recepthez tartozik az állapot (azonosítóváltáskor újraindul). */
  id: number | null
  recipe: Recipe | null
  isLoading: boolean
  /** Megjeleníthető magyar hibaüzenet, vagy null. */
  error: string | null
  /** Igaz, ha a recept nem létezik (404) vagy az azonosító érvénytelen. */
  isNotFound: boolean
}

const loadingState = (id: number | null): RecipeState => ({
  id,
  recipe: null,
  isLoading: id !== null,
  error: null,
  isNotFound: id === null,
})

/**
 * Egy recept a hűtővel összevetve (`recipeService.getRecipe(id)`).
 * @param id a recept azonosítója; `null`, ha az útvonal paramétere nem érvényes azonosító
 */
export function useRecipe(id: number | null) {
  const [state, setState] = useState<RecipeState>(() => loadingState(id))
  const [requestId, setRequestId] = useState(0)

  // Másik receptre lépve (pl. hivatkozásból) tiszta lappal indul: renderelés közbeni állapotigazítás.
  if (state.id !== id) {
    setState(loadingState(id))
  }

  useEffect(() => {
    if (id === null) return
    let isCancelled = false

    recipeService.getRecipe(id).then(
      (recipe) => {
        if (!isCancelled) setState({ id, recipe, isLoading: false, error: null, isNotFound: false })
      },
      (error: unknown) => {
        if (isCancelled) return
        const isNotFound = error instanceof ApiError && error.code === 'not_found'
        setState({ id, recipe: null, isLoading: false, error: isNotFound ? null : getErrorMessage(error), isNotFound })
      },
    )

    return () => {
      isCancelled = true
    }
  }, [id, requestId])

  /** Újratölti a receptet (pl. hiba után). */
  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, isLoading: true, error: null }))
    setRequestId((value) => value + 1)
  }, [])

  return { ...state, reload }
}
