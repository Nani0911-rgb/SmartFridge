import { describe, expect, it } from 'vitest'
import type { Recipe } from '@/types/recipe'
import {
  countRecipesByStatus,
  DEFAULT_RECIPE_FILTERS,
  filterRecipes,
  getRecipeStatus,
  hasActiveRecipeFilters,
  parseRecipeFilters,
  recipeFiltersToSearchParams,
  sortRecipes,
} from './filterRecipes'

let nextId = 1
/** Recept a megadott számú hiányzó hozzávalóval; `null`: nincs hűtővel összevetve (kijelentkezve). */
const recipe = (title: string, missingCount: number | null, id = nextId++): Recipe => ({
  id,
  title,
  description: '',
  instructions: '',
  servings: 2,
  ingredients: [],
  totalCalories: 0,
  caloriesPerServing: 0,
  canMake: missingCount === null ? null : missingCount === 0,
  matchedIngredientsCount: missingCount === null ? null : 5 - missingCount,
  totalIngredientsCount: 5,
  missingIngredients:
    missingCount === null
      ? null
      : Array.from({ length: missingCount }, (_, i) => ({
          ingredientId: i + 1,
          ingredientName: `Hozzávaló ${i + 1}`,
          missingQuantity: 1,
          unit: 'db' as const,
        })),
})

const recipes: Recipe[] = [
  recipe('Paprikás csirke', 4),
  recipe('Rántotta', 0),
  recipe('Palacsinta', 2),
  recipe('Ízes kenyér', 0),
  recipe('Rakott krumpli', 1),
  recipe('Almás pite', 2),
]
const titles = (list: Recipe[]) => list.map((r) => r.title)

describe('getRecipeStatus', () => {
  it('elkészíthető / hiányzik / nincs összevetve', () => {
    expect(getRecipeStatus(recipe('A', 0))).toBe('can-make')
    expect(getRecipeStatus(recipe('B', 3))).toBe('missing')
    expect(getRecipeStatus(recipe('C', null))).toBeNull()
  })
})

describe('sortRecipes', () => {
  it('elkészíthetők elöl, utána a legkevesebb hiányzóval, azonos hiánynál magyar ábécérendben', () => {
    expect(titles(sortRecipes(recipes))).toEqual([
      'Ízes kenyér',
      'Rántotta',
      'Rakott krumpli',
      'Almás pite',
      'Palacsinta',
      'Paprikás csirke',
    ])
  })

  it('az összevetés nélküli receptek a végére kerülnek; az eredeti tömb nem változik', () => {
    const input = [recipe('Zabkása', null), recipe('Bableves', 1)]
    expect(titles(sortRecipes(input))).toEqual(['Bableves', 'Zabkása'])
    expect(titles(input)).toEqual(['Zabkása', 'Bableves'])
  })
})

describe('filterRecipes', () => {
  it('állapot szerint szűr', () => {
    expect(titles(filterRecipes(recipes, { query: '', status: 'can-make' }))).toEqual(['Ízes kenyér', 'Rántotta'])
    expect(filterRecipes(recipes, { query: '', status: 'missing' })).toHaveLength(4)
    expect(filterRecipes(recipes, DEFAULT_RECIPE_FILTERS)).toHaveLength(6)
  })

  it('cím szerint, ékezet- és kisbetű-függetlenül keres', () => {
    expect(titles(filterRecipes(recipes, { query: 'IZES', status: 'all' }))).toEqual(['Ízes kenyér'])
    expect(titles(filterRecipes(recipes, { query: 'pa', status: 'all' }))).toEqual(['Palacsinta', 'Paprikás csirke'])
    expect(titles(filterRecipes(recipes, { query: 'pa', status: 'can-make' }))).toEqual([])
  })
})

describe('countRecipesByStatus', () => {
  it('szűrőnként számol', () => {
    expect(countRecipesByStatus(recipes)).toEqual({ all: 6, 'can-make': 2, missing: 4 })
  })

  it('összevetés nélküli recept csak az összesbe számít', () => {
    expect(countRecipesByStatus([recipe('X', null)])).toEqual({ all: 1, 'can-make': 0, missing: 0 })
  })
})

describe('URL query paraméterek', () => {
  it('beolvassa a szűrőket; ismeretlen értéknél alapértelmezés', () => {
    expect(parseRecipeFilters(new URLSearchParams('q=csirke&status=missing'))).toEqual({
      query: 'csirke',
      status: 'missing',
    })
    expect(parseRecipeFilters(new URLSearchParams('status=barmi'))).toEqual(DEFAULT_RECIPE_FILTERS)
  })

  it('az alapértelmezett értékek kimaradnak, oda-vissza alakítható', () => {
    expect(recipeFiltersToSearchParams(DEFAULT_RECIPE_FILTERS).toString()).toBe('')
    const filters = { query: 'rakott krumpli', status: 'can-make' as const }
    expect(parseRecipeFilters(recipeFiltersToSearchParams(filters))).toEqual(filters)
  })

  it('hasActiveRecipeFilters', () => {
    expect(hasActiveRecipeFilters(DEFAULT_RECIPE_FILTERS)).toBe(false)
    expect(hasActiveRecipeFilters({ query: '  ', status: 'all' })).toBe(false)
    expect(hasActiveRecipeFilters({ query: 'tej', status: 'all' })).toBe(true)
    expect(hasActiveRecipeFilters({ query: '', status: 'missing' })).toBe(true)
  })
})
