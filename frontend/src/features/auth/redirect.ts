import type { Location } from 'react-router'
import { ROUTES } from '@/constants/routes'

/** A védett útvonal által a bejelentkezési oldalnak átadott állapot. */
export interface RedirectState {
  from?: Location
  /** Miért kellett bejelentkezni: `session-expired` = lejárt a munkamenet (a bejelentkezési oldal jelzi). */
  reason?: 'session-expired'
}

/** Igaz, ha a bejelentkezési oldalra lejárt munkamenet miatt kerültünk. */
export function isSessionExpiredRedirect(state: unknown): boolean {
  return (state as RedirectState | null)?.reason === 'session-expired'
}

/** Bejelentkezés után ide térünk vissza: az eredetileg kért oldalra, vagy a kezdőlapra. */
export function getRedirectPath(state: unknown): string {
  const from = (state as RedirectState | null)?.from
  if (!from || from.pathname === ROUTES.login || from.pathname === ROUTES.register) {
    return ROUTES.home
  }
  return `${from.pathname}${from.search}${from.hash}`
}
