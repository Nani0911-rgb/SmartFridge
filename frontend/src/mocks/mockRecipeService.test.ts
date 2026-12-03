import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem, Unit } from '@/types/food'
import type { Recipe } from '@/types/recipe'
import { INGREDIENT_IDS } from './ingredients'
import { mockRecipeService } from './mockRecipeService'

/** A mock munkamenet kulcsa (lásd mockAuthService); a teszt ezzel „jelentkezteti be” a felhasználót. */
const SESSION_KEY = 'smartfridge:mock-session-user-id'

/** Lefuttatja a mock hívást; a mesterséges késleltetést a hamis időzítők átugorják. */
async function call<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
  await vi.runAllTimersAsync()
  const result = await settled
  if (!result.ok) throw result.error
  return result.value
}

const byTitle = (recipes: Recipe[], title: string): Recipe => {
  const recipe = recipes.find((r) => r.title === title)
  if (!recipe) throw new Error(`Nincs ilyen recept: ${title}`)
  return recipe
}

let nextId = 500
/** Hűtőtétel a demófelhasználónak; `ingredientId: null` esetén csak a név köti az alapanyaghoz. */
const fridgeItem = (name: string, quantity: number, unit: Unit, ingredientId: number | null): FoodItem => ({
  id: nextId++,
  name,
  quantity,
  unit,
  expirationDate: '2026-12-20',
  caloriesPer100: 100,
  userId: 1,
  ingredientId,
})

const setFridge = (items: FoodItem[]) => localStorage.setItem('smartfridge:foodItems:1', JSON.stringify(items))

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók
})

describe('mockRecipeService', () => {
  it('kijelentkezve is listáz, de a hűtővel való összevetés mezői null-ok', async () => {
    sessionStorage.removeItem(SESSION_KEY)
    const recipes = await call(mockRecipeService.getRecipes())

    expect(recipes.length).toBeGreaterThanOrEqual(6)
    for (const recipe of recipes) {
      expect(recipe.canMake).toBeNull()
      expect(recipe.matchedIngredientsCount).toBeNull()
      expect(recipe.missingIngredients).toBeNull()
      expect(recipe.totalIngredientsCount).toBe(recipe.ingredients.length)
    }
  })

  it('azonosító szerint rendezve adja vissza, a hozzávalók nevével', async () => {
    const recipes = await call(mockRecipeService.getRecipes())
    expect(recipes.map((r) => r.id)).toEqual([...recipes.map((r) => r.id)].sort((a, b) => a - b))
    expect(byTitle(recipes, 'Rántotta').ingredients).toEqual([
      { ingredientId: INGREDIENT_IDS.tojas, name: 'Tojás', quantity: 4, unit: 'db' },
      { ingredientId: INGREDIENT_IDS.vaj, name: 'Vaj', quantity: 2, unit: 'dkg' },
      { ingredientId: INGREDIENT_IDS.tej, name: 'Tej (2,8%)', quantity: 5, unit: 'cl' },
    ])
  })

  it('a kalóriát a backend képlete szerint számolja (darabnál darab × kcal/100, lásd #12)', async () => {
    const rantotta = byTitle(await call(mockRecipeService.getRecipes()), 'Rántotta')
    // 4 db × 143 + 20 g × 7,17 + 50 ml × 0,6 = 572 + 143,4 + 30
    expect(rantotta.totalCalories).toBe(745.4)
    expect(rantotta.caloriesPerServing).toBe(372.7)
  })

  describe('a mintahűtővel összevetve', () => {
    it('elkészíthető, ha minden hozzávalóból van elég', async () => {
      const recipe = byTitle(await call(mockRecipeService.getRecipes()), 'Krumplipüré')
      expect(recipe).toMatchObject({ canMake: true, matchedIngredientsCount: 3, missingIngredients: [] })
    })

    it('a hiányzó mennyiséget a recept egységében adja meg', async () => {
      const recipe = byTitle(await call(mockRecipeService.getRecipes()), 'Rakott krumpli')
      expect(recipe).toMatchObject({ canMake: false, matchedIngredientsCount: 3, totalIngredientsCount: 4 })
      // 4 dl kell, a hűtőben 2 dl tejföl van.
      expect(recipe.missingIngredients).toEqual([
        { ingredientId: INGREDIENT_IDS.tejfol, ingredientName: 'Tejföl (20%)', missingQuantity: 2, unit: 'dl' },
      ])
    })

    it('a részben meglévő hozzávalóból csak a különbség hiányzik', async () => {
      const recipe = byTitle(await call(mockRecipeService.getRecipes()), 'Paprikás csirke rizzsel')
      expect(recipe.matchedIngredientsCount).toBe(1)
      expect(recipe.missingIngredients).toHaveLength(5)
      // 60 dkg kell, a hűtőben 50 dkg csirkemell van.
      expect(recipe.missingIngredients?.[0]).toEqual({
        ingredientId: INGREDIENT_IDS.csirkemell,
        ingredientName: 'Csirkemell',
        missingQuantity: 10,
        unit: 'dkg',
      })
    })
  })

  it('az azonos kategóriájú tételeket alapegységre váltva összeadja; a név szerinti egyezést is figyelembe veszi', async () => {
    setFridge([
      fridgeItem('Tej (2,8%)', 3, 'dl', INGREDIENT_IDS.tej),
      // Alapanyaghoz nem kötött, de azonos nevű tétel (kis-nagybetű és szóköz nem számít).
      fridgeItem('  tej (2,8%) ', 10, 'cl', null),
      // Más kategória (darab): nem számít bele a térfogatba.
      fridgeItem('Tej (2,8%)', 2, 'db', INGREDIENT_IDS.tej),
      fridgeItem('Tojás', 2, 'db', INGREDIENT_IDS.tojas),
      fridgeItem('Búzaliszt (BL55)', 33.33, 'g', INGREDIENT_IDS.liszt),
    ])

    const palacsinta = byTitle(await call(mockRecipeService.getRecipes()), 'Palacsinta')

    // Tej: 5 dl kell, 3 dl + 10 cl = 4 dl van → 1 dl hiányzik. Liszt: 200 g − 33,33 g = 16,667 dkg.
    expect(palacsinta.matchedIngredientsCount).toBe(1)
    expect(palacsinta.missingIngredients).toEqual([
      { ingredientId: INGREDIENT_IDS.liszt, ingredientName: 'Búzaliszt (BL55)', missingQuantity: 16.667, unit: 'dkg' },
      { ingredientId: INGREDIENT_IDS.tej, ingredientName: 'Tej (2,8%)', missingQuantity: 1, unit: 'dl' },
      { ingredientId: INGREDIENT_IDS.napraforgoolaj, ingredientName: 'Napraforgóolaj', missingQuantity: 3, unit: 'cl' },
    ])
  })

  it('üres hűtőnél minden hozzávaló hiányzik, teljes mennyiségben', async () => {
    setFridge([])
    const recipe = byTitle(await call(mockRecipeService.getRecipes()), 'Rántotta')
    expect(recipe).toMatchObject({ canMake: false, matchedIngredientsCount: 0 })
    expect(recipe.missingIngredients?.map((m) => [m.missingQuantity, m.unit])).toEqual([
      [4, 'db'],
      [2, 'dkg'],
      [5, 'cl'],
    ])
  })

  describe('egy recept', () => {
    it('azonosító szerint, a hűtővel összevetve', async () => {
      const recipe = await call(mockRecipeService.getRecipe(1))
      expect(recipe).toMatchObject({ id: 1, title: 'Rántotta', canMake: true })
    })

    it('nem létező azonosítónál 404-es hibát ad', async () => {
      await expect(call(mockRecipeService.getRecipe(999))).rejects.toMatchObject({
        code: 'not_found',
        status: 404,
        message: 'A keresett recept nem található.',
      })
    })
  })
})
