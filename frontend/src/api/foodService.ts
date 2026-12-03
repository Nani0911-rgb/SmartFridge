import { mockFoodService } from '@/mocks/mockFoodService'
import type { FoodService } from '@/types/food'
import { USE_MOCK } from './config'
import { withSessionExpiry } from './sessionExpiry'
import { httpFoodService } from './httpFoodService'

/**
 * A „Hűtőm” adatelérése.
 * `VITE_USE_MOCK=true` esetén a fejlesztői mock, egyébként a valódi backend.
 * A komponensek mindig ezt importálják, sosem közvetlenül a mockot vagy a http változatot.
 */
export const foodService: FoodService = withSessionExpiry(USE_MOCK ? mockFoodService : httpFoodService)
