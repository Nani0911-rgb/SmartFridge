/**
 * A „Hűtőm” adatkezelése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * A backend `FridgeController` és `IngredientsController` viselkedését és magyar hibaüzeneteit
 * szó szerint követi (#26), kis késleltetéssel, mintha API-hívás lenne. A felhasználót – mint a
 * backend a sütiből – a mock munkamenetből veszi (`getMockSessionUserId`).
 *
 * A hűtő végpontjai csak bejelentkezve érhetők el (401), a felhasználó mindig a munkamenetből jön,
 * sosem a kérésből (#10); idegen tétel módosítása/törlése 403. Az alapanyagok listája nyilvános.
 *
 * Mértékegységek (#14): a `liter` és a nagybetűs, szóközös írásmód is érvényes, de a mentett egység
 * mindig egységes (`l`, kisbetű); a tételhez tartozó alapanyag (azonosító vagy név szerint) kategóriájához
 * illenie kell, pl. „A(z) „Vaj” tömegben (kg, dkg, g) adható meg.”.
 *
 * Tudatos eltérés a backendtől: a lejárati dátumot is ellenőrzi („Érvénytelen lejárati dátum.”) –
 * a backendnél ezt a modellkötés (`DateOnly`) végzi, ProblemDetails-válasszal, más szöveggel.
 *
 * Tárolás (localStorage, a `smartfridge:` előtagot a storage modul teszi hozzá):
 * - `smartfridge:foodItems:<userId>` – a felhasználó tételei
 * - `smartfridge:foodItems:nextId` – a következő tétel-azonosító (az adatbázis automatikus id-ját utánozza)
 */
import { ApiError } from '@/api/errors'
import { readJson, removeKey, writeJson } from '@/services/storage'
import { areUnitsCompatible, getUnitMismatchMessage, normalizeUnit } from '@/features/fridge/units'
import type { FoodItem, FoodItemInput, FoodService, Ingredient, Unit } from '@/types/food'
import { FORBIDDEN_ITEM_MESSAGE, INVALID_UNIT_MESSAGE } from './backendMessages'
import { createSampleFoodItems } from './foodItems'
import { getMockIngredients } from './ingredientStore'
import { getMockSessionUserId } from './mockAuthService'

const NETWORK_DELAY_MS = 300

const ITEMS_KEY = (userId: number) => `foodItems:${userId}`
const NEXT_ID_KEY = 'foodItems:nextId'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** A bejelentkezett (mock) felhasználó azonosítója; ha nincs, 401-nek megfelelő hibát dob. */
function requireUserId(): number {
  const userId = getMockSessionUserId()
  if (userId === null) {
    throw new ApiError('Bejelentkezés szükséges.', 'unauthorized', 401)
  }
  return userId
}

/** Következő szabad tétel-azonosító. */
function nextItemId(): number {
  const id = readJson<number>(NEXT_ID_KEY, 1)
  writeJson(NEXT_ID_KEY, id + 1)
  return id
}

/** A felhasználó tételei; ha még nincs adata, mintaadatokkal tölti fel. */
function loadItems(userId: number): FoodItem[] {
  const stored = readJson<FoodItem[] | null>(ITEMS_KEY(userId), null)
  if (Array.isArray(stored)) return stored

  const seeded = createSampleFoodItems(userId, nextItemId)
  writeJson(ITEMS_KEY(userId), seeded)
  return seeded
}

/**
 * A felhasználó mock hűtőtartalma késleltetés nélkül – más mock szolgáltatásoknak
 * (pl. a receptek hűtővel való összevetéséhez), ahogy a backend is közvetlenül az adatbázisból olvas.
 */
export function getMockFoodItems(userId: number): FoodItem[] {
  return loadItems(userId)
}

/** A felhasználó hűtőjének visszaállítása a mintaadatokra (a demóadatok visszaállításához). */
export function resetMockFoodItems(userId: number): FoodItem[] {
  removeKey(ITEMS_KEY(userId))
  return loadItems(userId)
}

function saveItems(userId: number, items: FoodItem[]): void {
  if (!writeJson(ITEMS_KEY(userId), items)) {
    throw new ApiError('Nem sikerült menteni a változásokat.', 'storage_error')
  }
}

/** Az alapanyag megkeresése: azonosító alapján, vagy ennek hiányában név alapján (mint a backend). */
function resolveIngredient(input: FoodItemInput): Ingredient | undefined {
  if (input.ingredientId !== undefined) {
    return getMockIngredients().find((i) => i.id === input.ingredientId)
  }
  const name = input.name.trim().toLowerCase()
  return getMockIngredients().find((i) => i.name.toLowerCase() === name)
}

/**
 * A backend ellenőrzései, ugyanazokkal a magyar hibaüzenetekkel (400-as hibának felel meg).
 * Az egységes alakú (`UnitConverter.Normalize`) mértékegységet adja vissza.
 */
function validateInput(input: FoodItemInput): Unit {
  const fail = (message: string): never => {
    throw new ApiError(message, 'validation', 400)
  }

  if (!input.name?.trim()) fail('Az élelmiszer neve kötelező.')
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    fail('A mennyiségnek nagyobbnak kell lennie 0-nál.')
  }
  const unit = typeof input.unit === 'string' ? normalizeUnit(input.unit) : null
  if (unit === null) return fail(INVALID_UNIT_MESSAGE)
  if (!Number.isFinite(input.caloriesPer100) || input.caloriesPer100 < 0) {
    fail('A kalóriaérték nem lehet negatív.')
  }
  // Eltérés: a backendnél ezt a modellkötés végzi, más (ProblemDetails) üzenettel.
  if (!ISO_DATE_PATTERN.test(input.expirationDate) || Number.isNaN(Date.parse(input.expirationDate))) {
    fail('Érvénytelen lejárati dátum.')
  }
  if (input.ingredientId !== undefined && !getMockIngredients().some((i) => i.id === input.ingredientId)) {
    fail('A megadott alapanyag nem található.')
  }

  // A mértékegység illeszkedjen az alapanyag kategóriájához (a backend `GetIngredientUnitError`-ja).
  const ingredient = resolveIngredient(input)
  if (ingredient && !areUnitsCompatible(unit, ingredient.defaultUnit)) {
    fail(getUnitMismatchMessage(ingredient.name, ingredient.defaultUnit))
  }
  return unit
}

/** Az elmentendő mezők a bemenetből, normalizálva. */
function toStoredFields(input: FoodItemInput, unit: Unit) {
  return {
    name: input.name.trim(),
    quantity: input.quantity,
    unit,
    expirationDate: input.expirationDate,
    caloriesPer100: input.caloriesPer100,
    ingredientId: resolveIngredient(input)?.id ?? null,
  }
}

/** A teljes localStorage-kulcs mintája (a storage modul előtagjával; a `nextId` kulcs nem illeszkedik). */
const FULL_ITEMS_KEY_PATTERN = /^smartfridge:foodItems:(\d+)$/

/** A tétel tulajdonosa, bármelyik felhasználónál keresve (mint a backend az adatbázisban); null, ha nincs. */
function findItemOwner(id: number): number | null {
  for (let index = 0; index < localStorage.length; index++) {
    const match = FULL_ITEMS_KEY_PATTERN.exec(localStorage.key(index) ?? '')
    if (!match) continue
    const userId = Number(match[1])
    const items = readJson<FoodItem[]>(ITEMS_KEY(userId), [])
    if (Array.isArray(items) && items.some((item) => item.id === id)) return userId
  }
  return null
}

/** A saját tétel; nem létezőnél 404, más felhasználóénál 403 (a backend sorrendjében). */
function findOwnItem(items: FoodItem[], id: number): FoodItem {
  const own = items.find((i) => i.id === id)
  if (own) return own
  if (findItemOwner(id) !== null) {
    throw new ApiError(FORBIDDEN_ITEM_MESSAGE, 'forbidden', 403)
  }
  throw new ApiError('A keresett élelmiszer nem található.', 'not_found', 404)
}

export const mockFoodService: FoodService = {
  async getIngredients() {
    await delay()
    return getMockIngredients()
      .map((ingredient) => ({ ...ingredient }))
      .sort((a, b) => a.name.localeCompare(b.name, 'hu'))
  },

  async getFoodItems() {
    await delay()
    const userId = requireUserId()
    return [...loadItems(userId)].sort((a, b) => a.id - b.id)
  },

  async addFoodItem(input) {
    await delay()
    const userId = requireUserId()
    const unit = validateInput(input)

    const items = loadItems(userId)
    const item: FoodItem = { id: nextItemId(), userId, ...toStoredFields(input, unit) }
    saveItems(userId, [...items, item])
    return item
  },

  async updateFoodItem(id, input) {
    await delay()
    const userId = requireUserId()

    const items = loadItems(userId)
    const existing = findOwnItem(items, id)
    const unit = validateInput(input)

    const updated: FoodItem = { ...existing, ...toStoredFields(input, unit) }
    saveItems(
      userId,
      items.map((item) => (item.id === id ? updated : item)),
    )
    return updated
  },

  async deleteFoodItem(id) {
    await delay()
    const userId = requireUserId()

    const items = loadItems(userId)
    findOwnItem(items, id)
    saveItems(
      userId,
      items.filter((item) => item.id !== id),
    )
  },
}
