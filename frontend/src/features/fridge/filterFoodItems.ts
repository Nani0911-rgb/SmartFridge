/**
 * A Hűtőm lista keresése, állapot szerinti szűrése és rendezése – tiszta függvények,
 * valamint az URL query paraméterekkel (`?q=…&status=…&sort=…`) való oda-vissza alakítás.
 */
import type { FoodItem } from '@/types/food'
import { getDaysUntilExpiration, getExpirationStatus, type ExpirationStatus } from './expiration'

export type StatusFilter = 'all' | ExpirationStatus
export type SortOrder = 'expiration' | 'name' | 'added'

export interface FridgeFilters {
  /** Keresett szöveg (név szerint). */
  query: string
  status: StatusFilter
  sort: SortOrder
}

export const STATUS_FILTERS: readonly StatusFilter[] = ['all', 'expired', 'soon', 'ok']
export const SORT_ORDERS: readonly SortOrder[] = ['expiration', 'name', 'added']

export const DEFAULT_FILTERS: FridgeFilters = { query: '', status: 'all', sort: 'expiration' }

/** Kis- és nagybetűtől, valamint ékezettől független összehasonlításhoz: „Tojás” → „tojas”. */
export function normalizeSearchText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('hu').trim()
}

/** Igaz, ha a tétel neve tartalmazza a keresett szöveget (üres keresésnél mindig igaz). */
export function matchesQuery(item: FoodItem, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query)
  return normalizedQuery === '' || normalizeSearchText(item.name).includes(normalizedQuery)
}

function statusOf(item: FoodItem, today: Date): ExpirationStatus {
  return getExpirationStatus(getDaysUntilExpiration(item.expirationDate, today))
}

/** Tételek száma állapotonként (a `all` az összes). */
export function countByStatus(items: FoodItem[], today: Date = new Date()): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { all: items.length, expired: 0, soon: 0, ok: 0 }
  for (const item of items) counts[statusOf(item, today)]++
  return counts
}

const byExpiration = (a: FoodItem, b: FoodItem) => a.expirationDate.localeCompare(b.expirationDate)
const byName = (a: FoodItem, b: FoodItem) => a.name.localeCompare(b.name, 'hu')

const comparators: Record<SortOrder, (a: FoodItem, b: FoodItem) => number> = {
  // A legkorábban lejáró elöl; azonos napon név szerint. (Az ÉÉÉÉ-HH-NN szövegként is jól rendeződik.)
  expiration: (a, b) => byExpiration(a, b) || byName(a, b) || a.id - b.id,
  // Magyar ábécérend szerint; azonos névnél a korábban lejáró elöl.
  name: (a, b) => byName(a, b) || byExpiration(a, b) || a.id - b.id,
  // Hozzáadás sorrendje: az azonosító az adatbázisban növekvő.
  added: (a, b) => a.id - b.id,
}

/** Új, rendezett tömb (az eredetit nem módosítja). */
export function sortFoodItems(items: FoodItem[], sort: SortOrder): FoodItem[] {
  return [...items].sort(comparators[sort])
}

/** Keresés + állapotszűrés + rendezés. */
export function filterFoodItems(
  items: FoodItem[],
  filters: FridgeFilters,
  today: Date = new Date(),
): FoodItem[] {
  const filtered = items.filter(
    (item) =>
      matchesQuery(item, filters.query) && (filters.status === 'all' || statusOf(item, today) === filters.status),
  )
  return sortFoodItems(filtered, filters.sort)
}

export function hasActiveFilters(filters: FridgeFilters): boolean {
  return normalizeSearchText(filters.query) !== '' || filters.status !== DEFAULT_FILTERS.status
}

const oneOf = <T extends string>(allowed: readonly T[], value: string | null, fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback

/** URL query paraméterekből; ismeretlen értéknél az alapértelmezést adja. */
export function parseFilters(params: URLSearchParams): FridgeFilters {
  return {
    query: params.get('q') ?? DEFAULT_FILTERS.query,
    status: oneOf(STATUS_FILTERS, params.get('status'), DEFAULT_FILTERS.status),
    sort: oneOf(SORT_ORDERS, params.get('sort'), DEFAULT_FILTERS.sort),
  }
}

/** URL query paraméterek; az alapértelmezett értékek kimaradnak, így a tiszta URL a „nincs szűrés”. */
export function filtersToSearchParams(filters: FridgeFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.query !== '') params.set('q', filters.query)
  if (filters.status !== DEFAULT_FILTERS.status) params.set('status', filters.status)
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set('sort', filters.sort)
  return params
}

/** A kártya „Módosítás” gombjának DOM-azonosítója (törlés utáni fókuszáthelyezéshez). */
export function getEditButtonId(itemId: number): string {
  return `food-item-${itemId}-edit`
}
