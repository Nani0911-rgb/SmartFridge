import { describe, expect, it } from 'vitest'
import { DEFAULT_SHELF_LIFE_DAYS, getSuggestedShelfLifeDays, suggestExpirationDate } from './expirationSuggestion'

describe('getSuggestedShelfLifeDays', () => {
  it.each([
    ['Tej (2,8%)', 5],
    ['Tejföl (20%)', 5],
    ['Natúr joghurt', 5],
    ['Csirkemell', 5],
    ['Darált sertéshús', 5],
    ['Paradicsom', 7],
    ['Banán', 7],
    ['Vöröshagyma', 7],
    ['Trappista sajt', 21],
    ['Vaj', 21],
    ['Tojás', 21],
    ['Búzaliszt (BL55)', 180],
    ['Rizs', 180],
    ['Spagetti tészta', 180],
    ['Napraforgóolaj', 180],
    ['Fehér kenyér', 3],
  ])('%s → %i nap', (name, days) => {
    expect(getSuggestedShelfLifeDays(name)).toBe(days)
  })

  it('kis- és nagybetűtől, ékezettől független', () => {
    expect(getSuggestedShelfLifeDays('TEJFÖL')).toBe(5)
    expect(getSuggestedShelfLifeDays('burgonya')).toBe(7)
  })

  it('ismeretlen terméknél az alapértelmezés (7 nap)', () => {
    expect(DEFAULT_SHELF_LIFE_DAYS).toBe(7)
    expect(getSuggestedShelfLifeDays('Mosogatószer')).toBe(7)
    expect(getSuggestedShelfLifeDays('')).toBe(7)
  })
})

describe('suggestExpirationDate', () => {
  it('a mai naphoz adja a napokat, helyi dátumként', () => {
    const today = new Date(2026, 11, 2, 23, 30)
    expect(suggestExpirationDate('Tej (2,8%)', today)).toBe('2026-12-07')
    expect(suggestExpirationDate('Vaj', today)).toBe('2026-12-23')
    expect(suggestExpirationDate('Rizs', today)).toBe('2027-05-31')
  })
})
