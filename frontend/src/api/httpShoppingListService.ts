/**
 * A bevásárlólista valódi adatelérése a backend `ShoppingListController` végpontjain.
 * A felhasználót a backend a bejelentkezési sütiből azonosítja.
 */
import type {
  ShoppingListItem,
  ShoppingListItemInput,
  ShoppingListItemUpdate,
  ShoppingListService,
} from '@/types/shopping'
import { api } from './apiClient'

export const httpShoppingListService: ShoppingListService = {
  getItems() {
    return api.get<ShoppingListItem[]>('/api/shoppinglist')
  },

  addItem(input: ShoppingListItemInput) {
    return api.post<ShoppingListItem>('/api/shoppinglist', input)
  },

  updateItem(id: number, update: ShoppingListItemUpdate) {
    return api.put<ShoppingListItem>(`/api/shoppinglist/${id}`, update)
  },

  toggleItem(id: number) {
    return api.patch<ShoppingListItem>(`/api/shoppinglist/${id}/toggle`)
  },

  deleteItem(id: number) {
    return api.delete(`/api/shoppinglist/${id}`)
  },
}
