/**
 * A bevásárlólista adatkezelése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * A backend `ShoppingListController` viselkedését pontosan követi:
 * - minden végponthoz bejelentkezés kell (401);
 * - lista: előbb a ki nem pipáltak, azon belül azonosító szerint;
 * - felvétel: előbb a mennyiséget és az egységet ellenőrzi, utána az alapanyagot – azonosító
 *   (ha nincs ilyen: 400), vagy név (kis- és nagybetűtől függetlenül; ismeretlen névnél új
 *   alapanyag jön létre `g` egységgel és 0 kcal-val); az egységet kisbetűsítve tárolja;
 * - módosítás, kipipálás, törlés: nem létező tételnél 404, más felhasználó tételénél 403,
 *   a módosítás validációja csak ezek után jön;
 * - ugyanazokkal a magyar hibaüzenetekkel.
 * A tárolás a `shoppingListStore`-ban van, hogy más mock szolgáltatások is használhassák.
 */
import { ApiError } from '@/api/errors'
import { isUnit } from '@/features/fridge/units'
import type { Ingredient, Unit } from '@/types/food'
import type { ShoppingListService } from '@/types/shopping'
import { createMockIngredient, findMockIngredientById, findMockIngredientByName } from './ingredientStore'
import { getMockSessionUserId } from './mockAuthService'
import {
  addShoppingListItem,
  findShoppingListItemOwner,
  loadShoppingList,
  saveShoppingList,
  toShoppingListItem,
  type StoredShoppingListItem,
} from './shoppingListStore'

const NETWORK_DELAY_MS = 300

/** A backend `UnitConverter.InvalidUnitMessage`-e (a backend a `liter` írásmódot is elfogadja). */
export const INVALID_UNIT_MESSAGE = 'Érvénytelen mértékegység. Engedélyezett: kg, dkg, g, liter, l, dl, cl, ml, db.'

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const badRequest = (message: string) => new ApiError(message, 'validation', 400)

function requireUserId(): number {
  const userId = getMockSessionUserId()
  if (userId === null) {
    throw new ApiError('Bejelentkezés szükséges.', 'unauthorized', 401)
  }
  return userId
}

/** A backend egységnormalizálása: szóközök nélkül, kisbetűsítve; a `liter` is érvényes. */
function normalizeUnit(unit: unknown): Unit | null {
  if (typeof unit !== 'string') return null
  const normalized = unit.trim().toLowerCase()
  // A `liter`-t a backend változatlanul eltárolja; a frontend maga mindig `l`-t küld.
  return isUnit(normalized) || normalized === 'liter' ? (normalized as Unit) : null
}

/** `ValidateQuantityAndUnit`: a normalizált egységet adja, vagy 400-as hibát dob. */
function validateQuantityAndUnit(quantity: unknown, unit: unknown): Unit {
  // A backend `double`-ként kapja: a hiányzó mennyiség 0, ami szintén hibás.
  if (typeof quantity !== 'number' || !(quantity > 0)) {
    throw badRequest('A mennyiségnek nagyobbnak kell lennie 0-nál.')
  }
  const normalized = normalizeUnit(unit)
  if (normalized === null) throw badRequest(INVALID_UNIT_MESSAGE)
  return normalized
}

/** A saját tétel a listán; nem létezőnél 404, más felhasználóénál 403. */
function findOwnItem(userId: number, id: number): { items: StoredShoppingListItem[]; item: StoredShoppingListItem } {
  const owner = findShoppingListItemOwner(id)
  if (owner === null) {
    throw new ApiError('A keresett bevásárlólista-tétel nem található.', 'not_found', 404)
  }
  if (owner !== userId) {
    throw new ApiError('Nincs jogosultságod ehhez a tételhez.', 'forbidden', 403)
  }
  const items = loadShoppingList(userId)
  return { items, item: items.find((i) => i.id === id)! }
}

function replaceItem(userId: number, items: StoredShoppingListItem[], updated: StoredShoppingListItem) {
  saveShoppingList(
    userId,
    items.map((item) => (item.id === updated.id ? updated : item)),
  )
}

export const mockShoppingListService: ShoppingListService = {
  async getItems() {
    await delay()
    const userId = requireUserId()
    return [...loadShoppingList(userId)]
      .sort((a, b) => Number(a.isChecked) - Number(b.isChecked) || a.id - b.id)
      .map(toShoppingListItem)
  },

  async addItem(input) {
    await delay()
    const userId = requireUserId()
    const unit = validateQuantityAndUnit(input.quantity, input.unit)

    let ingredient: Ingredient | undefined
    if (input.ingredientId !== undefined && input.ingredientId !== null) {
      ingredient = findMockIngredientById(input.ingredientId)
      if (!ingredient) throw badRequest('A megadott alapanyag nem található.')
    } else if (typeof input.ingredientName === 'string' && input.ingredientName.trim() !== '') {
      ingredient = findMockIngredientByName(input.ingredientName) ?? createMockIngredient(input.ingredientName)
    } else {
      throw badRequest('Az alapanyag azonosítója vagy neve kötelező.')
    }

    const item = addShoppingListItem(userId, { ingredientId: ingredient.id, quantity: input.quantity, unit })
    return toShoppingListItem(item)
  },

  async updateItem(id, update) {
    await delay()
    const userId = requireUserId()
    const { items, item } = findOwnItem(userId, id)
    const unit = validateQuantityAndUnit(update.quantity, update.unit)

    const updated: StoredShoppingListItem = {
      ...item,
      quantity: update.quantity,
      unit,
      // A backend `bool`-ként kapja: a hiányzó érték hamis.
      isChecked: update.isChecked === true,
    }
    replaceItem(userId, items, updated)
    return toShoppingListItem(updated)
  },

  async toggleItem(id) {
    await delay()
    const userId = requireUserId()
    const { items, item } = findOwnItem(userId, id)

    const updated = { ...item, isChecked: !item.isChecked }
    replaceItem(userId, items, updated)
    return toShoppingListItem(updated)
  },

  async deleteItem(id) {
    await delay()
    const userId = requireUserId()
    const { items } = findOwnItem(userId, id)
    saveShoppingList(
      userId,
      items.filter((item) => item.id !== id),
    )
  },
}
