/**
 * A „Hűtőm” funkció adattípusai.
 *
 * A szerkezet a tervezett adatbázist követi: az alapanyag-törzsadat (`Ingredient`) és a
 * felhasználó hűtőjében lévő tétel (`FoodItem`) külön entitás, mert ugyanaz az alapanyag
 * többször is szerepelhet a hűtőben, eltérő mennyiséggel és lejárati dátummal.
 */

/** Csak dátum, ISO 8601 formátumban: `ÉÉÉÉ-HH-NN` (pl. „2026-12-10”). */
export type IsoDateString = string

/** Dátum és időpont, ISO 8601 formátumban, időzónával (pl. „2026-12-02T09:30:00Z”). */
export type IsoDateTimeString = string

/** A hűtőben lévő tételek mértékegysége, ahogy a felhasználó megadja. */
export type Unit = 'kg' | 'dkg' | 'g' | 'l' | 'dl' | 'cl'

/**
 * Alapmértékegység, amelyre a mennyiségek átválthatók (tömegnél gramm, térfogatnál milliliter).
 * Ehhez viszonyítva van megadva az alapanyag kalóriatartalma is.
 */
export type BaseUnit = 'g' | 'ml'

/** Az alapanyagok kategóriái. */
export type IngredientCategory =
  | 'Zöldség'
  | 'Gyümölcs'
  | 'Hús'
  | 'Tejtermék'
  | 'Pékáru'
  | 'Gabona'
  | 'Ital'
  | 'Egyéb'

/** Alapanyag-törzsadat (pl. „Tej”), minden felhasználó számára közös. */
export interface Ingredient {
  /** Egyedi azonosító (UUID). */
  id: string
  /** Az alapanyag neve, pl. „Tej”. */
  name: string
  /** Az alapanyag kategóriája. */
  category: IngredientCategory
  /** Energiatartalom kcal-ban 100 g vagy 100 ml alapanyagra (a `baseUnit` szerint). */
  caloriesPer100: number
  /** Az alapmértékegység: tömegnél `g`, térfogatnál `ml`. */
  baseUnit: BaseUnit
}

/** Egy konkrét tétel egy felhasználó hűtőjében. */
export interface FoodItem {
  /** Egyedi azonosító (UUID). */
  id: string
  /** A tulajdonos felhasználó azonosítója: mindenki csak a saját hűtőjét látja. */
  userId: string
  /** A hivatkozott alapanyag azonosítója (`Ingredient.id`). */
  ingredientId: string
  /** Mennyiség a megadott mértékegységben (pozitív szám, tört is lehet). */
  quantity: number
  /** A mennyiség mértékegysége. */
  unit: Unit
  /** Lejárati dátum ISO formátumban, pl. „2026-12-10”. */
  expirationDate: IsoDateString
  /** Létrehozás időpontja ISO időbélyegként, pl. „2026-12-02T09:30:00Z”. */
  createdAt: IsoDateTimeString
}

/**
 * Tétel hozzáadásához vagy módosításához küldött adatok.
 * Az azonosítót, a tulajdonost és a létrehozás idejét a backend állítja be.
 */
export type FoodItemInput = Omit<FoodItem, 'id' | 'userId' | 'createdAt'>

/** Részleges módosítás (pl. PATCH kérésnél): csak a megváltozott mezőket kell megadni. */
export type FoodItemUpdate = Partial<FoodItemInput>

/** Hűtőtétel a hozzá tartozó alapanyaggal együtt (megjelenítéshez: név, kategória, kalória). */
export interface FoodItemWithIngredient extends FoodItem {
  /** A tételhez tartozó alapanyag. */
  ingredient: Ingredient
}
