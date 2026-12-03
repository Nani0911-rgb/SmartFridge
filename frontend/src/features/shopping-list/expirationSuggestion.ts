/**
 * Javasolt lejárati dátum a megvásárolt termékekhez, a név alapján egy egyszerű táblázatból.
 * Csak kiindulópont az áthelyezés űrlapján: a felhasználó minden dátumot átírhat.
 */
import { getDateFromToday } from '@/features/fridge/expiration'
import type { IsoDateString } from '@/types/common'
import { normalizeSearchText } from '@/utils/search'

interface ShelfLifeRule {
  days: number
  /** Kulcsszavak ékezet és kisbetű nélkül; ha a név bármelyiket tartalmazza, a szabály érvényes. */
  keywords: string[]
}

/** Az első illeszkedő szabály számít, ezért a pontosabb (pl. „kenyér”) a tágabb előtt áll. */
const SHELF_LIFE_RULES: ShelfLifeRule[] = [
  // Pékáru
  { days: 3, keywords: ['kenyer', 'kifli', 'zsemle', 'pekaru'] },
  // Tejtermékek, hús, hal: rövid
  {
    days: 5,
    keywords: ['tej', 'joghurt', 'kefir', 'turo', 'hus', 'csirke', 'pulyka', 'sertes', 'marha', 'sonka', 'hal', 'lazac'],
  },
  // Sajt, vaj, tojás
  { days: 21, keywords: ['sajt', 'trappista', 'vaj', 'margarin', 'tojas'] },
  // Száraz, tartós áru
  { days: 180, keywords: ['liszt', 'rizs', 'teszta', 'cukor', 'olaj', 'ecet', 'bab', 'lencse', 'konzerv', 'zab'] },
  // Zöldség, gyümölcs
  {
    days: 7,
    keywords: [
      'paradicsom', 'paprika', 'burgonya', 'krumpli', 'hagyma', 'repa', 'uborka', 'salata', 'kaposzta',
      'alma', 'banan', 'korte', 'narancs', 'citrom', 'szolo', 'gyumolcs', 'zoldseg',
    ],
  },
]

/** Ismeretlen termék esetén. */
export const DEFAULT_SHELF_LIFE_DAYS = 7

/** Hány napig áll el várhatóan a termék a név alapján (pl. „Tej (2,8%)” → 5, „Búzaliszt” → 180). */
export function getSuggestedShelfLifeDays(name: string): number {
  const normalized = normalizeSearchText(name)
  return SHELF_LIFE_RULES.find((rule) => rule.keywords.some((keyword) => normalized.includes(keyword)))?.days
    ?? DEFAULT_SHELF_LIFE_DAYS
}

/** Javasolt lejárati dátum a mai naphoz képest (`ÉÉÉÉ-HH-NN`). */
export function suggestExpirationDate(name: string, today: Date = new Date()): IsoDateString {
  return getDateFromToday(getSuggestedShelfLifeDays(name), today)
}
