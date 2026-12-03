import { describe, expect, it } from 'vitest'
import type { FoodItem } from '@/types/food'
import {
  countByStatus,
  DEFAULT_FILTERS,
  filterFoodItems,
  filtersToSearchParams,
  hasActiveFilters,
  matchesQuery,
  normalizeSearchText,
  parseFilters,
  sortFoodItems,
} from './filterFoodItems'

const TODAY = new Date(2026, 11, 2, 12)

let nextId = 1
const item = (name: string, expirationDate: string, id = nextId++): FoodItem => ({
  id,
  name,
  quantity: 1,
  unit: 'db',
  expirationDate,
  caloriesPer100: 100,
  userId: 1,
  ingredientId: null,
})

// Szándékosan összekevert hozzáadási sorrend (id).
const items: FoodItem[] = [
  item('Tojás', '2026-12-14', 3), // ok
  item('Tej (2,8%)', '2026-11-30', 1), // lejárt
  item('Maradék pörkölt', '2026-12-04', 5), // hamarosan
  item('Őszibarack', '2026-12-02', 2), // hamarosan (ma)
  item('alma', '2026-12-20', 4), // ok
  item('Csirkemell', '2026-12-01', 6), // lejárt
]
const names = (list: FoodItem[]) => list.map((i) => i.name)

describe('normalizeSearchText és matchesQuery', () => {
  it('kis- és nagybetűt, ékezetet és szélső szóközt figyelmen kívül hagy', () => {
    expect(normalizeSearchText('  Tojás ')).toBe('tojas')
    expect(normalizeSearchText('ŐSZIBARACK')).toBe('oszibarack')
    expect(normalizeSearchText('Pörkölt')).toBe('porkolt')
  })

  it.each([
    ['tojas', 'Tojás', true],
    ['TOJÁS', 'Tojás', true],
    ['ojá', 'Tojás', true],
    ['porkolt', 'Maradék pörkölt', true],
    ['oszi', 'Őszibarack', true],
    ['tej', 'Tej (2,8%)', true],
    ['', 'Bármi', true],
    ['   ', 'Bármi', true],
    ['tejfol', 'Tej (2,8%)', false],
  ])('„%s” → %s: %s', (query, name, expected) => {
    expect(matchesQuery(item(name, '2026-12-10'), query)).toBe(expected)
  })
})

describe('countByStatus', () => {
  it('állapotonként számol, az „all” az összes', () => {
    expect(countByStatus(items, TODAY)).toEqual({ all: 6, expired: 2, soon: 2, ok: 2 })
  })

  it('üres listára nullákat ad', () => {
    expect(countByStatus([], TODAY)).toEqual({ all: 0, expired: 0, soon: 0, ok: 0 })
  })
})

describe('sortFoodItems', () => {
  it('lejárat szerint: legkorábbi elöl', () => {
    expect(names(sortFoodItems(items, 'expiration'))).toEqual([
      'Tej (2,8%)',
      'Csirkemell',
      'Őszibarack',
      'Maradék pörkölt',
      'Tojás',
      'alma',
    ])
  })

  it('név szerint, magyar ábécérendben, kisbetűtől függetlenül', () => {
    expect(names(sortFoodItems(items, 'name'))).toEqual([
      'alma',
      'Csirkemell',
      'Maradék pörkölt',
      'Őszibarack',
      'Tej (2,8%)',
      'Tojás',
    ])
  })

  it('hozzáadás sorrendjében (id szerint)', () => {
    expect(sortFoodItems(items, 'added').map((i) => i.id)).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('azonos lejáratnál név szerint, azonos névnél lejárat szerint', () => {
    const twins = [item('Tej', '2026-12-11', 20), item('Tej', '2026-11-30', 21), item('Alma', '2026-12-11', 22)]
    expect(sortFoodItems(twins, 'expiration').map((i) => i.id)).toEqual([21, 22, 20])
    expect(sortFoodItems(twins, 'name').map((i) => i.id)).toEqual([22, 21, 20])
  })

  it('nem módosítja az eredeti tömböt', () => {
    const copy = [...items]
    sortFoodItems(items, 'name')
    expect(items).toEqual(copy)
  })
})

describe('filterFoodItems', () => {
  it('alapértelmezésben mindent mutat, lejárat szerint', () => {
    expect(filterFoodItems(items, DEFAULT_FILTERS, TODAY)).toHaveLength(6)
  })

  it.each([
    ['expired', ['Tej (2,8%)', 'Csirkemell']],
    ['soon', ['Őszibarack', 'Maradék pörkölt']],
    ['ok', ['Tojás', 'alma']],
  ] as const)('állapot: %s', (status, expected) => {
    expect(names(filterFoodItems(items, { ...DEFAULT_FILTERS, status }, TODAY))).toEqual(expected)
  })

  it('keresés és állapot együtt', () => {
    const result = filterFoodItems(items, { query: 'e', status: 'expired', sort: 'name' }, TODAY)
    expect(names(result)).toEqual(['Csirkemell', 'Tej (2,8%)'])
  })

  it('nincs találat', () => {
    expect(filterFoodItems(items, { ...DEFAULT_FILTERS, query: 'kaviár' }, TODAY)).toEqual([])
  })
})

describe('URL query paraméterek', () => {
  it('beolvasás', () => {
    expect(parseFilters(new URLSearchParams('q=tojas&status=soon&sort=name'))).toEqual({
      query: 'tojas',
      status: 'soon',
      sort: 'name',
    })
  })

  it('hiányzó vagy ismeretlen értéknél az alapértelmezés', () => {
    expect(parseFilters(new URLSearchParams())).toEqual(DEFAULT_FILTERS)
    expect(parseFilters(new URLSearchParams('status=friss&sort=ar'))).toEqual(DEFAULT_FILTERS)
  })

  it('az alapértelmezett értékek kimaradnak az URL-ből', () => {
    expect(filtersToSearchParams(DEFAULT_FILTERS).toString()).toBe('')
    expect(filtersToSearchParams({ query: 'őszi barack', status: 'expired', sort: 'added' }).toString()).toBe(
      'q=%C5%91szi+barack&status=expired&sort=added',
    )
  })

  it('oda-vissza alakítás', () => {
    const filters = { query: 'Tojás', status: 'ok', sort: 'name' } as const
    expect(parseFilters(filtersToSearchParams(filters))).toEqual(filters)
  })
})

describe('hasActiveFilters', () => {
  it('a keresés és az állapot szűrő, a rendezés nem', () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false)
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, sort: 'name' })).toBe(false)
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: '  ' })).toBe(false)
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, query: 'tej' })).toBe(true)
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, status: 'ok' })).toBe(true)
  })
})
