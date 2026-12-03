/**
 * Alapanyag-törzsadatok a mockban – CSAK FEJLESZTÉSHEZ.
 *
 * A beépített mintaalapanyagok (`ingredients.ts`) mellett a mock szolgáltatások által
 * létrehozott alapanyagok is ide kerülnek (pl. a bevásárlólistára ismeretlen névvel felvett
 * tétel – a backend ilyenkor új alapanyagot hoz létre). Az alapanyagok – mint az adatbázisban –
 * minden felhasználó számára közösek.
 *
 * Tárolás (localStorage, a `smartfridge:` előtagot a storage modul teszi hozzá):
 * - `ingredients:custom` – a létrehozott alapanyagok
 */
import { readJson, writeJson } from '@/services/storage'
import type { Ingredient, Unit } from '@/types/food'
import { mockIngredients } from './ingredients'

const CUSTOM_KEY = 'ingredients:custom'

function loadCustomIngredients(): Ingredient[] {
  const stored = readJson<Ingredient[] | null>(CUSTOM_KEY, null)
  return Array.isArray(stored) ? stored : []
}

/** Az összes alapanyag: a beépítettek és a létrehozottak. */
export function getMockIngredients(): Ingredient[] {
  return [...mockIngredients, ...loadCustomIngredients()]
}

export function findMockIngredientById(id: number): Ingredient | undefined {
  return getMockIngredients().find((ingredient) => ingredient.id === id)
}

/** Név szerinti keresés, kis- és nagybetűtől és szélső szóközöktől függetlenül (mint a backend). */
export function findMockIngredientByName(name: string): Ingredient | undefined {
  const normalized = name.trim().toLowerCase()
  return getMockIngredients().find((ingredient) => ingredient.name.toLowerCase() === normalized)
}

/**
 * Új alapanyag a backend `ShoppingListController` szabályai szerint: a név szóközök nélkül, az
 * alapértelmezett egység a kért egység kategóriájának alapegysége (tömeg → g, térfogat → ml,
 * darab → db, #14), a kalória 0, a darabtömeg ismeretlen (null – a backend ilyenkor sem kér darabtömeget).
 */
export function createMockIngredient(name: string, defaultUnit: Unit): Ingredient {
  const all = getMockIngredients()
  const ingredient: Ingredient = {
    id: Math.max(0, ...all.map((i) => i.id)) + 1,
    name: name.trim(),
    defaultUnit,
    caloriesPer100: 0,
    gramsPerPiece: null,
  }
  writeJson(CUSTOM_KEY, [...loadCustomIngredients(), ingredient])
  return ingredient
}
