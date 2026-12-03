import { describe, expect, it } from 'vitest'
import type { Unit } from '@/types/food'
import type { MissingIngredient } from '@/types/recipe'
import type { ShoppingListItem } from '@/types/shopping'
import { describeAddResult, getMissingShoppingInfo, mergeShoppingListItems } from './missingOnShoppingList'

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
  it('nincs a listán → új tétel a teljes hiánnyal', () => {
    expect(statusOf([])).toMatchObject({
      status: 'new',
      mergeTarget: null,
      onListQuantity: 0,
      addedQuantity: null,
      quantityAfterAdd: null,
    })
  })

  it('legalább a hiányzó mennyiség fent van (egységátváltással is) → a listán, nem változik', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 2, 'dl')])).toMatchObject({
      status: 'on-list',
      onListQuantity: 2,
      addedQuantity: null,
      quantityAfterAdd: null,
    })
    expect(statusOf([listItem(1, SOUR_CREAM, 0.5, 'l')])).toMatchObject({ status: 'on-list', onListQuantity: 0.5 })
    expect(statusOf([listItem(1, SOUR_CREAM, 1, 'liter')]).status).toBe('on-list')
  })

  it('a nem kipipált, azonos kategóriájú tételeket összeadja (az első tétel egységében)', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 1, 'dl'), listItem(2, SOUR_CREAM, 10, 'cl')])).toMatchObject({
      status: 'on-list',
      onListQuantity: 2,
    })
  })

  it('kevesebb van fent → részben: csak a különbség adódik az első (legkorábbi) tételhez', () => {
    // 50 ml + 50 ml fent, 200 ml hiányzik: +100 ml = +0,1 l a 3-as tételhez.
    const info = statusOf([listItem(5, SOUR_CREAM, 5, 'cl'), listItem(3, SOUR_CREAM, 0.05, 'l')])
    expect(info).toMatchObject({ status: 'partial', onListQuantity: 0.1, addedQuantity: 0.1, quantityAfterAdd: 0.15 })
    expect(info.mergeTarget?.id).toBe(3)
  })

  it('a különbséget a listán lévő tétel egységében, 4 tizedesre kerekítve adja (mint a backend)', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 0.15, 'l')])).toMatchObject({ addedQuantity: 0.05, quantityAfterAdd: 0.2 })
    expect(statusOf([listItem(1, SOUR_CREAM, 1, 'dl')])).toMatchObject({ addedQuantity: 1, quantityAfterAdd: 2 })
  })

  it('a kipipált, a más alapanyagú és a más kategóriájú tétel nem számít', () => {
    expect(statusOf([listItem(1, SOUR_CREAM, 5, 'dl', true)]).status).toBe('new')
    expect(statusOf([listItem(1, FLOUR, 5, 'dl')]).status).toBe('new')
    expect(statusOf([listItem(1, SOUR_CREAM, 500, 'g')]).status).toBe('new')
  })
})

describe('describeAddResult', () => {
  const info = getMissingShoppingInfo(
    [missing(SOUR_CREAM, 2, 'dl'), missing(FLOUR, 20, 'dkg')],
    [listItem(1, SOUR_CREAM, 1, 'dl')],
  )

  it('külön számolja az új és a megnövelt tételeket', () => {
    expect(describeAddResult([listItem(1, SOUR_CREAM, 2, 'dl'), listItem(7, FLOUR, 20, 'dkg')], info)).toBe(
      '1 új tétel felkerült a bevásárlólistára, 1 tétel mennyisége nőtt.',
    )
    expect(describeAddResult([listItem(7, FLOUR, 20, 'dkg')], info)).toBe('1 új tétel felkerült a bevásárlólistára.')
    expect(describeAddResult([listItem(1, SOUR_CREAM, 2, 'dl')], info)).toBe('1 tétel mennyisége nőtt a bevásárlólistán.')
  })

  it('üres válasznál: minden hiányzó már fent van', () => {
    expect(describeAddResult([], info)).toBe('Minden hiányzó hozzávaló már a bevásárlólistán van.')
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
