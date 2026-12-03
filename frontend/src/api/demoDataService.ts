import { mockDemoDataService } from '@/mocks/mockDemoDataService'
import type { DemoDataService } from '@/types/demoData'
import { USE_MOCK } from './config'
import { withSessionExpiry } from './sessionExpiry'

/**
 * A demóadatok visszaállítása: csak mock módban érhető el, valódi backend mellett `null`
 * (ilyenkor a felület ne is kínálja fel).
 */
export const demoDataService: DemoDataService | null = USE_MOCK ? withSessionExpiry(mockDemoDataService) : null
