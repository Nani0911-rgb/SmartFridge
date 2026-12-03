import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  EXPIRING_SOON_DAYS,
  formatDate,
  formatExpiration,
  getDateFromToday,
  getDaysUntilExpiration,
  getExpirationStatus,
} from './expiration'

/** Helyi idő szerinti időpont (a hónap 1-től számozva, az olvashatóság kedvéért). */
const localTime = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  new Date(year, month - 1, day, hour, minute)

describe('a tesztkörnyezet', () => {
  it('Europe/Budapest időzónában fut (a nyári időszámítás tesztjeihez kell)', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/Budapest')
  })
})

describe('getDaysUntilExpiration', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(localTime(2026, 12, 2))
  })

  it.each([
    ['2026-11-29', -3],
    ['2026-12-01', -1],
    ['2026-12-02', 0],
    ['2026-12-03', 1],
    ['2026-12-05', 3],
    ['2026-12-06', 4],
    ['2027-01-01', 30],
  ])('%s → %i nap', (date, expected) => {
    expect(getDaysUntilExpiration(date)).toBe(expected)
  })

  it('a napszaktól független: éjfél után és előtt is ugyanaz a nap', () => {
    vi.setSystemTime(localTime(2026, 12, 2, 0, 0))
    expect(getDaysUntilExpiration('2026-12-03')).toBe(1)
    vi.setSystemTime(localTime(2026, 12, 2, 23, 59))
    expect(getDaysUntilExpiration('2026-12-03')).toBe(1)
    expect(getDaysUntilExpiration('2026-12-02')).toBe(0)
  })

  it('megadott „ma” dátummal is számol', () => {
    expect(getDaysUntilExpiration('2026-12-10', localTime(2026, 12, 9))).toBe(1)
  })

  describe('nyári időszámítás váltásának napján', () => {
    // 2026. március 29.: 02:00 → 03:00, a nap csak 23 órás.
    it('tavaszi óraátállítás', () => {
      vi.setSystemTime(localTime(2026, 3, 29, 23, 30))
      expect(getDaysUntilExpiration('2026-03-29')).toBe(0)
      expect(getDaysUntilExpiration('2026-03-30')).toBe(1)
      expect(getDaysUntilExpiration('2026-03-28')).toBe(-1)

      vi.setSystemTime(localTime(2026, 3, 28, 0, 30))
      expect(getDaysUntilExpiration('2026-03-30')).toBe(2)
    })

    // 2026. október 25.: 03:00 → 02:00, a nap 25 órás.
    it('őszi óraátállítás', () => {
      vi.setSystemTime(localTime(2026, 10, 25, 0, 30))
      expect(getDaysUntilExpiration('2026-10-25')).toBe(0)
      expect(getDaysUntilExpiration('2026-10-26')).toBe(1)

      vi.setSystemTime(localTime(2026, 10, 25, 23, 30))
      expect(getDaysUntilExpiration('2026-10-26')).toBe(1)
      expect(getDaysUntilExpiration('2026-10-24')).toBe(-1)
    })
  })
})

describe('getExpirationStatus', () => {
  it('a „hamarosan” határa a backend értesítéseivel egyezően 3 nap', () => {
    expect(EXPIRING_SOON_DAYS).toBe(3)
  })

  it.each([
    [-30, 'expired'],
    [-1, 'expired'],
    [0, 'soon'],
    [1, 'soon'],
    [3, 'soon'],
    [4, 'ok'],
    [100, 'ok'],
  ] as const)('%i nap → %s', (daysLeft, expected) => {
    expect(getExpirationStatus(daysLeft)).toBe(expected)
  })
})

describe('formatExpiration', () => {
  it.each([
    [-5, 'Lejárt 5 napja'],
    [-2, 'Lejárt 2 napja'],
    [-1, 'Tegnap járt le'],
    [0, 'Ma jár le'],
    [1, 'Holnap jár le'],
    [3, '3 nap múlva jár le'],
    [7, '7 nap múlva jár le'],
  ])('%i nap → „%s”', (daysLeft, expected) => {
    expect(formatExpiration('2026-12-10', daysLeft)).toBe(expected)
  })

  it('7 napon túl a dátumot mutatja', () => {
    expect(formatExpiration('2026-12-10', 8)).toBe('2026. dec. 10.')
  })
})

describe('formatDate', () => {
  it.each([
    ['2026-12-10', '2026. dec. 10.'],
    ['2027-01-01', '2027. jan. 1.'],
    ['2026-03-29', '2026. márc. 29.'],
  ])('%s → „%s”', (date, expected) => {
    expect(formatDate(date)).toBe(expected)
  })
})

describe('getDateFromToday', () => {
  it('helyi naptári napokkal tol, hónap- és évváltáson, nyári időszámításon át is', () => {
    expect(getDateFromToday(0, new Date(2026, 11, 2, 23, 30))).toBe('2026-12-02')
    expect(getDateFromToday(30, new Date(2026, 11, 2, 12))).toBe('2027-01-01')
    expect(getDateFromToday(-2, new Date(2026, 2, 1, 12))).toBe('2026-02-27')
    // 2026. március 29-én kezdődik a nyári időszámítás.
    expect(getDateFromToday(1, new Date(2026, 2, 28, 23, 30))).toBe('2026-03-29')
    expect(getDateFromToday(2, new Date(2026, 2, 28, 0, 30))).toBe('2026-03-30')
  })
})
