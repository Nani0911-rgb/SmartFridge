import { useCallback, useEffect, useState } from 'react'
import { foodService } from '@/api/foodService'
import { getErrorMessage } from '@/api/errors'
import type { FoodItem } from '@/types/food'

interface FoodItemsState {
  items: FoodItem[]
  isLoading: boolean
  /** Megjeleníthető magyar hibaüzenet, vagy null. */
  error: string | null
}

/** A bejelentkezett felhasználó hűtőjének tartalma (`foodService.getFoodItems()`). */
export function useFoodItems() {
  const [state, setState] = useState<FoodItemsState>({ items: [], isLoading: true, error: null })
  // Növelése új lekérést indít (lásd reload).
  const [requestId, setRequestId] = useState(0)

  useEffect(() => {
    let isCancelled = false

    foodService.getFoodItems().then(
      (items) => {
        if (!isCancelled) setState({ items, isLoading: false, error: null })
      },
      (error: unknown) => {
        if (!isCancelled) setState({ items: [], isLoading: false, error: getErrorMessage(error) })
      },
    )

    // Ha közben újabb lekérés indul vagy az oldal elhagyásra kerül, a régi válasz már nem számít.
    return () => {
      isCancelled = true
    }
  }, [requestId])

  /**
   * Újratölti a listát (pl. hiba után vagy mentés/törlés után).
   * A meglévő tételek közben láthatók maradnak, így a lista nem villan át betöltésjelzőre.
   */
  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, isLoading: true, error: null }))
    setRequestId((id) => id + 1)
  }, [])

  return { ...state, reload }
}
