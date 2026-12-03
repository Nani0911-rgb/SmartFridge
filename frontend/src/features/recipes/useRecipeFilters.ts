import { useCallback } from 'react'
import { useUrlFilters } from '@/hooks/useUrlFilters'
import { DEFAULT_RECIPE_FILTERS, parseRecipeFilters, recipeFiltersToSearchParams } from './filterRecipes'

/** A Receptek szűrői az URL query paraméterekben (`?q=…&status=…`). */
export function useRecipeFilters() {
  const { filters, updateFilters } = useUrlFilters({
    parse: parseRecipeFilters,
    serialize: recipeFiltersToSearchParams,
  })

  const clearFilters = useCallback(() => updateFilters(DEFAULT_RECIPE_FILTERS), [updateFilters])

  return { filters, updateFilters, clearFilters }
}
