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

  it('a kalóriát a backend képlete szerint számolja (darabnál darab × darabtömeg / 100 × kcal, #12)', async () => {
    const rantotta = byTitle(await call(mockRecipeService.getRecipes()), 'Rántotta')
    // 4 db × 55 g × 1,55 + 20 g × 7,17 + 50 ml × 0,6 = 341 + 143,4 + 30
    expect(rantotta.totalCalories).toBe(514.4)
    expect(rantotta.caloriesPerServing).toBe(257.2)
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

    it('a listán már fent lévő mennyiséget levonja, csak a különbséget adja hozzá', async () => {
      setList([sourCream(100, 1, 'dl')])
      const affected = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      // 2 dl hiányzik, 1 dl már fent van: +1 dl.
      expect(affected).toEqual([expect.objectContaining({ id: 100, quantity: 2, unit: 'dl' })])
      expect(storedList()).toEqual([expect.objectContaining({ id: 100, quantity: 2, unit: 'dl' })])
    })

    it('ha a listán már legalább annyi van, nem változtat semmit, és üres listát ad', async () => {
      for (const existing of [sourCream(100, 2, 'dl'), sourCream(100, 0.5, 'l')]) {
        setList([existing])
        expect(await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))).toEqual([])
        expect(storedList()).toEqual([expect.objectContaining({ id: 100, quantity: existing.quantity, unit: existing.unit })])
      }
    })

    it('eltérő egységnél alapegységben számol, és a tétel egységében ad hozzá, 4 tizedesre kerekítve', async () => {
      // 0,15 l = 150 ml fent, 200 ml hiányzik: +0,05 l (lebegőpontosan 0,19999…, kerekítve 0,2).
      setList([sourCream(100, 0.15, 'l')])
      const [item] = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))
      expect(item).toMatchObject({ id: 100, quantity: 0.2, unit: 'l' })
    })

    it('a backend `liter` írásmódú tételéhez is hozzáadja, az egységet nem írja át', async () => {
      setList([sourCream(100, 0.1, 'liter')])
      const [item] = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))
      expect(item).toMatchObject({ id: 100, quantity: 0.2, unit: 'liter' })
    })

    it('több egyező tételnél az összegüket vonja le, és a különbséget az elsőhöz adja', async () => {
      setList([sourCream(100, 1, 'dl'), sourCream(101, 0.05, 'l')])
      const affected = await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      // 100 ml + 50 ml fent, 200 ml hiányzik: +50 ml = +0,5 dl az első tételhez.
      expect(affected).toEqual([expect.objectContaining({ id: 100, quantity: 1.5, unit: 'dl' })])
      expect(storedList()).toEqual([
        expect.objectContaining({ id: 100, quantity: 1.5, unit: 'dl' }),
        expect.objectContaining({ id: 101, quantity: 0.05, unit: 'l' }),
      ])
    })

    it('kipipált tételt nem számít bele: új tételt vesz fel a teljes hiánnyal', async () => {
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

    it('ismételt hívás már nem növeli a mennyiséget: üres listát ad', async () => {
      setList([])
      await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))

      expect(await call(mockRecipeService.addMissingToShoppingList(RAKOTT_KRUMPLI))).toEqual([])
      expect(storedList()).toEqual([expect.objectContaining({ quantity: 2, unit: 'dl' })])
    })

    it('több hiányzónál csak a ténylegesen érintett tételeket adja vissza, a hiányzók sorrendjében', async () => {
      setList([
        { id: 100, ingredientId: INGREDIENT_IDS.rizs, quantity: 0.1, unit: 'kg', isChecked: false },
        // Paprikából már elég van fent: nem változik, és nincs a válaszban.
        { id: 101, ingredientId: INGREDIENT_IDS.paprika, quantity: 1, unit: 'kg', isChecked: false },
      ])
      const affected = await call(mockRecipeService.addMissingToShoppingList(7)) // Paprikás csirke rizzsel

      expect(affected.map((item) => item.ingredientName)).toEqual(['Csirkemell', 'Vöröshagyma', 'Paradicsom', 'Rizs'])
      // 250 g rizs hiányzik, 100 g fent van: +0,15 kg.
      expect(affected.find((item) => item.id === 100)).toMatchObject({ quantity: 0.25, unit: 'kg' })
      expect(storedList().find((item) => item.id === 101)).toMatchObject({ quantity: 1, unit: 'kg' })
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
