import { mockAuthService } from '@/mocks/mockAuthService'
import type { AuthService } from '@/types/auth'
import { USE_MOCK } from './config'
import { httpAuthService } from './httpAuthService'

/**
 * Az alkalmazás által használt hitelesítési szolgáltatás.
 * `VITE_USE_MOCK=true` esetén a fejlesztői mock, egyébként a valódi backend.
 * A komponensek mindig ezt importálják, sosem közvetlenül a mockot vagy a http változatot.
 */
export const authService: AuthService = USE_MOCK ? mockAuthService : httpAuthService
