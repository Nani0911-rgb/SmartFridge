/**
 * ⚠️ CSAK FEJLESZTÉSHEZ – MOCK HITELESÍTÉS ⚠️
 *
 * Valódi backend nélkül szimulálja a bejelentkezést és a regisztrációt, a backend
 * `AuthController` viselkedését és hibaüzeneteit követve.
 * - A felhasználók csak a memóriában élnek: az új regisztrációk oldalfrissítéskor elvesznek.
 *   A következő felhasználói azonosító viszont a localStorage-ban van, így egy új regisztráció
 *   sosem kapja meg egy korábbi (elveszett) felhasználó azonosítóját és hűtőtartalmát.
 * - Jelszó és token NEM kerül böngészőtárolóba. A sessionStorage-ban csak a felhasználó
 *   azonosítója van (a fül bezárásakor törlődik), hogy frissítés után ne kelljen újra belépni.
 * - Éles környezetben a `src/api/authService.ts` a valódi API-implementációt fogja használni.
 */
import { ApiError } from '@/api/errors'
import { readJson, writeJson } from '@/services/storage'
import type { AuthService, LoginCredentials, RegisterData, User } from '@/types/auth'

/** Demófiók – kizárólag fejlesztési és tesztelési célra. */
export const DEMO_ACCOUNT = {
  userName: 'demo',
  email: 'demo@smartfridge.hu',
  password: 'Demo1234',
} as const

/** A demófiók azonosítója. */
export const DEMO_USER_ID = 1

interface MockUserRecord extends User {
  password: string
}

const SESSION_KEY = 'smartfridge:mock-session-user-id'
/** A `smartfridge:` előtagot a storage modul teszi hozzá. */
const NEXT_USER_ID_KEY = 'mock-auth:nextUserId'
const NETWORK_DELAY_MS = 700

const users: MockUserRecord[] = [
  { id: DEMO_USER_ID, ...DEMO_ACCOUNT, createdAt: '2026-11-25T08:00:00Z' },
]

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const normalizeEmail = (email: string) => email.trim().toLowerCase()

const toPublicUser = (record: MockUserRecord): User => ({
  id: record.id,
  userName: record.userName,
  email: record.email,
  createdAt: record.createdAt,
})

/** Következő szabad felhasználói azonosító (az adatbázis automatikus azonosítóját utánozza). */
function nextUserId(): number {
  const stored = readJson<number>(NEXT_USER_ID_KEY, DEMO_USER_ID + 1)
  const id = Math.max(stored, ...users.map((u) => u.id + 1))
  writeJson(NEXT_USER_ID_KEY, id + 1)
  return id
}

const session = {
  read(): number | null {
    try {
      const value = Number(sessionStorage.getItem(SESSION_KEY))
      return Number.isInteger(value) && value > 0 ? value : null
    } catch {
      return null
    }
  },
  write(userId: number) {
    try {
      sessionStorage.setItem(SESSION_KEY, String(userId))
    } catch {
      // A tároló nem elérhető (pl. privát mód) – a munkamenet csak a memóriában marad.
    }
  },
  clear() {
    try {
      sessionStorage.removeItem(SESSION_KEY)
    } catch {
      // Nincs teendő.
    }
  },
}

/**
 * A mock munkamenet bejelentkezett felhasználójának azonosítója, vagy null.
 * A többi mock szolgáltatás ezzel utánozza, hogy a backend a sütiből tudja, ki hív.
 */
export function getMockSessionUserId(): number | null {
  const userId = session.read()
  return userId !== null && users.some((u) => u.id === userId) ? userId : null
}

export const mockAuthService: AuthService = {
  async login({ email, password }: LoginCredentials) {
    await delay()

    const user = users.find((u) => u.email === normalizeEmail(email))
    if (!user || user.password !== password) {
      throw new ApiError('Hibás e-mail cím vagy jelszó.', 'invalid_credentials')
    }

    session.write(user.id)
    return toPublicUser(user)
  },

  async register({ userName, email, password }: RegisterData) {
    await delay()

    const normalizedEmail = normalizeEmail(email)
    if (users.some((u) => u.email === normalizedEmail)) {
      throw new ApiError('Ez az e-mail cím már foglalt.', 'email_taken')
    }

    const user: MockUserRecord = {
      id: nextUserId(),
      userName: userName.trim(),
      email: normalizedEmail,
      password,
      createdAt: new Date().toISOString(),
    }
    users.push(user)

    session.write(user.id)
    return toPublicUser(user)
  },

  async logout() {
    await delay(300)
    session.clear()
  },

  async getCurrentUser() {
    await delay(300)

    const userId = session.read()
    const user = userId ? users.find((u) => u.id === userId) : undefined
    if (!user) {
      session.clear()
      return null
    }
    return toPublicUser(user)
  },
}
