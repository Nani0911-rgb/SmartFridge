import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '@/api/errors'
import { shoppingListService } from '@/api/shoppingListService'
import type { ShoppingListItem } from '@/types/shopping'

interface ShoppingListState {
  items: ShoppingListItem[]
  isLoading: boolean
  /** Megjeleníthető magyar hibaüzenet, vagy null. */
  error: string | null
}

/**
 * A bejelentkezett felhasználó bevásárlólistája (`shoppingListService.getItems()`).
 * A `setItems`-szel a lista helyben frissíthető (optimista kipipálás, felvétel, törlés után),
 * így nem kell minden műveletnél újratölteni.
 */
export function useShoppingList() {
  const [state, setState] = useState<ShoppingListState>({ items: [], isLoading: true, error: null })
  const [requestId, setRequestId] = useState(0)

  useEffect(() => {
    let isCancelled = false

    shoppingListService.getItems().then(
      (items) => {
        if (!isCancelled) setState({ items, isLoading: false, error: null })
      },
      (error: unknown) => {
        if (!isCancelled) setState({ items: [], isLoading: false, error: getErrorMessage(error) })
      },
    )

    return () => {
      isCancelled = true
    }
  }, [requestId])

  /** Újratölti a listát (pl. hiba után); a meglévő tételek közben láthatók maradnak. */
  const reload = useCallback(() => {
    setState((previous) => ({ ...previous, isLoading: true, error: null }))
    setRequestId((id) => id + 1)
  }, [])

  const setItems = useCallback((update: (items: ShoppingListItem[]) => ShoppingListItem[]) => {
    setState((previous) => ({ ...previous, items: update(previous.items) }))
  }, [])

  return { ...state, reload, setItems }
}
