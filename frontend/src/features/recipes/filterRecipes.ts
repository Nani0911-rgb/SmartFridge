/**
 * A Receptek lista keresése, szűrése és rendezése – tiszta függvények,
 * valamint az URL query paraméterekkel (`?q=…&status=…`) való oda-vissza alakítás.
 */
import type { Recipe } from '@/types/recipe'
import { matchesSearch, normalizeSearchText } from '@/utils/search'

/** Mind / Elkészíthető / Hiányzik valami. */
export type RecipeStatusFilter = 'all' | 'can-make' | 'missing'

export interface RecipeFilters {
  /** Keresett szöveg (cím szerint). */
  query: string
  status: RecipeStatusFilter
}

export const RECIPE_STATUS_FILTERS: readonly RecipeStatusFilter[] = ['all', 'can-make', 'missing']

export const DEFAULT_RECIPE_FILTERS: RecipeFilters = { query: '', status: 'all' }

/** A hiányzó hozzávalók száma; null, ha nincs hűtővel összevetve (kijelentkezve). */
export function getMissingCount(recipe: Recipe): number | null {
  return recipe.missingIngredients?.length ?? null
}

/** A recept állapota a hűtőhöz képest; null, ha nincs összevetve. */
export function getRecipeStatus(recipe: Recipe): Exclude<RecipeStatusFilter, 'all'> | null {
  if (recipe.canMake === null) return null
  return recipe.canMake ? 'can-make' : 'missing'
}

export function matchesRecipeQuery(recipe: Recipe, query: string): boolean {
  return matchesSearch(recipe.title, query)
}

/** Receptek száma szűrőnként (az `all` az összes). */
export function countRecipesByStatus(recipes: Recipe[]): Record<RecipeStatusFilter, number> {
  const counts: Record<RecipeStatusFilter, number> = { all: recipes.length, 'can-make': 0, missing: 0 }
  for (const recipe of recipes) {
    const status = getRecipeStatus(recipe)
    if (status) counts[status]++
  }
  return counts
}

/**
 * Elkészíthetők elöl, utána a legkevesebb hiányzóval; azonos hiánynál cím szerint (magyar ábécé).
 * Összevetés nélküli recept (kijelentkezve) a végére kerül. Új tömböt ad.
 */
export function sortRecipes(recipes: Recipe[]): Recipe[] {
  const rank = (recipe: Recipe) => getMissingCount(recipe) ?? Number.POSITIVE_INFINITY
  return [...recipes].sort(
    (a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title, 'hu') || a.id - b.id,
  )
}

/** Keresés + állapotszűrés + rendezés. */
export function filterRecipes(recipes: Recipe[], filters: RecipeFilters): Recipe[] {
  const filtered = recipes.filter(
    (recipe) =>
      matchesRecipeQuery(recipe, filters.query) &&
      (filters.status === 'all' || getRecipeStatus(recipe) === filters.status),
  )
  return sortRecipes(filtered)
}

export function hasActiveRecipeFilters(filters: RecipeFilters): boolean {
  return normalizeSearchText(filters.query) !== '' || filters.status !== DEFAULT_RECIPE_FILTERS.status
}

/** URL query paraméterekből; ismeretlen értéknél az alapértelmezést adja. */
export function parseRecipeFilters(params: URLSearchParams): RecipeFilters {
  const status = params.get('status')
  return {
    query: params.get('q') ?? DEFAULT_RECIPE_FILTERS.query,
    status: RECIPE_STATUS_FILTERS.includes(status as RecipeStatusFilter)
      ? (status as RecipeStatusFilter)
      : DEFAULT_RECIPE_FILTERS.status,
  }
}

/** URL query paraméterek; az alapértelmezett értékek kimaradnak. */
export function recipeFiltersToSearchParams(filters: RecipeFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.query !== '') params.set('q', filters.query)
  if (filters.status !== DEFAULT_RECIPE_FILTERS.status) params.set('status', filters.status)
  return params
}
