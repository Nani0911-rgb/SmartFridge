/**
 * A bevásárlólista tárolása a mockban – CSAK FEJLESZTÉSHEZ.
 *
 * Külön modul, hogy ne csak a `mockShoppingListService` használhassa: a receptek „hiányzók a
 * listára” funkciója (#4) és a „megvásároltak a hűtőbe” (#5) is ezekkel a függvényekkel ír és olvas.
 * A tárolt rekord az adatbázis-táblát követi (alapanyag-azonosítóval, név nélkül); a válaszba
 * a nevet a `toShoppingListItem` teszi az alapanyagból, mint a backend.
 *
 * Tárolás (localStorage, a `smartfridge:` előtagot a storage modul teszi hozzá):
 * - `shoppingList:<userId>` – a felhasználó tételei
 * - `shoppingList:nextId` – a következő tétel-azonosító (az adatbázis automatikus id-ját utánozza)
 */
import { ApiError } from '@/api/errors'
import { readJson, removeKey, writeJson } from '@/services/storage'
import type { Unit } from '@/types/food'
import type { ShoppingListItem } from '@/types/shopping'
import { findMockIngredientById } from './ingredientStore'
import { INGREDIENT_IDS } from './ingredients'

/** Egy tárolt tétel (a backend `ShoppingListItem` entitása). */
export interface StoredShoppingListItem {
  id: number
  userId: number
  ingredientId: number
  quantity: number
  unit: Unit
  isChecked: boolean
}

const KEY_PREFIX = 'shoppingList:'
const ITEMS_KEY = (userId: number) => `${KEY_PREFIX}${userId}`
const NEXT_ID_KEY = `${KEY_PREFIX}nextId`
/** A teljes localStorage-kulcs mintája (a storage modul előtagjával). */
const FULL_ITEMS_KEY_PATTERN = /^smartfridge:shoppingList:(\d+)$/

const ids = INGREDIENT_IDS

/** Mintatételek egy új felhasználónak (a seed fiók listáján a liszt is szerepel). */
const SAMPLE_ITEMS: Omit<StoredShoppingListItem, 'id' | 'userId'>[] = [
  { ingredientId: ids.liszt, quantity: 1, unit: 'kg', isChecked: false },
  { ingredientId: ids.paradicsom, quantity: 50, unit: 'dkg', isChecked: false },
  { ingredientId: ids.banan, quantity: 1, unit: 'kg', isChecked: false },
  { ingredientId: ids.rizs, quantity: 500, unit: 'g', isChecked: false },
  { ingredientId: ids.napraforgoolaj, quantity: 1, unit: 'l', isChecked: true },
  { ingredientId: ids.joghurt, quantity: 30, unit: 'dkg', isChecked: true },
]

/** Következő szabad tétel-azonosító. */
export function nextShoppingListItemId(): number {
  const id = readJson<number>(NEXT_ID_KEY, 1)
  writeJson(NEXT_ID_KEY, id + 1)
  return id
}

/** A felhasználó tételei tárolási sorrendben; ha még nincs listája, mintatételekkel tölti fel. */
export function loadShoppingList(userId: number): StoredShoppingListItem[] {
  const stored = readJson<StoredShoppingListItem[] | null>(ITEMS_KEY(userId), null)
  if (Array.isArray(stored)) return stored

  const seeded = SAMPLE_ITEMS.map((sample) => ({ ...sample, id: nextShoppingListItemId(), userId }))
  writeJson(ITEMS_KEY(userId), seeded)
  return seeded
}

/** A felhasználó listájának visszaállítása a mintatételekre (a demóadatok visszaállításához). */
export function resetShoppingList(userId: number): StoredShoppingListItem[] {
  removeKey(ITEMS_KEY(userId))
  return loadShoppingList(userId)
}

/** A felhasználó teljes listájának mentése. */
export function saveShoppingList(userId: number, items: StoredShoppingListItem[]): void {
  if (!writeJson(ITEMS_KEY(userId), items)) {
    throw new ApiError('Nem sikerült menteni a változásokat.', 'storage_error')
  }
}

/** Új tétel felvétele a felhasználó listájára (nem kipipálva); a tárolt rekordot adja vissza. */
export function addShoppingListItem(
  userId: number,
  fields: Pick<StoredShoppingListItem, 'ingredientId' | 'quantity' | 'unit'>,
): StoredShoppingListItem {
  const item: StoredShoppingListItem = { id: nextShoppingListItemId(), userId, ...fields, isChecked: false }
  saveShoppingList(userId, [...loadShoppingList(userId), item])
  return item
}

/**
 * A tétel tulajdonosa, bármelyik felhasználó listáján keresve (a backend egy táblában tárolja,
 * és idegen tételre 403-at ad, nem 404-et); null, ha a tétel nem létezik.
 */
export function findShoppingListItemOwner(itemId: number): number | null {
  for (let index = 0; index < localStorage.length; index++) {
    const match = FULL_ITEMS_KEY_PATTERN.exec(localStorage.key(index) ?? '')
    if (!match) continue
    const userId = Number(match[1])
    if (readJson<StoredShoppingListItem[]>(ITEMS_KEY(userId), []).some((item) => item.id === itemId)) {
      return userId
    }
  }
  return null
}

/** A válasz alakja (`ShoppingListItemResponseDto`): az alapanyag nevével. */
export function toShoppingListItem(item: StoredShoppingListItem): ShoppingListItem {
  return {
    id: item.id,
    ingredientId: item.ingredientId,
    ingredientName: findMockIngredientById(item.ingredientId)?.name ?? '',
    quantity: item.quantity,
    unit: item.unit,
    isChecked: item.isChecked,
  }
}
