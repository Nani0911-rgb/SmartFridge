import { useCallback } from 'react'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { DEFAULT_FILTERS, filtersToSearchParams, parseFilters } from './filterFoodItems'

/**
 * A Hűtőm szűrői az URL query paraméterekben (`?q=…&status=…&sort=…`), így frissítés és
 * vissza gomb után is megmaradnak. A keresés késleltetett URL-írását a `useUrlFilters` végzi.
 */
export function useFridgeFilters() {
  const { filters, updateFilters } = useUrlFilters({ parse: parseFilters, serialize: filtersToSearchParams })

  /** Keresés és állapotszűrő törlése (a rendezés megmarad). */
  const clearFilters = useCallback(
    () => updateFilters({ query: DEFAULT_FILTERS.query, status: DEFAULT_FILTERS.status }),
    [updateFilters],
  )

  return { filters, updateFilters, clearFilters }
}
