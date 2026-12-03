/**
 * A receptek valódi adatelérése a backend `RecipesController` végpontjain.
 * A hűtővel való összevetéshez a backend a bejelentkezési sütiből azonosítja a felhasználót.
 */
import type { Recipe, RecipeService } from '@/types/recipe'
import type { ShoppingListItem } from '@/types/shopping'
import { api } from './apiClient'

export const httpRecipeService: RecipeService = {
  getRecipes() {
    return api.get<Recipe[]>('/api/recipes')
  },

  getRecipe(id: number) {
    return api.get<Recipe>(`/api/recipes/${id}`)
  },

  addMissingToShoppingList(recipeId: number) {
    return api.post<ShoppingListItem[]>(`/api/recipes/${recipeId}/add-missing-to-shopping-list`)
  },
}
