/**
 * A kezdőlap összesítései és ajánlásai – tiszta függvények a meglévő hűtő- és receptlogikára építve.
 */
import { ROUTES } from '@/constants/routes'
import { getDaysUntilExpiration, getExpirationStatus } from '@/features/fridge/expiration'
import {
  countByStatus,
  DEFAULT_FILTERS,
  filtersToSearchParams,
  sortFoodItems,
  type StatusFilter,
} from '@/features/fridge/filterFoodItems'
import {
  DEFAULT_RECIPE_FILTERS,
  getMissingCount,
  recipeFiltersToSearchParams,
  sortRecipes,
} from '@/features/recipes/filterRecipes'
import type { FoodItem } from '@/types/food'
import type { Recipe } from '@/types/recipe'

/** Ennyi lejáró tétel látszik a kezdőlapon. */
export const EXPIRING_PREVIEW_LIMIT = 5
/** Ennyi receptet ajánlunk. */
export const RECOMMENDATION_LIMIT = 3
/** Ennél több hiányzó hozzávalóval már nem ajánlunk receptet („kevés hiányzó”). */
export const MAX_MISSING_FOR_RECOMMENDATION = 2

/** A lejárt és a 3 napon belül lejáró tételek, a legkorábban lejáró elöl, legfeljebb `limit` darab. */
export function selectExpiringItems(
  items: FoodItem[],
  today: Date = new Date(),
  limit = EXPIRING_PREVIEW_LIMIT,
): FoodItem[] {
  const needsAttention = items.filter(
    (item) => getExpirationStatus(getDaysUntilExpiration(item.expirationDate, today)) !== 'ok',
  )
  return sortFoodItems(needsAttention, 'expiration').slice(0, limit)
}

/** A Hűtőm oldal az állapotszűrővel, pl. `/hutom?status=soon`. */
export function getFridgeStatusPath(status: StatusFilter): string {
  const search = filtersToSearchParams({ ...DEFAULT_FILTERS, status }).toString()
  return search ? `${ROUTES.fridge}?${search}` : ROUTES.fridge
}

/**
 * Hová vigyen a „lejárt + hamarosan lejáró” összesítés: a Hűtőm egyszerre csak egy állapotra
 * szűr, ezért ha van lejárt tétel, arra (az a sürgősebb), különben a hamarosan lejárókra.
 */
export function getAttentionStatus({ expired }: { expired: number }): 'expired' | 'soon' {
  return expired > 0 ? 'expired' : 'soon'
}

/** A Receptek oldal az „Elkészíthető” szűrővel. */
export const CAN_MAKE_RECIPES_PATH = `${ROUTES.recipes}?${recipeFiltersToSearchParams({
  ...DEFAULT_RECIPE_FILTERS,
  status: 'can-make',
})}`

export interface RecipeRecommendation {
  recipe: Recipe
  /** A hamarosan lejáró alapanyagok, amelyeket a recept felhasznál (a recept hozzávalóinak nevével). */
  usesExpiring: string[]
}

/**
 * Ajánlott receptek: csak a hűtővel összevetett, legfeljebb 2 hiányzóval rendelkezők.
 * Sorrend: az elkészíthetők elöl, majd a kevesebb hiányzó; azonos hiánynál előnyben az, amelyik
 * több hamarosan lejáró alapanyagot használ fel (az alapanyag-azonosítók egyezése alapján);
 * végül a meglévő receptrendezés (cím). A már lejárt tételeket nem számítjuk: azokból nem ajánlunk főzni.
 */
export function recommendRecipes(
  recipes: Recipe[],
  fridgeItems: FoodItem[],
  today: Date = new Date(),
  limit = RECOMMENDATION_LIMIT,
): RecipeRecommendation[] {
  const expiringIngredientIds = new Set(
    fridgeItems
      .filter((item) => getExpirationStatus(getDaysUntilExpiration(item.expirationDate, today)) === 'soon')
      .map((item) => item.ingredientId)
      .filter((id): id is number => id !== null),
  )

  const candidates = sortRecipes(recipes)
    .filter((recipe) => {
      const missing = getMissingCount(recipe)
      return missing !== null && missing <= MAX_MISSING_FOR_RECOMMENDATION
    })
    .map((recipe) => ({
      recipe,
      usesExpiring: [
        ...new Set(
          recipe.ingredients
            .filter((ingredient) => expiringIngredientIds.has(ingredient.ingredientId))
            .map((ingredient) => ingredient.name),
        ),
      ],
    }))

  // Stabil rendezés: azonos hiánynál és lejáró-számnál a `sortRecipes` sorrendje marad.
  return candidates
    .toSorted(
      (a, b) =>
        getMissingCount(a.recipe)! - getMissingCount(b.recipe)! || b.usesExpiring.length - a.usesExpiring.length,
    )
    .slice(0, limit)
}

export interface SummaryCounts {
  /** A hűtő tételei; null, ha nem ismert (betöltés vagy hiba). */
  fridge: { total: number; expired: number; soon: number } | null
  /** Elkészíthető receptek száma; null, ha nem ismert. */
  canMakeRecipes: number | null
}

/** A hűtő összesítése a kezdőlaphoz. */
export function summarizeFridge(items: FoodItem[], today: Date = new Date()): NonNullable<SummaryCounts['fridge']> {
  const counts = countByStatus(items, today)
  return { total: counts.all, expired: counts.expired, soon: counts.soon }
}

/**
 * Rövid mondat az üdvözlés alá az ismert adatokból, pl. „2 élelmiszered hamarosan lejár,
 * és 3 receptet most is elkészíthetsz.” A nem ismert részek kimaradnak; ha a hűtő sem ismert, null.
 */
export function buildSummarySentence({ fridge, canMakeRecipes }: SummaryCounts): string | null {
  if (fridge === null) return null
  if (fridge.total === 0) return 'A hűtőd még üres – vegyél fel néhány élelmiszert, és recepteket is ajánlunk hozzá.'

  const parts: string[] = []
  if (fridge.expired > 0 && fridge.soon > 0) {
    parts.push(`${fridge.expired} élelmiszered lejárt, ${fridge.soon} hamarosan lejár`)
  } else if (fridge.expired > 0) {
    parts.push(`${fridge.expired} élelmiszered lejárt`)
  } else if (fridge.soon > 0) {
    parts.push(`${fridge.soon} élelmiszered hamarosan lejár`)
  } else {
    parts.push('minden élelmiszered friss')
  }

  if (canMakeRecipes !== null && canMakeRecipes > 0) {
    parts.push(`${canMakeRecipes} receptet most is elkészíthetsz`)
  }

  const sentence = parts.join(', és ')
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`
}
