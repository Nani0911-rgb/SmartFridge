/**
 * A „Hűtőm” adatkezelése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * A backend `FridgeController` és `IngredientsController` viselkedését és magyar hibaüzeneteit
 * követi, kis késleltetéssel, mintha API-hívás lenne. A felhasználót – mint a backend a sütiből –
 * a mock munkamenetből veszi (`getMockSessionUserId`).
 *
 * Tárolás (localStorage, a `smartfridge:` előtagot a storage modul teszi hozzá):
 * - `smartfridge:foodItems:<userId>` – a felhasználó tételei
 * - `smartfridge:foodItems:nextId` – a következő tétel-azonosító (az adatbázis automatikus id-ját utánozza)
 */
import { ApiError } from '@/api/errors'
import { readJson, writeJson } from '@/services/storage'
import type { FoodItem, FoodItemInput, FoodService, Ingredient, Unit } from '@/types/food'
import { createSampleFoodItems } from './foodItems'
import { mockIngredients } from './ingredients'
import { getMockSessionUserId } from './mockAuthService'

const NETWORK_DELAY_MS = 300

const ITEMS_KEY = (userId: number) => `foodItems:${userId}`
const NEXT_ID_KEY = 'foodItems:nextId'

/** Mértékegység-kategóriák a backend `UnitConverter`-e szerint. */
type UnitCategory = 'mass' | 'volume' | 'count'

const UNIT_CATEGORY: Record<Unit, UnitCategory> = {
  kg: 'mass',
  dkg: 'mass',
  g: 'mass',
  l: 'volume',
  dl: 'volume',
  cl: 'volume',
  ml: 'volume',
  db: 'count',
}

const CATEGORY_HINT: Record<UnitCategory, string> = {
  mass: 'tömegben (kg, dkg, g)',
  volume: 'térfogatban (l, dl, cl, ml)',
  count: 'darabban (db)',
}

const ALLOWED_UNITS = Object.keys(UNIT_CATEGORY) as Unit[]

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function isUnit(value: string): value is Unit {
  return value in UNIT_CATEGORY
}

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

function saveItems(userId: number, items: FoodItem[]): void {
  if (!writeJson(ITEMS_KEY(userId), items)) {
    throw new ApiError('Nem sikerült menteni a változásokat.', 'storage_error')
  }
}

/** Az alapanyag megkeresése: azonosító alapján, vagy ennek hiányában név alapján (mint a backend). */
function resolveIngredient(input: FoodItemInput): Ingredient | undefined {
  if (input.ingredientId !== undefined) {
    return mockIngredients.find((i) => i.id === input.ingredientId)
  }
  const name = input.name.trim().toLowerCase()
  return mockIngredients.find((i) => i.name.toLowerCase() === name)
}

/** A backend ellenőrzései, ugyanazokkal a magyar hibaüzenetekkel (400-as hibának felel meg). */
function validateInput(input: FoodItemInput): void {
  const fail = (message: string): never => {
    throw new ApiError(message, 'validation', 400)
  }

  if (!input.name?.trim()) fail('Az élelmiszer neve kötelező.')
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    fail('A mennyiségnek nagyobbnak kell lennie 0-nál.')
  }
  if (!isUnit(input.unit)) {
    fail(`Érvénytelen mértékegység. Engedélyezett: ${ALLOWED_UNITS.join(', ')}.`)
  }
  if (!Number.isFinite(input.caloriesPer100) || input.caloriesPer100 < 0) {
    fail('A kalóriaérték nem lehet negatív.')
  }
  if (!ISO_DATE_PATTERN.test(input.expirationDate) || Number.isNaN(Date.parse(input.expirationDate))) {
    fail('Érvénytelen lejárati dátum.')
  }
  if (input.ingredientId !== undefined && !mockIngredients.some((i) => i.id === input.ingredientId)) {
    fail('A megadott alapanyag nem található.')
  }

  // Frontend-oldali többlet-ellenőrzés: a mértékegység illeszkedjen az alapanyaghoz
  // (a backend ezt jelenleg nem vizsgálja, de a kalória- és hiányszámítás csak így helyes).
  const ingredient = resolveIngredient(input)
  if (ingredient && UNIT_CATEGORY[input.unit] !== UNIT_CATEGORY[ingredient.defaultUnit]) {
    fail(`A(z) „${ingredient.name}” ${CATEGORY_HINT[UNIT_CATEGORY[ingredient.defaultUnit]]} adható meg.`)
  }
}

/** Az elmentendő mezők a bemenetből, normalizálva. */
function toStoredFields(input: FoodItemInput) {
  return {
    name: input.name.trim(),
    quantity: input.quantity,
    unit: input.unit,
    expirationDate: input.expirationDate,
    caloriesPer100: input.caloriesPer100,
    ingredientId: resolveIngredient(input)?.id ?? null,
  }
}

function findOwnItem(items: FoodItem[], userId: number, id: number): FoodItem {
  const item = items.find((i) => i.id === id && i.userId === userId)
  if (!item) {
    throw new ApiError('A keresett élelmiszer nem található.', 'not_found', 404)
  }
  return item
}

export const mockFoodService: FoodService = {
  async getIngredients() {
    await delay()
    return mockIngredients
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
    validateInput(input)

    const items = loadItems(userId)
    const item: FoodItem = { id: nextItemId(), userId, ...toStoredFields(input) }
    saveItems(userId, [...items, item])
    return item
  },

  async updateFoodItem(id, input) {
    await delay()
    const userId = requireUserId()

    const items = loadItems(userId)
    const existing = findOwnItem(items, userId, id)
    validateInput(input)

    const updated: FoodItem = { ...existing, ...toStoredFields(input) }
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
    findOwnItem(items, userId, id)
    saveItems(
      userId,
      items.filter((item) => item.id !== id),
    )
  },
}
