import { mockShoppingListService } from '@/mocks/mockShoppingListService'
import type { ShoppingListService } from '@/types/shopping'
import { USE_MOCK } from './config'
import { withSessionExpiry } from './sessionExpiry'
import { httpShoppingListService } from './httpShoppingListService'

/**
 * A bevásárlólista adatelérése.
 * `VITE_USE_MOCK=true` esetén a fejlesztői mock, egyébként a valódi backend.
 * A komponensek mindig ezt importálják, sosem közvetlenül a mockot vagy a http változatot.
 */
export const shoppingListService: ShoppingListService = withSessionExpiry(USE_MOCK ? mockShoppingListService : httpShoppingListService)
