/**
 * Egyszerű JSON-tárolás a böngésző localStorage-ában, `smartfridge:` kulcselőtaggal.
 *
 * Csak nem érzékeny adathoz (pl. mock hűtőtartalom) használd: jelszó, token vagy
 * személyes adat nem kerülhet ide (lásd CLAUDE.md).
 */
const KEY_PREFIX = 'smartfridge:'

const fullKey = (key: string) => `${KEY_PREFIX}${key}`

/**
 * Beolvas és JSON-ként értelmez egy értéket.
 * Ha nincs ilyen kulcs, a tároló nem elérhető vagy a tartalom hibás, a `fallback` értéket adja.
 */
export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(fullKey(key))
    return raw === null ? fallback : (JSON.parse(raw) as T)
  } catch {
    return fallback
  }
}

/**
 * JSON-ként elment egy értéket.
 * @returns `true`, ha sikerült; `false`, ha a tároló nem elérhető vagy megtelt.
 */
export function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(fullKey(key), JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** Töröl egy kulcsot (ha a tároló nem elérhető, nem dob hibát). */
export function removeKey(key: string): void {
  try {
    localStorage.removeItem(fullKey(key))
  } catch {
    // A tároló nem elérhető: nincs mit törölni.
  }
}
