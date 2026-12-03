import { describe, expect, it } from 'vitest'
import type { Recipe } from '@/types/recipe'
import { formatCalories, formatIngredientProgress, splitInstructions } from './formatRecipe'

describe('formatCalories', () => {
  it('egész kcal-ra kerekít, magyar ezres tagolással', () => {
    expect(formatCalories(372.7)).toBe('373 kcal')
    expect(formatCalories(0)).toBe('0 kcal')
    // A magyar formátum 4 jegyűt nem tagol, 5 jegyűt igen (nem törhető szóközzel).
    expect(formatCalories(1248.5)).toBe('1249 kcal')
    expect(formatCalories(12345.4).replace(/\s/g, ' ')).toBe('12 345 kcal')
  })
})

describe('formatIngredientProgress', () => {
  it('„3/5 hozzávaló megvan”, összevetés nélkül null', () => {
    const base = { matchedIngredientsCount: 3, totalIngredientsCount: 5 } as Recipe
    expect(formatIngredientProgress(base)).toBe('3/5 hozzávaló megvan')
    expect(formatIngredientProgress({ ...base, matchedIngredientsCount: null })).toBeNull()
  })
})

describe('splitInstructions', () => {
  it('soronként egy lépés, az üres sorok és szélső szóközök nélkül', () => {
    expect(splitInstructions('Első lépés.\r\n\n  Második lépés.  \nHarmadik.')).toEqual([
      'Első lépés.',
      'Második lépés.',
      'Harmadik.',
    ])
    expect(splitInstructions('   ')).toEqual([])
  })
})
