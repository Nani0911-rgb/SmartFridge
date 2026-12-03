/**
 * A receptek valódi adatelérése a backend `RecipesController` végpontjain.
 * A hűtővel való összevetéshez a backend a bejelentkezési sütiből azonosítja a felhasználót.
 */
import type { Recipe, RecipeService } from '@/types/recipe'
import { api } from './apiClient'

export const httpRecipeService: RecipeService = {
  getRecipes() {
    return api.get<Recipe[]>('/api/recipes')
  },

  getRecipe(id: number) {
    return api.get<Recipe>(`/api/recipes/${id}`)
  },
}
