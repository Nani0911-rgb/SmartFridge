import { describe, expect, it } from 'vitest'
import type { Unit } from '@/types/food'
import type { MissingIngredient } from '@/types/recipe'
import type { ShoppingListItem } from '@/types/shopping'
import { getMissingShoppingInfo, mergeShoppingListItems } from './missingOnShoppingList'

const SOUR_CREAM = 2
const FLOUR = 16

const missing = (ingredientId: number, missingQuantity: number, unit: Unit): MissingIngredient => ({
  ingredientId,
  ingredientName: `Alapanyag ${ingredientId}`,
  missingQuantity,
  unit,
})

const listItem = (id: number, ingredientId: number, quantity: number, unit: string, isChecked = false): ShoppingListItem => ({
  id,
  ingredientId,
  ingredientName: `Alapanyag ${ingredientId}`,
  quantity,
  unit: unit as Unit,
  isChecked,
})

const statusOf = (items: ShoppingListItem[], entry = missing(SOUR_CREAM, 2, 'dl')) =>
  getMissingShoppingInfo([entry], items)[0]

describe('getMissingShoppingInfo', () => {
  it('nincs a listán → új tétel', () => {
    expect(statusOf([])).toMatchObject({ status: 'new', mergeTarget: null, quantityAfterAdd: null })
  })

  it('legalább a hiányzó mennyiség fent van (egységátváltással is) → a listán', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 2, 'dl')]).status).toBe('on-list')
    expect(statusOf([listItem(1, SOUR_CREAM, 0.5, 'l')]).status).toBe('on-list')
    expect(statusOf([listItem(1, SOUR_CREAM, 1, 'liter')]).status).toBe('on-list')
  })

  it('a nem kipipált, azonos kategóriájú tételeket összeadja', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 1, 'dl'), listItem(2, SOUR_CREAM, 10, 'cl')]).status).toBe('on-list')
  })

  it('kevesebb van fent → részben; a felvétel az első (legkorábbi) tételt növeli', () => {
    const info = statusOf([listItem(5, SOUR_CREAM, 5, 'cl'), listItem(3, SOUR_CREAM, 0.05, 'l')])
    expect(info.status).toBe('partial')
    expect(info.mergeTarget?.id).toBe(3)
    expect(info.quantityAfterAdd).toBeCloseTo(0.25)
  })

  it('a kipipált, a más alapanyagú és a más kategóriájú tétel nem számít', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 5, 'dl', true)]).status).toBe('new')
    expect(statusOf([listItem(1, FLOUR, 5, 'dl')]).status).toBe('new')
    expect(statusOf([listItem(1, SOUR_CREAM, 500, 'g')]).status).toBe('new')
  })

  it('a felvétel utáni mennyiséget a listán lévő tétel egységében adja', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 0.5, 'l')]).quantityAfterAdd).toBeCloseTo(0.7)
    expect(statusOf([listItem(1, SOUR_CREAM, 4, 'dl')]).quantityAfterAdd).toBe(6)
  })
})

describe('mergeShoppingListItems', () => {
  it('a meglévőket helyben frissíti, az újakat a végére fűzi', () => {
    const items = [listItem(1, SOUR_CREAM, 1, 'dl'), listItem(2, FLOUR, 1, 'kg')]
    const merged = mergeShoppingListItems(items, [listItem(1, SOUR_CREAM, 3, 'dl'), listItem(9, 7, 2, 'db')])
    expect(merged.map((item) => [item.id, item.quantity])).toEqual([
      [1, 3],
      [2, 1],
      [9, 2],
    ])
  })
})
