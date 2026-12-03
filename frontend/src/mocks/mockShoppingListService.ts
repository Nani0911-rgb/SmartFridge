/**
 * A bevásárlólista adatkezelése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * A backend `ShoppingListController` viselkedését pontosan követi:
 * - minden végponthoz bejelentkezés kell (401);
 * - lista: előbb a ki nem pipáltak, azon belül azonosító szerint;
 * - felvétel: előbb a mennyiséget és az egységet ellenőrzi, utána az alapanyagot – azonosító
 *   (ha nincs ilyen: 400), vagy név (kis- és nagybetűtől függetlenül; ismeretlen névnél új
 *   alapanyag jön létre a kért egység kategóriájának alapegységével – g, ml vagy db – és 0 kcal-val);
 * - a meglévő alapanyaghoz az egység kategóriájának illenie kell (felvételnél és módosításnál is,
 *   pl. „A(z) „Tojás” darabban (db) adható meg.”, #14);
 * - az egységet egységes alakban tárolja: szóközök nélkül, kisbetűvel, a `liter`-t `l`-ként;
 * - módosítás, kipipálás, törlés: nem létező tételnél 404, más felhasználó tételénél 403,
 *   a módosítás validációja csak ezek után jön;
 * - ugyanazokkal a magyar hibaüzenetekkel.
 * A tárolás a `shoppingListStore`-ban van, hogy más mock szolgáltatások is használhassák.
 */
import { ApiError } from '@/api/errors'
import { areUnitsCompatible, getBaseUnit, getUnitMismatchMessage, normalizeUnit } from '@/features/fridge/units'
import type { Ingredient, Unit } from '@/types/food'
import type { ShoppingListService } from '@/types/shopping'
import { FORBIDDEN_ITEM_MESSAGE, INVALID_UNIT_MESSAGE } from './backendMessages'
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


const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const badRequest = (message: string) => new ApiError(message, 'validation', 400)

function requireUserId(): number {
  const userId = getMockSessionUserId()
  if (userId === null) {
    throw new ApiError('Bejelentkezés szükséges.', 'unauthorized', 401)
  }
  return userId
}

/** `ValidateQuantityAndUnit`: a normalizált egységet adja, vagy 400-as hibát dob. */
function validateQuantityAndUnit(quantity: unknown, unit: unknown): Unit {
  // A backend `double`-ként kapja: a hiányzó mennyiség 0, ami szintén hibás.
  if (typeof quantity !== 'number' || !(quantity > 0)) {
    throw badRequest('A mennyiségnek nagyobbnak kell lennie 0-nál.')
  }
  // A backend `UnitConverter.Normalize`-a: szóközök nélkül, kisbetűvel, a `liter` `l`-ként.
  const normalized = typeof unit === 'string' ? normalizeUnit(unit) : null
  if (normalized === null) throw badRequest(INVALID_UNIT_MESSAGE)
  return normalized
}

/** A backend `GetIngredientUnitError`-ja: az egység kategóriája illeszkedjen az alapanyagéhoz. */
function checkIngredientUnit(unit: Unit, ingredient: Ingredient): void {
  if (!areUnitsCompatible(unit, ingredient.defaultUnit)) {
    throw badRequest(getUnitMismatchMessage(ingredient.name, ingredient.defaultUnit))
  }
}

/** A saját tétel a listán; nem létezőnél 404, más felhasználóénál 403. */
function findOwnItem(userId: number, id: number): { items: StoredShoppingListItem[]; item: StoredShoppingListItem } {
  const owner = findShoppingListItemOwner(id)
  if (owner === null) {
    throw new ApiError('A keresett bevásárlólista-tétel nem található.', 'not_found', 404)
  }
  if (owner !== userId) {
    throw new ApiError(FORBIDDEN_ITEM_MESSAGE, 'forbidden', 403)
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
      checkIngredientUnit(unit, ingredient)
    } else if (typeof input.ingredientName === 'string' && input.ingredientName.trim() !== '') {
      ingredient = findMockIngredientByName(input.ingredientName)
      if (ingredient) checkIngredientUnit(unit, ingredient)
      else ingredient = createMockIngredient(input.ingredientName, getBaseUnit(unit))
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
    const ingredient = findMockIngredientById(item.ingredientId)
    if (ingredient) checkIngredientUnit(unit, ingredient)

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
