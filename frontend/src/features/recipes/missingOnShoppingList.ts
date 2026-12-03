/**
 * A recept hiányzó hozzávalóinak összevetése a bevásárlólistával – tiszta függvények.
 *
 * A „Hiányzók a bevásárlólistára” végpont (a #27 javítása, PR #33 óta) a nem kipipált, azonos
 * alapanyagú és azonos egységkategóriájú tételek mennyiségét levonja a hiányzóból, és csak a
 * különbséget adja az első ilyen tételhez (4 tizedesre kerekítve); ha nincs különbség, nem változtat.
 * Ilyen tétel nélkül új tételt vesz fel. A felület ezt előre, pontosan megmutatja.
 */
import { fromBaseUnit, getUnitCategory, normalizeUnit, toBaseUnit } from '@/features/fridge/units'
import type { Unit } from '@/types/food'
import type { MissingIngredient } from '@/types/recipe'
import type { ShoppingListItem } from '@/types/shopping'

/** Ennél kisebb eltérés nem számít hiánynak (lebegőpontos kerekítés). */
const EPSILON = 1e-9

/**
 * - `on-list`: a listán (nem kipipálva) már legalább a hiányzó mennyiség szerepel – nem változik;
 * - `partial`: szerepel a listán, de kevesebb – a különbség a meglévő (első) tételhez adódik;
 * - `new`: nincs a listán – új tétel lesz a teljes hiányzó mennyiséggel.
 */
export type MissingListStatus = 'on-list' | 'partial' | 'new'

export interface MissingShoppingInfo {
  missing: MissingIngredient
  status: MissingListStatus
  /** Az első egyező listatétel (`on-list` és `partial` esetén); `partial`-nál ez nő. */
  mergeTarget: ShoppingListItem | null
  /** A listán már fent lévő összes mennyiség a `mergeTarget` egységében (`new` esetén 0). */
  onListQuantity: number
  /** `partial`: a `mergeTarget`-hez adódó különbség a tétel egységében; egyébként null. */
  addedQuantity: number | null
  /** `partial`: a `mergeTarget` mennyisége felvétel után, a tétel egységében; egyébként null. */
  quantityAfterAdd: number | null
}

/** A backend kerekítése (`Math.Round(…, 4)`). */
const round4 = (value: number) => Math.round(value * 10_000) / 10_000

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
      return { missing, status: 'new', mergeTarget: null, onListQuantity: 0, addedQuantity: null, quantityAfterAdd: null }
    }

    const onListBase = matches.reduce((sum, match) => sum + toBaseUnit(match.item.quantity, match.unit), 0)
    const differenceBase = toBaseUnit(missing.missingQuantity, missingUnit) - onListBase
    const target = matches[0]
    const onListQuantity = round4(fromBaseUnit(onListBase, target.unit))
    if (differenceBase <= EPSILON) {
      return { missing, status: 'on-list', mergeTarget: target.item, onListQuantity, addedQuantity: null, quantityAfterAdd: null }
    }

    const addedQuantity = fromBaseUnit(differenceBase, target.unit)
    return {
      missing,
      status: 'partial',
      mergeTarget: target.item,
      onListQuantity,
      addedQuantity: round4(addedQuantity),
      quantityAfterAdd: round4(target.item.quantity + addedQuantity),
    }
  })
}

/**
 * Visszajelzés a felvétel után: hány új tétel került fel, és hány meglévőnek nőtt a mennyisége
 * (a meglévőket a felvétel előtti egyező tételekből ismerjük fel). Üres válasznál: minden fent volt.
 */
export function describeAddResult(affected: ShoppingListItem[], missingInfo: MissingShoppingInfo[]): string {
  if (affected.length === 0) return 'Minden hiányzó hozzávaló már a bevásárlólistán van.'

  const existingIds = new Set(missingInfo.flatMap((info) => (info.mergeTarget ? [info.mergeTarget.id] : [])))
  const increased = affected.filter((item) => existingIds.has(item.id)).length
  const added = affected.length - increased
  const parts = [
    added > 0 && `${added} új tétel felkerült a bevásárlólistára`,
    increased > 0 && `${increased} tétel mennyisége nőtt${added > 0 ? '' : ' a bevásárlólistán'}`,
  ].filter(Boolean)
  return `${parts.join(', ')}.`
}

/** A végpont által visszaadott (módosult vagy új) tételek beillesztése a helyben tárolt listába. */
export function mergeShoppingListItems(items: ShoppingListItem[], affected: ShoppingListItem[]): ShoppingListItem[] {
  const affectedById = new Map(affected.map((item) => [item.id, item]))
  const updated = items.map((item) => affectedById.get(item.id) ?? item)
  const existingIds = new Set(items.map((item) => item.id))
  return [...updated, ...affected.filter((item) => !existingIds.has(item.id))]
}
