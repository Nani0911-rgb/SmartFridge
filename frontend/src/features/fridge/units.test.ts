import { describe, expect, it } from 'vitest'
import {
  areUnitsCompatible,
  convertBetween,
  formatQuantity,
  fromBaseUnit,
  getBaseUnit,
  getCalorieBase,
  getCompatibleUnits,
  getUnitCategory,
  getUnitMismatchMessage,
  getUnitsInCategory,
  isUnit,
  normalizeUnit,
  toBaseUnit,
  UNITS,
} from './units'

describe('units', () => {
  it('a backend összes mértékegységét ismeri', () => {
    expect(UNITS).toEqual(['kg', 'dkg', 'g', 'l', 'dl', 'cl', 'ml', 'db'])
  })

  it.each([
    ['kg', 'mass'],
    ['dkg', 'mass'],
    ['g', 'mass'],
    ['l', 'volume'],
    ['dl', 'volume'],
    ['cl', 'volume'],
    ['ml', 'volume'],
    ['db', 'count'],
  ] as const)('%s → %s', (unit, category) => {
    expect(getUnitCategory(unit)).toBe(category)
  })

  it('kategóriánként a választható egységek', () => {
    expect(getUnitsInCategory('mass')).toEqual(['kg', 'dkg', 'g'])
    expect(getUnitsInCategory('volume')).toEqual(['l', 'dl', 'cl', 'ml'])
    expect(getUnitsInCategory('count')).toEqual(['db'])
  })

  it('az azonos kategóriájú egységeket adja választhatónak', () => {
    expect(getCompatibleUnits('g')).toEqual(['kg', 'dkg', 'g'])
    expect(getCompatibleUnits('ml')).toEqual(['l', 'dl', 'cl', 'ml'])
    expect(getCompatibleUnits('db')).toEqual(['db'])
  })

  it('átválthatóság', () => {
    expect(areUnitsCompatible('kg', 'dkg')).toBe(true)
    expect(areUnitsCompatible('l', 'ml')).toBe(true)
    expect(areUnitsCompatible('g', 'ml')).toBe(false)
    expect(areUnitsCompatible('db', 'g')).toBe(false)
  })

  it('isUnit csak a támogatott egységeket fogadja el', () => {
    expect(isUnit('dkg')).toBe(true)
    expect(isUnit('liter')).toBe(false)
    expect(isUnit('KG')).toBe(false)
    expect(isUnit('toString')).toBe(false)
  })

  it('magyar hibaüzenet nem illő mértékegységnél', () => {
    expect(getUnitMismatchMessage('Vaj', 'g')).toBe('A(z) „Vaj” tömegben (kg, dkg, g) adható meg.')
    expect(getUnitMismatchMessage('Tej', 'ml')).toBe('A(z) „Tej” térfogatban (l, dl, cl, ml) adható meg.')
    expect(getUnitMismatchMessage('Tojás', 'db')).toBe('A(z) „Tojás” darabban (db) adható meg.')
  })

  it('a kategória alapegysége (mint a backend `GetBaseUnit`-ja)', () => {
    expect(getBaseUnit('kg')).toBe('g')
    expect(getBaseUnit('dl')).toBe('ml')
    expect(getBaseUnit('db')).toBe('db')
  })

  it('a kalória alapja térfogatnál 100 ml, egyébként 100 g', () => {
    expect(getCalorieBase('dl')).toBe('100 ml')
    expect(getCalorieBase('kg')).toBe('100 g')
    expect(getCalorieBase('db')).toBe('100 g')
  })

  it('mennyiség magyar formátumban', () => {
    expect(formatQuantity(1.5, 'kg')).toBe('1,5 kg')
    expect(formatQuantity(1, 'l')).toBe('1 l')
  })

  describe('átváltás alapegységre és vissza', () => {
    it.each([
      [1.5, 'kg', 1500],
      [25, 'dkg', 250],
      [80, 'g', 80],
      [1, 'l', 1000],
      [2, 'dl', 200],
      [3, 'cl', 30],
      [50, 'ml', 50],
      [4, 'db', 4],
    ] as const)('%s %s → %s', (quantity, unit, base) => {
      expect(toBaseUnit(quantity, unit)).toBe(base)
      expect(fromBaseUnit(base, unit)).toBe(quantity)
    })
  })

  it('normalizeUnit: kisbetűsít, a `liter`-ből `l` lesz, ismeretlennél null', () => {
    expect(normalizeUnit(' KG ')).toBe('kg')
    expect(normalizeUnit('liter')).toBe('l')
    expect(normalizeUnit('Liter')).toBe('l')
    expect(normalizeUnit('csomag')).toBeNull()
  })

  it('convertBetween: azonos kategórián belül vált, eltérőnél hibát dob', () => {
    expect(convertBetween(2, 'dl', 'l')).toBe(0.2)
    expect(convertBetween(1.5, 'kg', 'dkg')).toBe(150)
    expect(() => convertBetween(1, 'kg', 'l')).toThrow('nem átválthatók')
  })
})
