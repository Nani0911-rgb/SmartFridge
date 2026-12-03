/**
 * A demóadatok visszaállítása – MOCK, CSAK FEJLESZTÉSHEZ (a valódi backendben nincs ilyen).
 *
 * A bejelentkezett mock felhasználó hűtőjét és bevásárlólistáját a mintaadatokra állítja, az
 * értesítéseit törli (a következő lekérdezés a mintahűtőből újra létrehozza őket). A közös
 * (alapanyag-) adatokhoz és a többi felhasználóhoz nem nyúl.
 */
import { ApiError } from '@/api/errors'
import type { DemoDataService } from '@/types/demoData'
import { getMockSessionUserId } from './mockAuthService'
import { resetMockFoodItems } from './mockFoodService'
import { resetMockNotifications } from './mockNotificationService'
import { resetShoppingList } from './shoppingListStore'

const NETWORK_DELAY_MS = 300

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const mockDemoDataService: DemoDataService = {
  async reset() {
    await delay()
    const userId = getMockSessionUserId()
    if (userId === null) {
      throw new ApiError('Bejelentkezés szükséges.', 'unauthorized', 401)
    }
    resetMockFoodItems(userId)
    resetShoppingList(userId)
    resetMockNotifications(userId)
  },
}
