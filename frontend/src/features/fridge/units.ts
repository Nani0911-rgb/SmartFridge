/**
 * Mértékegységek és kategóriáik (a backend `UnitConverter`-e szerint).
 * Az űrlap és a mock szolgáltatás is innen dolgozik, hogy a szabályok ne duplikálódjanak.
 */
import type { Unit } from '@/types/food'
import { formatNumber } from '@/utils/number'

export type UnitCategory = 'mass' | 'volume' | 'count'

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

/** Szorzó a kategória alapegységére (g, ml, db), mint a backend `UnitConverter`-ében. */
const UNIT_FACTOR: Record<Unit, number> = {
  kg: 1000,
  dkg: 10,
  g: 1,
  l: 1000,
  dl: 100,
  cl: 10,
  ml: 1,
  db: 1,
}

/** Az összes támogatott mértékegység, kategóriánként csökkenő nagyság szerint. */
export const UNITS = Object.keys(UNIT_CATEGORY) as Unit[]

const CATEGORY_NAME: Record<UnitCategory, string> = {
  mass: 'tömegben',
  volume: 'térfogatban',
  count: 'darabban',
}

export function isUnit(value: string): value is Unit {
  return Object.hasOwn(UNIT_CATEGORY, value)
}

export function getUnitCategory(unit: Unit): UnitCategory {
  return UNIT_CATEGORY[unit]
}

/** Egy kategória mértékegységei, pl. tömeg → kg, dkg, g. */
export function getUnitsInCategory(category: UnitCategory): Unit[] {
  return UNITS.filter((unit) => UNIT_CATEGORY[unit] === category)
}

/** Az adott egységgel azonos kategóriájú (egymásba átváltható) egységek. */
export function getCompatibleUnits(unit: Unit): Unit[] {
  return getUnitsInCategory(UNIT_CATEGORY[unit])
}

/** Az egység kategóriájának alapegysége (tömeg → g, térfogat → ml, darab → db), mint a backend `GetBaseUnit`-ja. */
export function getBaseUnit(unit: Unit): Unit {
  return getCompatibleUnits(unit).find((candidate) => UNIT_FACTOR[candidate] === 1)!
}

export function areUnitsCompatible(a: Unit, b: Unit): boolean {
  return UNIT_CATEGORY[a] === UNIT_CATEGORY[b]
}

/** Hibaüzenet, ha a mértékegység nem illik az alapanyaghoz, pl. „A(z) „Vaj” tömegben (kg, dkg, g) adható meg.” */
export function getUnitMismatchMessage(ingredientName: string, ingredientUnit: Unit): string {
  const category = UNIT_CATEGORY[ingredientUnit]
  return `A(z) „${ingredientName}” ${CATEGORY_NAME[category]} (${getUnitsInCategory(category).join(', ')}) adható meg.`
}

/** A `caloriesPer100` alapja: térfogatnál 100 ml, egyébként (tömeg, darab) 100 g. */
export function getCalorieBase(unit: Unit): '100 ml' | '100 g' {
  return UNIT_CATEGORY[unit] === 'volume' ? '100 ml' : '100 g'
}

/** Mennyiség mértékegységgel, magyar számformátumban, pl. „1,5 kg”. */
export function formatQuantity(quantity: number, unit: Unit): string {
  return `${formatNumber(quantity)} ${unit}`
}

/** Mennyiség a kategória alapegységében (g, ml, db), pl. 1,5 kg → 1500. */
export function toBaseUnit(quantity: number, unit: Unit): number {
  return quantity * UNIT_FACTOR[unit]
}

/** Alapegységben (g, ml, db) megadott mennyiség a megadott egységben, pl. 1500 → 1,5 kg. */
export function fromBaseUnit(baseQuantity: number, unit: Unit): number {
  return baseQuantity / UNIT_FACTOR[unit]
}

/**
 * Szövegként kapott egység (pl. a backend válaszából) a frontend egységeként: szóközök nélkül,
 * kisbetűsítve; a backend által elfogadott `liter` írásmódból `l` lesz. Ismeretlen egységnél null.
 */
export function normalizeUnit(value: string): Unit | null {
  const normalized = value.trim().toLowerCase()
  if (normalized === 'liter') return 'l'
  return isUnit(normalized) ? normalized : null
}

/** Átváltás azonos kategóriájú egységek között, pl. 2 dl → 0,2 l. Eltérő kategóriánál hibát dob. */
export function convertBetween(quantity: number, from: Unit, to: Unit): number {
  if (!areUnitsCompatible(from, to)) {
    throw new Error(`A(z) '${from}' és '${to}' mértékegységek nem átválthatók egymásba.`)
  }
  return fromBaseUnit(toBaseUnit(quantity, from), to)
}
