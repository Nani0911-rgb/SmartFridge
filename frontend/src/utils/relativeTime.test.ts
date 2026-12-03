import { describe, expect, it } from 'vitest'
import { calendarDaysBetween, formatDateTime, formatLongDate, formatRelativeTime } from './relativeTime'

// A tesztek Europe/Budapest időzónában futnak (vitest.config.ts).
const now = new Date(2026, 11, 3, 14, 0) // 2026. december 3., 14:00
const at = (month: number, day: number, hour: number, minute = 0) => new Date(2026, month - 1, day, hour, minute)

describe('formatRelativeTime', () => {
  it.each<[string, Date, string]>([
    ['30 másodperce', new Date(now.getTime() - 30_000), 'most'],
    ['1 perce', at(12, 3, 13, 59), '1 perce'],
    ['45 perce', at(12, 3, 13, 15), '45 perce'],
    ['2 órája', at(12, 3, 12, 0), '2 órája'],
    ['ma hajnalban', at(12, 3, 0, 5), '13 órája'],
    ['tegnap este', at(12, 2, 23, 0), 'tegnap'],
    ['tegnap reggel', at(12, 2, 8, 0), 'tegnap'],
    ['tegnapelőtt', at(12, 1, 20, 0), '2 napja'],
    ['6 napja', at(11, 27, 9, 0), '6 napja'],
    ['egy hétnél régebben', at(11, 20, 9, 0), '2026. nov. 20.'],
  ])('%s → %s', (_label, date, expected) => {
    expect(formatRelativeTime(date, now)).toBe(expected)
  })

  it('éjfél után nem „tegnap”, ha egy órán belül volt', () => {
    expect(formatRelativeTime(at(12, 2, 23, 40), at(12, 3, 0, 10))).toBe('30 perce')
  })

  it('a szerver ISO időbélyegét (UTC) helyi időként értelmezi', () => {
    // 2026-12-02T23:30Z = december 3., 00:30 Budapesten → ma, 13 órája
    expect(formatRelativeTime('2026-12-02T23:30:00Z', now)).toBe('13 órája')
    expect(formatRelativeTime('2026-12-02T22:30:00Z', now)).toBe('tegnap')
  })

  it('jövőbeli időpontnál (eltérő szerveróra) „most”', () => {
    expect(formatRelativeTime(at(12, 3, 14, 5), now)).toBe('most')
  })

  it('érvénytelen értéknél üres szöveg', () => {
    expect(formatRelativeTime('nem dátum', now)).toBe('')
  })
})

describe('formatDateTime', () => {
  it('teljes magyar dátum és idő', () => {
    expect(formatDateTime('2026-12-03T13:05:00Z')).toBe('2026. december 3. 14:05')
  })
})

describe('formatLongDate', () => {
  it('hosszú magyar dátum, helyi idő szerint', () => {
    expect(formatLongDate('2026-12-02T08:00:00Z')).toBe('2026. december 2.')
    // UTC szerint még december 1., Budapesten már 2.
    expect(formatLongDate('2026-12-01T23:30:00Z')).toBe('2026. december 2.')
  })
})

describe('calendarDaysBetween', () => {
  it('naptári napok, nem 24 órás szakaszok', () => {
    const now = new Date(2026, 11, 3, 8, 0)
    expect(calendarDaysBetween(new Date(2026, 11, 2, 23, 0), now)).toBe(1)
    expect(calendarDaysBetween(new Date(2026, 11, 3, 0, 1), now)).toBe(0)
    expect(calendarDaysBetween(new Date(2026, 10, 25, 9, 0), now)).toBe(8)
  })

  it('a nyári időszámítás váltásán át is egész nap', () => {
    expect(calendarDaysBetween(new Date(2026, 2, 28, 12), new Date(2026, 2, 30, 12))).toBe(2)
  })
})
