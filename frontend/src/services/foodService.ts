/**
 * A „Hűtőm” funkció adatkezelése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * A backend `FridgeController` és `IngredientsController` viselkedését és magyar hibaüzeneteit
 * követi. Minden függvény Promise-t ad vissza és kis késleltetéssel válaszol, mintha API-hívás
 * lenne, így a felület később változtatás nélkül átállítható a valódi backendre.
 *
 * Tárolás (localStorage, a `smartfridge:` előtagot a storage modul teszi hozzá):
 * - `smartfridge:foodItems:<userId>` – a felhasználó tételei
 * - `smartfridge:foodItems:nextId` – a következő tétel-azonosító (az adatbázis automatikus id-ját utánozza)
 */
import { ApiError } from '@/api/errors'
import { createSampleFoodItems } from '@/mocks/foodItems'
import { mockIngredients } from '@/mocks/ingredients'
import type { FoodItem, FoodItemInput, Ingredient, Unit } from '@/types/food'
import { readJson, writeJson } from './storage'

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

function requireUserId(userId: number): void {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new ApiError('Bejelentkezés szükséges.', 'unauthorized')
  }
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

/** A backend ellenőrzései, ugyanazokkal a magyar hibaüzenetekkel. */
function validateInput(input: FoodItemInput): void {
  if (!input.name?.trim()) {
    throw new ApiError('Az élelmiszer neve kötelező.', 'validation')
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new ApiError('A mennyiségnek nagyobbnak kell lennie 0-nál.', 'validation')
  }
  if (!isUnit(input.unit)) {
    throw new ApiError(
      `Érvénytelen mértékegység. Engedélyezett: ${ALLOWED_UNITS.join(', ')}.`,
      'validation',
    )
  }
  if (!Number.isFinite(input.caloriesPer100) || input.caloriesPer100 < 0) {
    throw new ApiError('A kalóriaérték nem lehet negatív.', 'validation')
  }
  if (!ISO_DATE_PATTERN.test(input.expirationDate) || Number.isNaN(Date.parse(input.expirationDate))) {
    throw new ApiError('Érvénytelen lejárati dátum.', 'validation')
  }
  if (input.ingredientId !== undefined && !mockIngredients.some((i) => i.id === input.ingredientId)) {
    throw new ApiError('A megadott alapanyag nem található.', 'validation')
  }

  // Frontend-oldali többlet-ellenőrzés: a mértékegység illeszkedjen az alapanyaghoz
  // (a backend ezt jelenleg nem vizsgálja, de a kalória- és hiányszámítás csak így helyes).
  const ingredient = resolveIngredient(input)
  if (ingredient && UNIT_CATEGORY[input.unit] !== UNIT_CATEGORY[ingredient.defaultUnit]) {
    throw new ApiError(
      `A(z) „${ingredient.name}” ${CATEGORY_HINT[UNIT_CATEGORY[ingredient.defaultUnit]]} adható meg.`,
      'validation',
    )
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
    throw new ApiError('A keresett élelmiszer nem található.', 'not_found')
  }
  return item
}

/** Az összes alapanyag név szerint rendezve (GET /api/ingredients). */
export async function getIngredients(): Promise<Ingredient[]> {
  await delay()
  return mockIngredients
    .map((ingredient) => ({ ...ingredient }))
    .sort((a, b) => a.name.localeCompare(b.name, 'hu'))
}

/** A felhasználó hűtőjének tartalma azonosító szerint rendezve (GET /api/fridge). */
export async function getFoodItems(userId: number): Promise<FoodItem[]> {
  await delay()
  requireUserId(userId)
  return [...loadItems(userId)].sort((a, b) => a.id - b.id)
}

/** Új tétel felvétele (POST /api/fridge). */
export async function addFoodItem(userId: number, input: FoodItemInput): Promise<FoodItem> {
  await delay()
  requireUserId(userId)
  validateInput(input)

  const items = loadItems(userId)
  const item: FoodItem = { id: nextItemId(), userId, ...toStoredFields(input) }
  saveItems(userId, [...items, item])
  return item
}

/** Meglévő tétel módosítása (PUT /api/fridge/{id}); az azonosító és a tulajdonos nem változik. */
export async function updateFoodItem(
  userId: number,
  id: number,
  input: FoodItemInput,
): Promise<FoodItem> {
  await delay()
  requireUserId(userId)

  const items = loadItems(userId)
  const existing = findOwnItem(items, userId, id)
  validateInput(input)

  const updated: FoodItem = { ...existing, ...toStoredFields(input) }
  saveItems(
    userId,
    items.map((item) => (item.id === id ? updated : item)),
  )
  return updated
}

/** Tétel törlése (DELETE /api/fridge/{id}). */
export async function deleteFoodItem(userId: number, id: number): Promise<void> {
  await delay()
  requireUserId(userId)

  const items = loadItems(userId)
  findOwnItem(items, userId, id)
  saveItems(
    userId,
    items.filter((item) => item.id !== id),
  )
}
