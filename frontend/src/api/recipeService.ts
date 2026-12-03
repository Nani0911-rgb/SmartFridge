import { mockRecipeService } from '@/mocks/mockRecipeService'
import type { RecipeService } from '@/types/recipe'
import { USE_MOCK } from './config'
import { withSessionExpiry } from './sessionExpiry'
import { httpRecipeService } from './httpRecipeService'

/**
 * A receptek adatelérése.
 * `VITE_USE_MOCK=true` esetén a fejlesztői mock, egyébként a valódi backend.
 * A komponensek mindig ezt importálják, sosem közvetlenül a mockot vagy a http változatot.
 */
export const recipeService: RecipeService = withSessionExpiry(USE_MOCK ? mockRecipeService : httpRecipeService)
