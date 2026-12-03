/**
 * A receptek adattípusai (`backend/DTOs/RecipeDtos.cs`, camelCase JSON).
 */
import type { Unit } from './food'
import type { ShoppingListItem } from './shopping'

/** Egy recept hozzávalója (`RecipeIngredientDto`). */
export interface RecipeIngredient {
  ingredientId: number
  /** Az alapanyag neve. */
  name: string
  quantity: number
  unit: Unit
}

/** A hűtőből hiányzó mennyiség egy hozzávalóból (`MissingIngredientDto`). */
export interface MissingIngredient {
  ingredientId: number
  ingredientName: string
  /** A hiányzó mennyiség a recept mértékegységében. */
  missingQuantity: number
  unit: Unit
}

/** Recept kalóriával és – bejelentkezve – a hűtő tartalmával összevetve (`RecipeResponseDto`). */
export interface Recipe {
  id: number
  title: string
  description: string
  instructions: string
  /** Hány adag. */
  servings: number
  ingredients: RecipeIngredient[]
  /** A teljes recept kalóriatartalma (kcal). */
  totalCalories: number
  /** Egy adag kalóriatartalma (kcal). */
  caloriesPerServing: number
  /** Elkészíthető-e a hűtő tartalmából; kijelentkezve null. */
  canMake: boolean | null
  /** Hány hozzávaló van meg elegendő mennyiségben; kijelentkezve null. */
  matchedIngredientsCount: number | null
  totalIngredientsCount: number
  /** A hiányzó hozzávalók; kijelentkezve null. */
  missingIngredients: MissingIngredient[] | null
}

/**
 * A receptek adatelérésének szerződése; a mock és a http implementáció is ezt valósítja meg.
 * Bejelentkezve a válasz a felhasználó hűtőjével összevetve érkezik (a backend a sütiből,
 * a mock a mock munkamenetből tudja, ki az); kijelentkezve az összevetés mezői null-ok.
 */
export interface RecipeService {
  /** Az összes recept (GET /api/recipes). */
  getRecipes(): Promise<Recipe[]>
  /** Egy recept; ha nem létezik, `not_found` kódú hibát dob (GET /api/recipes/{id}). */
  getRecipe(id: number): Promise<Recipe>
  /**
   * A hűtőből hiányzó hozzávalók a bevásárlólistára (POST /api/recipes/{id}/add-missing-to-shopping-list).
   * A meglévő, nem kipipált, azonos alapanyagú és egységkategóriájú tételhez adja a hiányt, különben
   * új tételt vesz fel; az érintett tételeket adja vissza (üres, ha semmi sem hiányzik).
   * Figyelem: ismételt hívásnál a backend újra hozzáadja a teljes hiányzó mennyiséget.
   */
  addMissingToShoppingList(recipeId: number): Promise<ShoppingListItem[]>
}
