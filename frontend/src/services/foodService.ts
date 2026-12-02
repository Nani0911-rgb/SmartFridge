/**
 * A „Hűtőm” funkció adatkezelése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * Minden függvény Promise-t ad vissza és kis késleltetéssel válaszol, mintha API-hívás lenne,
 * így a felület később változtatás nélkül átállítható a valódi backendre.
 * Az adatok felhasználónként külön kulcson élnek a localStorage-ban: `smartfridge:foodItems:<userId>`.
 */
import { ApiError } from '@/api/errors'
import { mockIngredients } from '@/mocks/ingredients'
import { createSampleFoodItems } from '@/mocks/foodItems'
import type { BaseUnit, FoodItem, FoodItemInput, Ingredient, Unit } from '@/types/food'
import { readJson, writeJson } from './storage'

const NETWORK_DELAY_MS = 300

/** Melyik mértékegység melyik alapegységhez tartozik (tömeg vagy térfogat). */
const UNIT_BASE: Record<Unit, BaseUnit> = {
  kg: 'g',
  dkg: 'g',
  g: 'g',
  l: 'ml',
  dl: 'ml',
  cl: 'ml',
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const storageKey = (userId: string) => `foodItems:${userId}`

function requireUserId(userId: string): void {
  if (!userId) {
    throw new ApiError('Nincs bejelentkezett felhasználó.', 'unauthorized')
  }
}

/** A felhasználó tételei; ha még nincs adata, mintaadatokkal tölti fel. */
function loadItems(userId: string): FoodItem[] {
  const stored = readJson<FoodItem[] | null>(storageKey(userId), null)
  if (Array.isArray(stored)) return stored

  const seeded = createSampleFoodItems(userId)
  writeJson(storageKey(userId), seeded)
  return seeded
}

function saveItems(userId: string, items: FoodItem[]): void {
  if (!writeJson(storageKey(userId), items)) {
    throw new ApiError('Nem sikerült menteni a változásokat.', 'storage_error')
  }
}

/** A backend által is elvégzendő ellenőrzések, magyar hibaüzenettel. */
function validateInput(input: FoodItemInput): void {
  const ingredient = mockIngredients.find((i) => i.id === input.ingredientId)
  if (!ingredient) {
    throw new ApiError('Ismeretlen alapanyag.', 'invalid_ingredient')
  }
  if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
    throw new ApiError('A mennyiségnek pozitív számnak kell lennie.', 'invalid_quantity')
  }
  if (!(input.unit in UNIT_BASE)) {
    throw new ApiError('Ismeretlen mértékegység.', 'invalid_unit')
  }
  if (UNIT_BASE[input.unit] !== ingredient.baseUnit) {
    throw new ApiError(
      ingredient.baseUnit === 'g'
        ? `A(z) „${ingredient.name}” tömegben adható meg (kg, dkg, g).`
        : `A(z) „${ingredient.name}” térfogatban adható meg (l, dl, cl).`,
      'unit_mismatch',
    )
  }
  if (!ISO_DATE_PATTERN.test(input.expirationDate) || Number.isNaN(Date.parse(input.expirationDate))) {
    throw new ApiError('Érvénytelen lejárati dátum.', 'invalid_date')
  }
}

/** Csak a FoodItemInput mezőit veszi át (a felesleges mezőket eldobja). */
const pickInput = ({ ingredientId, quantity, unit, expirationDate }: FoodItemInput): FoodItemInput => ({
  ingredientId,
  quantity,
  unit,
  expirationDate,
})

/** Az összes alapanyag (törzsadat). */
export async function getIngredients(): Promise<Ingredient[]> {
  await delay()
  return mockIngredients.map((ingredient) => ({ ...ingredient }))
}

/** A felhasználó hűtőjének tartalma. */
export async function getFoodItems(userId: string): Promise<FoodItem[]> {
  await delay()
  requireUserId(userId)
  return loadItems(userId)
}

/** Új tétel felvétele; az azonosítót és a létrehozás idejét a szolgáltatás állítja be. */
export async function addFoodItem(userId: string, input: FoodItemInput): Promise<FoodItem> {
  await delay()
  requireUserId(userId)
  validateInput(input)

  const item: FoodItem = {
    ...pickInput(input),
    id: crypto.randomUUID(),
    userId,
    createdAt: new Date().toISOString(),
  }
  saveItems(userId, [...loadItems(userId), item])
  return item
}

/** Meglévő tétel módosítása (az azonosító, a tulajdonos és a létrehozás ideje nem változik). */
export async function updateFoodItem(
  userId: string,
  id: string,
  input: FoodItemInput,
): Promise<FoodItem> {
  await delay()
  requireUserId(userId)
  validateInput(input)

  const items = loadItems(userId)
  const existing = items.find((item) => item.id === id && item.userId === userId)
  if (!existing) {
    throw new ApiError('A módosítani kívánt élelmiszer nem található.', 'not_found')
  }

  const updated: FoodItem = { ...existing, ...pickInput(input) }
  saveItems(
    userId,
    items.map((item) => (item.id === id ? updated : item)),
  )
  return updated
}

/** Tétel törlése a felhasználó hűtőjéből. */
export async function deleteFoodItem(userId: string, id: string): Promise<void> {
  await delay()
  requireUserId(userId)

  const items = loadItems(userId)
  if (!items.some((item) => item.id === id && item.userId === userId)) {
    throw new ApiError('A törölni kívánt élelmiszer nem található.', 'not_found')
  }
  saveItems(
    userId,
    items.filter((item) => item.id !== id),
  )
}
