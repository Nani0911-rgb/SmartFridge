import { describe, expect, it } from 'vitest'
import { getDateFromToday } from '@/features/fridge/expiration'
import type { FoodItem } from '@/types/food'
import type { Recipe } from '@/types/recipe'
import {
  buildSummarySentence,
  CAN_MAKE_RECIPES_PATH,
  getAttentionStatus,
  getFridgeStatusPath,
  recommendRecipes,
  selectExpiringItems,
  summarizeFridge,
} from './homeDashboard'

const today = new Date(2026, 11, 2, 12)

let nextId = 1
const food = (name: string, expiresInDays: number, ingredientId: number | null = null): FoodItem => ({
  id: nextId++,
  userId: 1,
  name,
  quantity: 1,
  unit: 'db',
  expirationDate: getDateFromToday(expiresInDays, today),
  caloriesPer100: 0,
  ingredientId,
})

/** Recept a megadott hozzávalókkal; `missing` darab hiányzik belőle (null: nincs összevetve). */
const recipe = (id: number, title: string, ingredientIds: number[], missing: number | null): Recipe => ({
  id,
  title,
  description: '',
  instructions: '',
  servings: 2,
  ingredients: ingredientIds.map((ingredientId) => ({
    ingredientId,
    name: INGREDIENT_NAMES[ingredientId],
    quantity: 1,
    unit: 'db',
  })),
  totalCalories: 0,
  caloriesPerServing: 0,
  canMake: missing === null ? null : missing === 0,
  matchedIngredientsCount: missing === null ? null : ingredientIds.length - missing,
  totalIngredientsCount: ingredientIds.length,
  missingIngredients:
    missing === null
      ? null
      : Array.from({ length: missing }, (_, index) => ({
          ingredientId: 1000 + index,
          ingredientName: 'Valami',
          missingQuantity: 1,
          unit: 'db' as const,
        })),
})

const MILK = 1
const EGG = 2
const BUTTER = 3
const FLOUR = 4
const INGREDIENT_NAMES: Record<number, string> = { [MILK]: 'Tej', [EGG]: 'Tojás', [BUTTER]: 'Vaj', [FLOUR]: 'Liszt' }

describe('selectExpiringItems', () => {
  it('a lejárt és a 3 napon belül lejáró tételek, a legkorábban lejáró elöl', () => {
    const items = [food('Vaj', 10), food('Tej', 1), food('Csirke', -2), food('Sajt', 3), food('Tojás', 4), food('Kefir', 0)]
    expect(selectExpiringItems(items, today).map((item) => item.name)).toEqual(['Csirke', 'Kefir', 'Tej', 'Sajt'])
  })

  it('legfeljebb 5', () => {
    const items = Array.from({ length: 8 }, (_, index) => food(`Tétel ${index}`, index - 4))
    const selected = selectExpiringItems(items, today)
    expect(selected).toHaveLength(5)
    expect(selected[0].name).toBe('Tétel 0')
  })

  it('ha nincs ilyen, üres', () => {
    expect(selectExpiringItems([food('Vaj', 10)], today)).toEqual([])
  })
})

describe('összesítés és linkek', () => {
  it('summarizeFridge: összes, lejárt, hamarosan', () => {
    expect(summarizeFridge([food('A', -1), food('B', 2), food('C', 3), food('D', 9)], today)).toEqual({
      total: 4,
      expired: 1,
      soon: 2,
    })
  })

  it('a Hűtőm állapotszűrős címe; lejárt tételnél arra visz, különben a hamarosan lejárókra', () => {
    expect(getFridgeStatusPath('soon')).toBe('/hutom?status=soon')
    expect(getFridgeStatusPath('all')).toBe('/hutom')
    expect(getAttentionStatus({ expired: 2 })).toBe('expired')
    expect(getAttentionStatus({ expired: 0 })).toBe('soon')
  })

  it('a Receptek „Elkészíthető” szűrővel', () => {
    expect(CAN_MAKE_RECIPES_PATH).toBe('/receptek?status=can-make')
  })
})

describe('recommendRecipes', () => {
  const fridge = [food('Tej', 1, MILK), food('Tojás', 2, EGG), food('Vaj', 20, BUTTER)]

  it('az elkészíthetők elöl, utána a kevesebb hiányzóval; legfeljebb 3', () => {
    const recipes = [
      recipe(1, 'Két hiányzó', [FLOUR], 2),
      recipe(2, 'Egy hiányzó', [FLOUR], 1),
      recipe(3, 'Elkészíthető A', [BUTTER], 0),
      recipe(4, 'Elkészíthető B', [BUTTER], 0),
    ]
    expect(recommendRecipes(recipes, fridge, today).map(({ recipe }) => recipe.title)).toEqual([
      'Elkészíthető A',
      'Elkészíthető B',
      'Egy hiányzó',
    ])
  })

  it('azonos hiánynál előnyben, amelyik hamarosan lejáró alapanyagot használ fel (és azt jelzi)', () => {
    const recipes = [
      recipe(1, 'Ábécében első', [BUTTER, FLOUR], 0),
      recipe(2, 'Rántotta', [EGG, MILK, BUTTER], 0),
      recipe(3, 'Tejes', [MILK], 0),
      // Több hiányzóval akkor sem kerül előre, ha lejáró alapanyagot használ.
      recipe(4, 'Palacsinta', [MILK, EGG, FLOUR], 1),
    ]

    expect(recommendRecipes(recipes, fridge, today)).toEqual([
      { recipe: recipes[1], usesExpiring: ['Tojás', 'Tej'] },
      { recipe: recipes[2], usesExpiring: ['Tej'] },
      { recipe: recipes[0], usesExpiring: [] },
    ])
  })

  it('a már lejárt tételt nem számítja „felhasználandónak”', () => {
    const recipes = [recipe(1, 'Tejes', [MILK], 0)]
    expect(recommendRecipes(recipes, [food('Tej', -1, MILK)], today)[0].usesExpiring).toEqual([])
  })

  it('kettőnél több hiányzóval, illetve összevetés nélkül nem ajánl', () => {
    const recipes = [recipe(1, 'Sok hiányzó', [FLOUR], 3), recipe(2, 'Kijelentkezve', [FLOUR], null)]
    expect(recommendRecipes(recipes, fridge, today)).toEqual([])
  })
})

describe('buildSummarySentence', () => {
  it.each([
    [{ total: 5, expired: 0, soon: 2 }, 3, '2 élelmiszered hamarosan lejár, és 3 receptet most is elkészíthetsz.'],
    [{ total: 5, expired: 1, soon: 2 }, 0, '1 élelmiszered lejárt, 2 hamarosan lejár.'],
    [{ total: 5, expired: 1, soon: 0 }, null, '1 élelmiszered lejárt.'],
    [{ total: 5, expired: 0, soon: 0 }, 2, 'Minden élelmiszered friss, és 2 receptet most is elkészíthetsz.'],
  ])('%o, %s recept → %s', (fridge, canMakeRecipes, expected) => {
    expect(buildSummarySentence({ fridge, canMakeRecipes })).toBe(expected)
  })

  it('üres hűtőnél biztat; ismeretlen hűtőnél nincs mondat', () => {
    expect(buildSummarySentence({ fridge: { total: 0, expired: 0, soon: 0 }, canMakeRecipes: 0 })).toMatch(/üres/)
    expect(buildSummarySentence({ fridge: null, canMakeRecipes: 3 })).toBeNull()
  })
})
