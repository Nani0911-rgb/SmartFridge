/**
 * Valódi hitelesítés a backend `AuthController`-én keresztül.
 * A munkamenet HttpOnly sütiben (`SmartFridge.Auth`) van, a frontend semmit nem tárol.
 */
import type { AuthService, LoginCredentials, RegisterData, User } from '@/types/auth'
import { api } from './apiClient'
import { isUnauthorizedError } from './errors'

export const httpAuthService: AuthService = {
  login(credentials: LoginCredentials) {
    return api.post<User>('/api/auth/login', credentials)
  },

  register(data: RegisterData) {
    return api.post<User>('/api/auth/register', data)
  },

  async logout() {
    await api.post('/api/auth/logout')
  },

  async getCurrentUser() {
    try {
      return await api.get<User>('/api/auth/me')
    } catch (error) {
      // 401: nincs bejelentkezve – ez nem hiba, egyszerűen nincs felhasználó.
      if (isUnauthorizedError(error)) return null
      throw error
    }
  },
}
