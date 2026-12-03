/**
 * Időpontok rövid, magyar, relatív megjelenítése (pl. értesítéseknél): „most”, „5 perce”,
 * „2 órája”, „tegnap”, „3 napja”, régebbinél a dátum. A naptári nap helyi idő szerint számít.
 */

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS

const dateFormatter = new Intl.DateTimeFormat('hu-HU', { year: 'numeric', month: 'short', day: 'numeric' })
const dateTimeFormatter = new Intl.DateTimeFormat('hu-HU', { dateStyle: 'long', timeStyle: 'short' })
const longDateFormatter = new Intl.DateTimeFormat('hu-HU', { dateStyle: 'long' })

/** Naptári napok különbsége helyi idő szerint (`now` napja − `date` napja). */
export function calendarDaysBetween(date: Date, now: Date): number {
  const startOfDay = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  // Kerekítés: a nyári időszámítás váltásakor egy nap 23 vagy 25 óra.
  return Math.round((startOfDay(now) - startOfDay(date)) / (24 * HOUR_MS))
}

/**
 * Relatív időpont: 1 percen belül „most”; 1 órán belül „N perce”; ugyanazon a napon „N órája”;
 * előző nap „tegnap”; egy héten belül „N napja”; régebben a dátum (pl. „2026. nov. 20.”).
 * Jövőbeli időpontnál (eltérő óra a szerveren) „most”.
 */
export function formatRelativeTime(value: string | Date, now: Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''

  const elapsed = now.getTime() - date.getTime()
  if (elapsed < MINUTE_MS) return 'most'
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)} perce`

  const days = calendarDaysBetween(date, now)
  if (days <= 0) return `${Math.floor(elapsed / HOUR_MS)} órája`
  if (days === 1) return 'tegnap'
  if (days < 7) return `${days} napja`
  return dateFormatter.format(date)
}

/** Teljes dátum és idő (pl. a relatív idő `title`-jéhez): „2026. december 3. 14:05”. */
export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? '' : dateTimeFormatter.format(date)
}

/** Hosszú magyar dátum (helyi idő szerint): „2026. december 2.”. */
export function formatLongDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  return Number.isNaN(date.getTime()) ? '' : longDateFormatter.format(date)
}
