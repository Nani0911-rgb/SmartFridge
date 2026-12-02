/**
 * A hitelesítés adattípusai (`backend/DTOs/AuthDtos.cs`, camelCase JSON).
 */
import type { IsoDateTimeString } from './common'

/** A bejelentkezett felhasználó nyilvános adatai (`UserResponseDto`; jelszó soha nem kerül ide). */
export interface User {
  id: number
  userName: string
  email: string
  /** A regisztráció időpontja. */
  createdAt: IsoDateTimeString
}

/** Bejelentkezési adatok (`LoginRequestDto`). */
export interface LoginCredentials {
  email: string
  password: string
}

/** Regisztrációs adatok (`RegisterRequestDto`). */
export interface RegisterData {
  userName: string
  email: string
  password: string
}

/** loading: a munkamenet ellenőrzése folyamatban (pl. oldalfrissítés után). */
export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

/**
 * A hitelesítési szolgáltatás szerződése.
 * A mock és a későbbi valódi (ASP.NET Core) implementációnak is ezt kell megvalósítania,
 * így a felület többi része változtatás nélkül marad a csere után.
 */
export interface AuthService {
  login(credentials: LoginCredentials): Promise<User>
  register(data: RegisterData): Promise<User>
  logout(): Promise<void>
  /** Az aktuális munkamenet felhasználója, vagy null, ha nincs bejelentkezve. */
  getCurrentUser(): Promise<User | null>
}
