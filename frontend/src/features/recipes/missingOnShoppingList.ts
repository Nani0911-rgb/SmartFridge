/**
 * A recept hiányzó hozzávalóinak összevetése a bevásárlólistával – tiszta függvények.
 *
 * A „Hiányzók a bevásárlólistára” végpont minden hiányzót a nem kipipált, azonos alapanyagú és
 * azonos egységkategóriájú tételhez ad (különben új tételt vesz fel), és ismételt hívásnál újra
 * hozzáadja a teljes hiányt. Ezért a felület előre jelzi, mi van már fent, és mi fog változni.
 */
import { convertBetween, getUnitCategory, normalizeUnit, toBaseUnit } from '@/features/fridge/units'
import type { Unit } from '@/types/food'
import type { MissingIngredient } from '@/types/recipe'
import type { ShoppingListItem } from '@/types/shopping'

/** Ennél kisebb eltérés nem számít hiánynak (lebegőpontos kerekítés). */
const EPSILON = 1e-9

/**
 * - `on-list`: a listán (nem kipipálva) már legalább a hiányzó mennyiség szerepel;
 * - `partial`: szerepel a listán, de kevesebb – a hiány a meglévő tételhez adódik;
 * - `new`: nincs a listán – új tétel lesz.
 */
export type MissingListStatus = 'on-list' | 'partial' | 'new'

export interface MissingShoppingInfo {
  missing: MissingIngredient
  status: MissingListStatus
  /** A tétel, amelyhez felvételkor a hiány hozzáadódik (`on-list` és `partial` esetén). */
  mergeTarget: ShoppingListItem | null
  /** A `mergeTarget` mennyisége felvétel után, a tétel egységében. */
  quantityAfterAdd: number | null
}

interface MatchingItem {
  item: ShoppingListItem
  unit: Unit
}

/** A nem kipipált, azonos alapanyagú és egységkategóriájú tételek, felvétel (azonosító) sorrendjében. */
function findMatchingItems(missing: MissingIngredient, unit: Unit, items: ShoppingListItem[]): MatchingItem[] {
  const category = getUnitCategory(unit)
  return items
    .filter((item) => !item.isChecked && item.ingredientId === missing.ingredientId)
    .map((item) => ({ item, unit: normalizeUnit(item.unit) }))
    .filter((match): match is MatchingItem => match.unit !== null && getUnitCategory(match.unit) === category)
    .sort((a, b) => a.item.id - b.item.id)
}

/** Minden hiányzó hozzávalóhoz: rajta van-e már a listán, és melyik tételhez adódna hozzá. */
export function getMissingShoppingInfo(
  missingIngredients: MissingIngredient[],
  shoppingList: ShoppingListItem[],
): MissingShoppingInfo[] {
  return missingIngredients.map((missing) => {
    const missingUnit = normalizeUnit(missing.unit)
    const matches = missingUnit ? findMatchingItems(missing, missingUnit, shoppingList) : []
    if (!missingUnit || matches.length === 0) {
      return { missing, status: 'new', mergeTarget: null, quantityAfterAdd: null }
    }

    const onListBase = matches.reduce((sum, match) => sum + toBaseUnit(match.item.quantity, match.unit), 0)
    const target = matches[0]
    return {
      missing,
      status: onListBase >= toBaseUnit(missing.missingQuantity, missingUnit) - EPSILON ? 'on-list' : 'partial',
      mergeTarget: target.item,
      quantityAfterAdd: target.item.quantity + convertBetween(missing.missingQuantity, missingUnit, target.unit),
    }
  })
}

/** A végpont által visszaadott (módosult vagy új) tételek beillesztése a helyben tárolt listába. */
export function mergeShoppingListItems(items: ShoppingListItem[], affected: ShoppingListItem[]): ShoppingListItem[] {
  const affectedById = new Map(affected.map((item) => [item.id, item]))
  const updated = items.map((item) => affectedById.get(item.id) ?? item)
  const existingIds = new Set(items.map((item) => item.id))
  return [...updated, ...affected.filter((item) => !existingIds.has(item.id))]
}
