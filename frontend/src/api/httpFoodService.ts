/**
 * A „Hűtőm” valódi adatelérése a backend `FridgeController` és `IngredientsController` végpontjain.
 * A felhasználót a backend a bejelentkezési sütiből azonosítja.
 */
import type { FoodItem, FoodItemInput, FoodService, Ingredient } from '@/types/food'
import { api } from './apiClient'

export const httpFoodService: FoodService = {
  getIngredients() {
    return api.get<Ingredient[]>('/api/ingredients')
  },

  getFoodItems() {
    return api.get<FoodItem[]>('/api/fridge')
  },

  addFoodItem(input: FoodItemInput) {
    return api.post<FoodItem>('/api/fridge', input)
  },

  updateFoodItem(id: number, input: FoodItemInput) {
    return api.put<FoodItem>(`/api/fridge/${id}`, input)
  },

  deleteFoodItem(id: number) {
    return api.delete(`/api/fridge/${id}`)
  },
}
