/**
 * A receptek adatelérése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * A backend `RecipesController` logikáját követi:
 * - `totalCalories`: a hozzávalók kalóriájának összege, 2 tizedesre kerekítve; tömeg- és
 *   térfogategységnél alapegység / 100 × `caloriesPer100`, darabnál – mint a backend jelenleg –
 *   darabszám × `caloriesPer100` (ez hibás, lásd GitHub #12; a javítás a backendben várható);
 * - `caloriesPerServing`: összes / adagszám, 2 tizedesre kerekítve;
 * - bejelentkezve a hűtővel összevetve (`canMake`, `matchedIngredientsCount`, `missingIngredients`):
 *   a hűtő azonos alapanyagú (azonosító vagy név szerint) és azonos kategóriájú tételeit összeadja
 *   alapegységben, és a hiányzó mennyiséget a recept egységében, 4 tizedesre kerekítve adja meg;
 * - kijelentkezve ezek a mezők null-ok;
 * - „hiányzók a bevásárlólistára”: minden hiányzót a nem kipipált, azonos alapanyagú és azonos
 *   egységkategóriájú tételhez ad (a tétel egységére váltva, 4 tizedesre kerekítve), ilyen tétel
 *   nélkül újat vesz fel; az érintett tételeket adja vissza. Ismételt hívásnál – mint a backend –
 *   újra hozzáadja a teljes hiányzó mennyiséget.
 */
import { ApiError } from '@/api/errors'
import { convertBetween, fromBaseUnit, getUnitCategory, isUnit, normalizeUnit, toBaseUnit } from '@/features/fridge/units'
import type { FoodItem, Ingredient } from '@/types/food'
import type { MissingIngredient, Recipe, RecipeIngredient, RecipeService } from '@/types/recipe'
import { mockIngredients } from './ingredients'
import { getMockSessionUserId } from './mockAuthService'
import { getMockFoodItems } from './mockFoodService'
import { mockRecipes, type MockRecipe } from './recipes'
import {
  loadShoppingList,
  nextShoppingListItemId,
  saveShoppingList,
  toShoppingListItem,
  type StoredShoppingListItem,
} from './shoppingListStore'

const NETWORK_DELAY_MS = 300
/** A backend tűréshatára: ennél kisebb hiány már nem számít hiánynak. */
const EPSILON = 1e-9

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Kerekítés adott tizedesjegyre (a backend `Math.Round`-jának megfelelője). */
function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

type ResolvedIngredient = RecipeIngredient & { ingredient: Ingredient }

function resolveIngredients(recipe: MockRecipe): ResolvedIngredient[] {
  return recipe.ingredients.map((entry) => {
    const ingredient = mockIngredients.find((i) => i.id === entry.ingredientId)
    if (!ingredient) {
      throw new Error(`Hibás mintaadat: nincs ${entry.ingredientId} azonosítójú alapanyag.`)
    }
    return { ...entry, name: ingredient.name, ingredient }
  })
}

function calculateIngredientCalories({ quantity, unit, ingredient }: ResolvedIngredient): number {
  if (getUnitCategory(unit) === 'count') return quantity * ingredient.caloriesPer100
  return (toBaseUnit(quantity, unit) / 100) * ingredient.caloriesPer100
}

const normalizeName = (name: string) => name.trim().toLowerCase()

/** Hány hozzávaló van meg elegendő mennyiségben, és mennyi hiányzik a többiből. */
function evaluateFridgeMatch(
  ingredients: ResolvedIngredient[],
  fridgeItems: FoodItem[],
): { matchedCount: number; missing: MissingIngredient[] } {
  let matchedCount = 0
  const missing: MissingIngredient[] = []

  for (const entry of ingredients) {
    const ingredientName = normalizeName(entry.ingredient.name)
    const category = getUnitCategory(entry.unit)

    const availableBase = fridgeItems
      .filter((item) => item.ingredientId === entry.ingredientId || normalizeName(item.name) === ingredientName)
      // A tárolt adat egysége ismeretlen is lehet; azt – mint a backend – figyelmen kívül hagyjuk.
      .filter((item) => isUnit(item.unit) && getUnitCategory(item.unit) === category)
      .reduce((sum, item) => sum + toBaseUnit(item.quantity, item.unit), 0)

    const missingBase = toBaseUnit(entry.quantity, entry.unit) - availableBase
    if (missingBase <= EPSILON) {
      matchedCount++
    } else {
      missing.push({
        ingredientId: entry.ingredientId,
        ingredientName: entry.ingredient.name,
        missingQuantity: roundTo(fromBaseUnit(missingBase, entry.unit), 4),
        unit: entry.unit,
      })
    }
  }

  return { matchedCount, missing }
}

/** A backend `RecipeResponseDto`-jának megfelelő válasz; `fridgeItems` null, ha nincs bejelentkezve senki. */
function toRecipe(recipe: MockRecipe, fridgeItems: FoodItem[] | null): Recipe {
  const ingredients = resolveIngredients(recipe)
  const totalCalories = roundTo(
    ingredients.reduce((sum, entry) => sum + calculateIngredientCalories(entry), 0),
    2,
  )
  const caloriesPerServing = recipe.servings > 0 ? roundTo(totalCalories / recipe.servings, 2) : totalCalories
  const match = fridgeItems === null ? null : evaluateFridgeMatch(ingredients, fridgeItems)

  return {
    id: recipe.id,
    title: recipe.title,
    description: recipe.description,
    instructions: recipe.instructions,
    servings: recipe.servings,
    ingredients: ingredients.map(({ ingredientId, name, quantity, unit }) => ({ ingredientId, name, quantity, unit })),
    totalCalories,
    caloriesPerServing,
    canMake: match === null ? null : match.missing.length === 0,
    matchedIngredientsCount: match?.matchedCount ?? null,
    totalIngredientsCount: ingredients.length,
    missingIngredients: match?.missing ?? null,
  }
}

/** A bejelentkezett felhasználó hűtője, vagy null, ha senki sincs bejelentkezve (a végpont nyilvános). */
function currentFridgeItems(): FoodItem[] | null {
  const userId = getMockSessionUserId()
  return userId === null ? null : getMockFoodItems(userId)
}

export const mockRecipeService: RecipeService = {
  async getRecipes() {
    await delay()
    const fridgeItems = currentFridgeItems()
    return [...mockRecipes].sort((a, b) => a.id - b.id).map((recipe) => toRecipe(recipe, fridgeItems))
  },

  async getRecipe(id) {
    await delay()
    return toRecipe(findRecipe(id), currentFridgeItems())
  },

  async addMissingToShoppingList(id) {
    await delay()
    const userId = getMockSessionUserId()
    if (userId === null) {
      throw new ApiError('Bejelentkezés szükséges.', 'unauthorized', 401)
    }
    const recipe = findRecipe(id)

    const { missing } = evaluateFridgeMatch(resolveIngredients(recipe), getMockFoodItems(userId))
    if (missing.length === 0) return []

    const items = loadShoppingList(userId).map((item) => ({ ...item }))
    // A backend a sorrendet nem rögzíti; a mock azonosító (felvétel) szerint keres.
    const unchecked = items.filter((item) => !item.isChecked)
    const affected: StoredShoppingListItem[] = []

    for (const entry of missing) {
      const missingUnit = normalizeUnit(entry.unit)
      const existing =
        missingUnit === null
          ? undefined
          : unchecked.find((item) => {
              const itemUnit = normalizeUnit(item.unit)
              return (
                item.ingredientId === entry.ingredientId &&
                itemUnit !== null &&
                getUnitCategory(itemUnit) === getUnitCategory(missingUnit)
              )
            })

      if (existing && missingUnit) {
        // Az egység marad a tételé (a backend a `liter` írásmódot sem írja át).
        const added = convertBetween(entry.missingQuantity, missingUnit, normalizeUnit(existing.unit)!)
        existing.quantity = roundTo(existing.quantity + added, 4)
        if (!affected.includes(existing)) affected.push(existing)
      } else {
        const created: StoredShoppingListItem = {
          id: nextShoppingListItemId(),
          userId,
          ingredientId: entry.ingredientId,
          quantity: entry.missingQuantity,
          unit: (missingUnit ?? entry.unit.trim().toLowerCase()) as StoredShoppingListItem['unit'],
          isChecked: false,
        }
        items.push(created)
        unchecked.push(created)
        affected.push(created)
      }
    }

    saveShoppingList(userId, items)
    return affected.map(toShoppingListItem)
  },
}

function findRecipe(id: number): MockRecipe {
  const recipe = mockRecipes.find((r) => r.id === id)
  if (!recipe) {
    throw new ApiError('A keresett recept nem található.', 'not_found', 404)
  }
  return recipe
}
