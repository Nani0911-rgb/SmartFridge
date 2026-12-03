/**
 * A bevásárlólista adattípusai (`backend/DTOs/ShoppingListDtos.cs`, camelCase JSON).
 */
import type { Unit } from './food'

/** Egy tétel a bevásárlólistán (`ShoppingListItemResponseDto`). */
export interface ShoppingListItem {
  id: number
  ingredientId: number
  ingredientName: string
  quantity: number
  unit: Unit
  /** Kipipálva (megvéve). */
  isChecked: boolean
}

/**
 * Új tétel felvétele (`CreateShoppingListItemRequestDto`).
 * Vagy egy meglévő alapanyag azonosítója, vagy egy név kell; ismeretlen névnél
 * a backend új alapanyagot hoz létre.
 */
export type ShoppingListItemInput = {
  quantity: number
  unit: Unit
} & (
  | { ingredientId: number; ingredientName?: never }
  | { ingredientName: string; ingredientId?: never }
)

/** Meglévő tétel módosítása (`UpdateShoppingListItemRequestDto`). */
export interface ShoppingListItemUpdate {
  quantity: number
  unit: Unit
  isChecked: boolean
}

/**
 * A bevásárlólista adatelérésének szerződése; a mock és a http implementáció is ezt valósítja meg.
 * Felhasználói azonosítót nem kap: mindig a bejelentkezett felhasználó listájával dolgozik.
 */
export interface ShoppingListService {
  /** A lista: előbb a ki nem pipáltak, azon belül felvétel sorrendjében (GET /api/shoppinglist). */
  getItems(): Promise<ShoppingListItem[]>
  /** Új tétel; ismeretlen alapanyagnévnél új alapanyag is létrejön (POST /api/shoppinglist). */
  addItem(input: ShoppingListItemInput): Promise<ShoppingListItem>
  /** Mennyiség, egység és kipipáltság módosítása (PUT /api/shoppinglist/{id}). */
  updateItem(id: number, update: ShoppingListItemUpdate): Promise<ShoppingListItem>
  /** Kipipálás / visszavonás (PATCH /api/shoppinglist/{id}/toggle). */
  toggleItem(id: number): Promise<ShoppingListItem>
  /** Tétel törlése (DELETE /api/shoppinglist/{id}). */
  deleteItem(id: number): Promise<void>
}
