/**
 * Lejárati dátumokkal kapcsolatos segédfüggvények.
 *
 * A dátumok `ÉÉÉÉ-HH-NN` szövegek (a backend `DateOnly` mezője). Szándékosan nem a
 * `new Date('2026-12-10')` alakot használjuk: az UTC éjfélként értelmeződik, ami
 * helyi időre váltva egynapos elcsúszást okozhat. Itt minden számítás helyi naptári
 * napokra vonatkozik, az időpont nem számít.
 */
import type { IsoDateString } from '@/types/common'

/** A backend értesítéseivel egyezően ennyi napon belül számít „hamarosan lejárónak” egy tétel. */
export const EXPIRING_SOON_DAYS = 3

/** Ennyi napig mutatjuk a lejáratot relatívan („5 nap múlva jár le”), utána dátummal. */
const RELATIVE_LABEL_MAX_DAYS = 7

export type ExpirationStatus = 'expired' | 'soon' | 'ok'

const MS_PER_DAY = 24 * 60 * 60 * 1000

/** `ÉÉÉÉ-HH-NN` → napsorszám (UTC-ben számolva, így a nyári időszámítás nem zavar be). */
function toDayNumber(year: number, monthIndex: number, day: number): number {
  return Math.floor(Date.UTC(year, monthIndex, day) / MS_PER_DAY)
}

function parseIsoDate(date: IsoDateString): { year: number; monthIndex: number; day: number } {
  const [year, month, day] = date.split('-').map(Number)
  return { year, monthIndex: month - 1, day }
}

/** A mai (helyi) naphoz képest `offsetDays` nappal eltolt dátum, `ÉÉÉÉ-HH-NN` alakban. */
export function getDateFromToday(offsetDays: number, today: Date = new Date()): IsoDateString {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Hány nap van hátra a lejáratig a mai (helyi) naphoz képest.
 * 0: ma jár le, negatív: már lejárt.
 */
export function getDaysUntilExpiration(expirationDate: IsoDateString, today: Date = new Date()): number {
  const { year, monthIndex, day } = parseIsoDate(expirationDate)
  const todayNumber = toDayNumber(today.getFullYear(), today.getMonth(), today.getDate())
  return toDayNumber(year, monthIndex, day) - todayNumber
}

/** Lejárati állapot a hátralévő napok alapján (a backend: `ExpirationDate <= ma + 3 nap`). */
export function getExpirationStatus(daysLeft: number): ExpirationStatus {
  if (daysLeft < 0) return 'expired'
  if (daysLeft <= EXPIRING_SOON_DAYS) return 'soon'
  return 'ok'
}

const dateFormatter = new Intl.DateTimeFormat('hu-HU', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

/** Magyar dátum, pl. „2026. dec. 10.”. */
export function formatDate(date: IsoDateString): string {
  const { year, monthIndex, day } = parseIsoDate(date)
  return dateFormatter.format(new Date(year, monthIndex, day))
}

/**
 * Rövid magyar szöveg a lejáratról, pl. „Lejárt 2 napja”, „Ma jár le”,
 * „Holnap jár le”, „3 nap múlva jár le”; távolabbi dátumnál „2026. dec. 10.”.
 */
export function formatExpiration(expirationDate: IsoDateString, daysLeft: number): string {
  if (daysLeft < -1) return `Lejárt ${-daysLeft} napja`
  if (daysLeft === -1) return 'Tegnap járt le'
  if (daysLeft === 0) return 'Ma jár le'
  if (daysLeft === 1) return 'Holnap jár le'
  if (daysLeft <= RELATIVE_LABEL_MAX_DAYS) return `${daysLeft} nap múlva jár le`
  return formatDate(expirationDate)
}
