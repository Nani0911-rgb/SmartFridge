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
