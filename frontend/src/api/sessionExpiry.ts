/**
 * Lejárt munkamenet észlelése: ha egy adatszolgáltatás 401-es (`unauthorized`) hibát kap,
 * értesíti a feliratkozókat (az `AuthProvider`-t), amely kijelentkezett állapotba vált, így a
 * `ProtectedRoute` a bejelentkezési oldalra irányít, majd belépés után vissza.
 *
 * A hitelesítési szolgáltatás nincs becsomagolva: ott a 401 a hibás jelszót, illetve a
 * „nincs bejelentkezve” állapotot jelenti, nem lejárt munkamenetet.
 */
import { isUnauthorizedError } from './errors'

type Listener = () => void

const listeners = new Set<Listener>()

/** Feliratkozás a lejárt munkamenet eseményére; a visszaadott függvénnyel leiratkozható. */
export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** A feliratkozók értesítése (pl. egy 401-es válasz után). */
export function notifySessionExpired(): void {
  for (const listener of listeners) listener()
}

/**
 * A szolgáltatás minden metódusát becsomagolja: 401-es hibánál jelez, majd a hibát továbbdobja
 * (a hívó a saját hibakezelését változatlanul végzi).
 */
export function withSessionExpiry<T extends object>(service: T): T {
  const wrapped = {} as Record<string, unknown>
  for (const [key, value] of Object.entries(service)) {
    wrapped[key] =
      typeof value === 'function'
        ? (...args: unknown[]) =>
            Promise.resolve(value.apply(service, args)).catch((error: unknown) => {
              if (isUnauthorizedError(error)) notifySessionExpired()
              throw error
            })
        : value
  }
  return wrapped as T
}
