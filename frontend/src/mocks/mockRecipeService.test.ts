import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FoodItem, Unit } from '@/types/food'
import type { Recipe } from '@/types/recipe'
import { INGREDIENT_IDS } from './ingredients'
import { mockRecipeService } from './mockRecipeService'
import type { StoredShoppingListItem } from './shoppingListStore'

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

  describe('hiányzók a bevásárlólistára', () => {
    const RAKOTT_KRUMPLI = 4 // a mintahűtőből csak 2 dl tejföl hiányzik
    const LIST_KEY = 'smartfridge:shoppingList:1'

    /** A demófelhasználó bevásárlólistája (a mintatételek helyett). */
    const setList = (items: Omit<StoredShoppingListItem, 'userId'>[]) =>
      localStorage.setItem(LIST_KEY, JSON.stringify(items.map((item) => ({ ...item, userId: 1 }))))
    const storedList = (): StoredShoppingListItem[] => JSON.parse(localStorage.getItem(LIST_KEY) ?? '[]')
    const sourCream = (id: number, quantity: number, unit: string, isChecked = false) => ({
      id,
      ingredientId: INGREDIENT_IDS.tejfol,
      quantity,
      unit: unit as Unit,
      isChecked,
    })

    it('új tételt vesz fel, ha a hiányzó nincs a listán', async () => {
      setList([])
      const affected = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      expect(affected).toEqual([
        {
          id: expect.any(Number),
          ingredientId: INGREDIENT_IDS.tejfol,
          ingredientName: 'Tejföl (20%)',
          quantity: 2,
          unit: 'dl',
          isChecked: false,
        },
      ])
      expect(storedList()).toHaveLength(1)
    })

    it('azonos egységnél a meglévő, nem kipipált tételhez adja', async () => {
      setList([sourCream(100, 1, 'dl')])
      const affected = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      expect(affected).toEqual([expect.objectContaining({ id: 100, quantity: 3, unit: 'dl' })])
      expect(storedList()).toEqual([expect.objectContaining({ id: 100, quantity: 3, unit: 'dl' })])
    })

    it('eltérő egységnél a meglévő tétel egységére vált (dl → l), 4 tizedesre kerekítve', async () => {
      setList([sourCream(100, 0.5, 'l')])
      const [item] = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))
      expect(item).toMatchObject({ id: 100, quantity: 0.7, unit: 'l' })
    })

    it('a backend `liter` írásmódú tételéhez is hozzáadja, az egységet nem írja át', async () => {
      setList([sourCream(100, 1, 'liter')])
      const [item] = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))
      expect(item).toMatchObject({ id: 100, quantity: 1.2, unit: 'liter' })
    })

    it('kipipált tételhez nem adja hozzá: új tételt vesz fel', async () => {
      setList([sourCream(100, 1, 'dl', true)])
      const affected = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      expect(affected).toEqual([expect.objectContaining({ quantity: 2, unit: 'dl', isChecked: false })])
      expect(affected[0].id).not.toBe(100)
      expect(storedList().find((item) => item.id === 100)).toMatchObject({ quantity: 1, isChecked: true })
    })

    it('eltérő egységkategóriánál új tételt vesz fel', async () => {
      setList([sourCream(100, 200, 'g')])
      const affected = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      expect(affected).toEqual([expect.objectContaining({ quantity: 2, unit: 'dl' })])
      expect(storedList()).toHaveLength(2)
      expect(storedList()[0]).toMatchObject({ id: 100, quantity: 200, unit: 'g' })
    })

    it('ismételt hívásnál – mint a backend – újra hozzáadja a teljes hiányt', async () => {
      setList([])
      await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))
      const [again] = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      expect(again).toMatchObject({ quantity: 4, unit: 'dl' })
      expect(storedList()).toHaveLength(1)
    })

    it('több hiányzónál mindet felveszi; az érintett tételeket a hiányzók sorrendjében adja vissza', async () => {
      setList([{ id: 100, ingredientId: INGREDIENT_IDS.rizs, quantity: 1, unit: 'kg', isChecked: false }])
      const affected = await call(mockRecipeService.addMissingToShoppingList(7)) // Paprikás csirke rizzsel

      expect(affected.map((item) => item.ingredientName)).toEqual([
        'Csirkemell',
        'Vöröshagyma',
        'Paprika',
        'Paradicsom',
        'Rizs',
      ])
      expect(affected.find((item) => item.id === 100)).toMatchObject({ quantity: 1.25, unit: 'kg' })
    })

    it('ha semmi sem hiányzik, üres tömböt ad, és a listához nem nyúl', async () => {
      setList([sourCream(100, 1, 'dl')])
      expect(await call(mockRecipeService.addMissingToShoppingList(2))).toEqual([]) // Krumplipüré
      expect(storedList()).toEqual([expect.objectContaining({ id: 100, quantity: 1 })])
    })

    it('bejelentkezés nélkül 401, nem létező receptnél 404', async () => {
      await expect(call(mockRecipeService.addMissingToShoppingList(999))).rejects.toMatchObject({ status: 404 })
      sessionStorage.removeItem(SESSION_KEY)
      await expect(call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))).rejects.toMatchObject({
        code: 'unauthorized',
        status: 401,
        message: 'Bejelentkezés szükséges.',
      })
    })
  })
})
