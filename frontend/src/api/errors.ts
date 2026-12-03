/** Az API réteg által dobott, felhasználónak megjeleníthető (magyar) hibaüzenetű hiba. */
export class ApiError extends Error {
  /** Gépi hibakód, pl. `unauthorized`, `not_found`, `validation`, `network`. */
  readonly code: string
  /** A HTTP-státuszkód, ha a hiba a szerver válaszából ered. */
  readonly status?: number

  constructor(message: string, code = 'unknown', status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/**
 * Egységes üzenet, ha a szerver nem érhető el (nincs hálózat, vagy nem fut a backend).
 * Minden szolgáltatás ezt adja `network` kóddal, így mindenhol ugyanaz jelenik meg.
 */
export const NETWORK_ERROR_MESSAGE =
  'Nem sikerült kapcsolódni a szerverhez. Ellenőrizd az internetkapcsolatot, majd próbáld újra.'

const FALLBACK_MESSAGE = 'Váratlan hiba történt. Kérjük, próbáld újra később.'

/** Bármilyen hibából megjeleníthető magyar üzenetet készít. */
export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : FALLBACK_MESSAGE
}

/** Igaz, ha a hiba azt jelzi, hogy nincs (vagy lejárt) a bejelentkezés. */
export function isUnauthorizedError(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'unauthorized'
}
