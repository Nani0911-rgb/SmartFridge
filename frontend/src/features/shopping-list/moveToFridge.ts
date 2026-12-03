/**
 * Megvásárolt termékek áthelyezése a hűtőbe. Erre nincs külön backend-végpont, ezért a meglévő
 * szolgáltatásokból áll össze: tételenként előbb a hűtőbe menti (`addFoodItem`), és csak siker
 * után törli a bevásárlólistáról (`deleteItem`). A szolgáltatásokat paraméterként kapja, így
 * külön tesztelhető.
 */
import { foodService as defaultFoodService } from '@/api/foodService'
import { getErrorMessage } from '@/api/errors'
import { shoppingListService as defaultShoppingListService } from '@/api/shoppingListService'
import { normalizeUnit } from '@/features/fridge/units'
import type { IsoDateString } from '@/types/common'
import type { FoodItem, FoodItemInput, FoodService } from '@/types/food'
import type { ShoppingListItem, ShoppingListService } from '@/types/shopping'

/** Egy áthelyezendő tétel a választott lejárati dátummal. */
export interface MoveToFridgeEntry {
  item: ShoppingListItem
  expirationDate: IsoDateString
}

/**
 * - `moved`: a hűtőbe került és lekerült a listáról;
 * - `failed`: nem került a hűtőbe (a listán maradt);
 * - `left-on-list`: a hűtőbe került, de a listáról nem sikerült törölni (mindkét helyen szerepel).
 */
export type MoveToFridgeResult =
  | { item: ShoppingListItem; status: 'moved'; foodItem: FoodItem }
  | { item: ShoppingListItem; status: 'failed'; error: string }
  | { item: ShoppingListItem; status: 'left-on-list'; foodItem: FoodItem; error: string }

export interface MoveToFridgeOptions {
  foodService?: Pick<FoodService, 'getIngredients' | 'addFoodItem'>
  shoppingListService?: Pick<ShoppingListService, 'deleteItem'>
  /** Minden feldolgozott tétel után hívódik (pl. „2/5 áthelyezve”). */
  onProgress?: (done: number, total: number) => void
}

/** A hűtőtétel adatai a bevásárlólista-tételből; a kalória az alapanyagé (ha nem ismert, 0). */
export function toFoodItemInput(
  entry: MoveToFridgeEntry,
  caloriesByIngredientId: ReadonlyMap<number, number>,
): FoodItemInput {
  const { item, expirationDate } = entry
  return {
    name: item.ingredientName,
    quantity: item.quantity,
    // A backend `liter` írásmódját a hűtő `l`-ként kapja.
    unit: normalizeUnit(item.unit) ?? item.unit,
    expirationDate,
    caloriesPer100: caloriesByIngredientId.get(item.ingredientId) ?? 0,
    ingredientId: item.ingredientId,
  }
}

/**
 * A tételek áthelyezése sorban, egyenként; ha egy elbukik, a többivel folytatja.
 * Az alapanyagok (kalóriák) betöltésének hibáját továbbdobja – ilyenkor még semmi sem változott.
 * @returns tételenként az eredmény, a bemenet sorrendjében
 */
export async function moveToFridge(
  entries: MoveToFridgeEntry[],
  {
    foodService = defaultFoodService,
    shoppingListService = defaultShoppingListService,
    onProgress,
  }: MoveToFridgeOptions = {},
): Promise<MoveToFridgeResult[]> {
  const ingredients = await foodService.getIngredients()
  const caloriesByIngredientId = new Map(ingredients.map((ingredient) => [ingredient.id, ingredient.caloriesPer100]))
  const results: MoveToFridgeResult[] = []

  for (const entry of entries) {
    const { item } = entry
    let foodItem: FoodItem
    try {
      foodItem = await foodService.addFoodItem(toFoodItemInput(entry, caloriesByIngredientId))
    } catch (error) {
      results.push({ item, status: 'failed', error: getErrorMessage(error) })
      onProgress?.(results.length, entries.length)
      continue
    }

    try {
      await shoppingListService.deleteItem(item.id)
      results.push({ item, status: 'moved', foodItem })
    } catch (error) {
      results.push({ item, status: 'left-on-list', foodItem, error: getErrorMessage(error) })
    }
    onProgress?.(results.length, entries.length)
  }

  return results
}
