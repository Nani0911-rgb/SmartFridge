import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { FoodItem } from '@/types/food'
import { FoodItemCard } from './FoodItemCard'

const TODAY = new Date(2026, 11, 2, 12)

const makeItem = (overrides: Partial<FoodItem> = {}): FoodItem => ({
  id: 1,
  name: 'Darált sertéshús',
  quantity: 1.5,
  unit: 'kg',
  expirationDate: '2026-12-04',
  caloriesPer100: 263,
  userId: 1,
  ingredientId: 7,
  ...overrides,
})

describe('FoodItemCard', () => {
  it('megjeleníti a nevet és a magyar formátumú mennyiséget', () => {
    render(<FoodItemCard item={makeItem()} today={TODAY} />)

    expect(screen.getByRole('heading', { name: 'Darált sertéshús' })).toBeInTheDocument()
    expect(screen.getByText('1,5')).toBeInTheDocument()
    expect(screen.getByText('kg')).toBeInTheDocument()
  })

  it.each([
    ['2026-11-30', 'Lejárt 2 napja', 'text-danger'],
    ['2026-12-01', 'Tegnap járt le', 'text-danger'],
    ['2026-12-02', 'Ma jár le', 'bg-peach-soft'],
    ['2026-12-03', 'Holnap jár le', 'bg-peach-soft'],
    ['2026-12-05', '3 nap múlva jár le', 'bg-peach-soft'],
    ['2026-12-06', '4 nap múlva jár le', 'bg-sage-soft'],
  ])('lejárat %s → „%s” badge', (expirationDate, label, colorClass) => {
    render(<FoodItemCard item={makeItem({ expirationDate })} today={TODAY} />)

    const badge = screen.getByText(label)
    expect(badge).toHaveClass(colorClass)
    // A relatív szöveg mellett a pontos dátum is látszik.
    expect(screen.getByRole('time')).toHaveAttribute('dateTime', expirationDate)
  })

  it('távoli lejáratnál a badge a dátumot mutatja, és nem ismétli meg alatta', () => {
    render(<FoodItemCard item={makeItem({ expirationDate: '2026-12-23' })} today={TODAY} />)

    expect(screen.getByText('2026. dec. 23.')).toHaveClass('bg-sage-soft')
    expect(screen.queryByRole('time')).not.toBeInTheDocument()
  })

  it.each([
    ['ml', 'kcal/100 ml'],
    ['l', 'kcal/100 ml'],
    ['g', 'kcal/100 g'],
    ['db', 'kcal/100 g'],
  ] as const)('%s egységnél a kalória: „%s”', (unit, suffix) => {
    render(<FoodItemCard item={makeItem({ unit, caloriesPer100: 60 })} today={TODAY} />)
    expect(screen.getByText(`60 ${suffix}`)).toBeInTheDocument()
  })

  it('nagy mennyiséget ezres tagolással mutat', () => {
    render(<FoodItemCard item={makeItem({ quantity: 12500, unit: 'g' })} today={TODAY} />)
    // A magyar formátum nem törhető szóközzel tagol; a Testing Library ezt sima szóközzé normalizálja.
    expect(screen.getByText('12 500')).toBeInTheDocument()
  })

  it('darabos tételnél ismert darabtömeggel a darabonkénti kalóriát is mutatja (#12)', () => {
    const egg = makeItem({ name: 'Tojás', quantity: 10, unit: 'db', caloriesPer100: 155, ingredientId: 19 })
    render(<FoodItemCard item={egg} gramsPerPiece={55} today={TODAY} />)

    // 55 g × 1,55 kcal/g = 85,25 → kb. 85
    expect(screen.getByText(/kb\. 85 kcal\/db/)).toBeInTheDocument()
  })

  it('ismeretlen darabtömegnél, illetve nem darabos tételnél nincs darabonkénti kalória', () => {
    const { unmount } = render(<FoodItemCard item={makeItem({ unit: 'db' })} gramsPerPiece={null} today={TODAY} />)
    expect(screen.queryByText(/kcal\/db/)).not.toBeInTheDocument()
    unmount()

    render(<FoodItemCard item={makeItem({ unit: 'g' })} gramsPerPiece={55} today={TODAY} />)
    expect(screen.queryByText(/kcal\/db/)).not.toBeInTheDocument()
  })
})
