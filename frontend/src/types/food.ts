/**
 * A „Hűtőm” funkció adattípusai.
 * A backend DTO-it követik (`backend/DTOs/FridgeItemDtos.cs`, `IngredientDtos.cs`), camelCase JSON-nal.
 */
import type { IsoDateString } from './common'

/**
 * Támogatott mértékegységek (a backend `UnitConverter` alapján).
 * Tömeg: kg, dkg, g · Térfogat: l, dl, cl, ml · Darab: db.
 * A backend a `liter` írásmódot is elfogadja, a frontend mindig `l`-t küld.
 */
export type Unit = 'kg' | 'dkg' | 'g' | 'l' | 'dl' | 'cl' | 'ml' | 'db'

/** Alapanyag-törzsadat, minden felhasználó számára közös (`IngredientResponseDto`). */
export interface Ingredient {
  id: number
  /** Az alapanyag neve, pl. „Tej”. */
  name: string
  /** Az alapanyag szokásos mértékegysége, pl. tejnél `ml`, tojásnál `db`. */
  defaultUnit: Unit
  /** Energiatartalom kcal-ban 100 g-ra, illetve 100 ml-re (darabos alapanyagnál is 100 g-ra). */
  caloriesPer100: number
  /**
   * Egy darab tömege grammban – csak darabos (`db`) alapanyagnál van értéke, egyébként null (#12).
   * Darabos tétel kalóriája: darabszám × `gramsPerPiece` / 100 × `caloriesPer100`.
   */
  gramsPerPiece: number | null
}

/** Egy tétel a felhasználó hűtőjében (`FridgeItemResponseDto`). */
export interface FoodItem {
  id: number
  /** Az élelmiszer neve (a backend a tételben is eltárolja). */
  name: string
  /** Mennyiség a megadott mértékegységben (pozitív szám, tört is lehet). */
  quantity: number
  unit: Unit
  /** Lejárati dátum, pl. „2026-12-10”. */
  expirationDate: IsoDateString
  /** Energiatartalom kcal-ban 100 g-ra / 100 ml-re. */
  caloriesPer100: number
  /** A tulajdonos felhasználó azonosítója. */
  userId: number | null
  /** A kapcsolódó alapanyag azonosítója; null, ha a tétel nem tartozik ismert alapanyaghoz. */
  ingredientId: number | null
}

/**
 * Tétel hozzáadásához és módosításához küldött adatok (`FridgeItemRequestDto`).
 * A `userId`-t a backend a bejelentkezési sütiből veszi, ezért itt nincs.
 * Ha az `ingredientId` hiányzik, a backend a név alapján próbálja megtalálni az alapanyagot.
 */
export interface FoodItemInput {
  name: string
  quantity: number
  unit: Unit
  expirationDate: IsoDateString
  caloriesPer100: number
  ingredientId?: number
}

/**
 * A „Hűtőm” adatelérésének szerződése; a mock és a http implementáció is ezt valósítja meg.
 * Felhasználói azonosítót nem kap: mindig a bejelentkezett felhasználó adataival dolgozik
 * (a backend a sütiből, a mock a mock munkamenetből tudja, ki az).
 */
export interface FoodService {
  /** Az összes alapanyag név szerint rendezve (GET /api/ingredients). */
  getIngredients(): Promise<Ingredient[]>
  /** A bejelentkezett felhasználó hűtőjének tartalma (GET /api/fridge). */
  getFoodItems(): Promise<FoodItem[]>
  /** Új tétel (POST /api/fridge). */
  addFoodItem(input: FoodItemInput): Promise<FoodItem>
  /** Tétel módosítása (PUT /api/fridge/{id}). */
  updateFoodItem(id: number, input: FoodItemInput): Promise<FoodItem>
  /** Tétel törlése (DELETE /api/fridge/{id}). */
  deleteFoodItem(id: number): Promise<void>
}
