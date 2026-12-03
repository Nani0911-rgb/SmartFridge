import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import type { FoodItem, FoodItemInput, Ingredient } from '@/types/food'
import { FoodItemForm } from './FoodItemForm'

const ingredients: Ingredient[] = [
  { id: 4, name: 'Vaj', defaultUnit: 'g', caloriesPer100: 717, gramsPerPiece: null },
  { id: 1, name: 'Tej (2,8%)', defaultUnit: 'ml', caloriesPer100: 60, gramsPerPiece: null },
  { id: 19, name: 'Tojás', defaultUnit: 'db', caloriesPer100: 155, gramsPerPiece: 55 },
]

function renderForm(props: Partial<Parameters<typeof FoodItemForm>[0]> = {}) {
  const onSubmit = vi.fn<(input: FoodItemInput) => Promise<void>>().mockResolvedValue(undefined)
  const onCancel = vi.fn()
  render(<FoodItemForm ingredients={ingredients} onSubmit={onSubmit} onCancel={onCancel} {...props} />)
  return { onSubmit, onCancel, user: userEvent.setup() }
}

const field = {
  name: () => screen.getByLabelText('Élelmiszer neve'),
  quantity: () => screen.getByLabelText('Mennyiség'),
  unit: () => screen.getByLabelText('Mértékegység') as HTMLSelectElement,
  date: () => screen.getByLabelText('Lejárati dátum'),
  calories: () => screen.getByLabelText(/^Kalória/),
}

const unitOptions = () => within(field.unit()).getAllByRole('option').map((option) => option.textContent)

/** A date mezőt a jsdom-ban nem lehet karakterenként begépelni, ezért közvetlenül állítjuk. */
const setDate = (value: string) => fireEvent.change(field.date(), { target: { value } })

beforeEach(() => {
  // Csak a dátum rögzített; az időzítők valódiak, így a userEvent normálisan működik.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 12))
})

describe('FoodItemForm', () => {
  describe('validáció', () => {
    it('üres beküldéskor magyar hibaüzeneteket mutat, és nem küld adatot', async () => {
      const { onSubmit, user } = renderForm()
      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

      expect(screen.getByText('Add meg az élelmiszer nevét.')).toBeInTheDocument()
      expect(screen.getByText('Add meg a mennyiséget.')).toBeInTheDocument()
      expect(screen.getByText('Add meg a lejárati dátumot.')).toBeInTheDocument()
      expect(screen.getByText('Add meg a kalóriaértéket.')).toBeInTheDocument()
      expect(field.name()).toHaveAttribute('aria-invalid', 'true')
      expect(field.name()).toHaveFocus()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it.each([
      ['0', 'A mennyiségnek nagyobbnak kell lennie 0-nál.'],
      ['-2', 'A mennyiségnek nagyobbnak kell lennie 0-nál.'],
      ['sok', 'Számot adj meg, pl. 1,5.'],
    ])('mennyiség „%s” → „%s”', async (quantity, message) => {
      const { onSubmit, user } = renderForm()
      await user.type(field.quantity(), quantity)
      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

      expect(screen.getByText(message)).toBeInTheDocument()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('negatív kalóriát nem enged', async () => {
      const { user } = renderForm()
      await user.type(field.calories(), '-1')
      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))
      expect(screen.getByText('A kalóriaérték nem lehet negatív.')).toBeInTheDocument()
    })

    it('a hiba javítás közben eltűnik', async () => {
      const { user } = renderForm()
      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))
      await user.type(field.name(), 'Lecsó')
      expect(screen.queryByText('Add meg az élelmiszer nevét.')).not.toBeInTheDocument()
    })
  })

  it('tizedesvesszős mennyiséggel a helyes FoodItemInput-ot küldi (szabad szöveges név)', async () => {
    const { onSubmit, user } = renderForm()
    await user.type(field.name(), '  Maradék pörkölt ')
    await user.type(field.quantity(), '1,5')
    await user.selectOptions(field.unit(), 'kg')
    setDate('2026-12-05')
    await user.type(field.calories(), '180,5')
    await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      name: 'Maradék pörkölt',
      quantity: 1.5,
      unit: 'kg',
      expirationDate: '2026-12-05',
      caloriesPer100: 180.5,
    })
  })

  describe('alapanyag választása', () => {
    it('kitölti a kalóriát és a mértékegységet, és csak az azonos kategóriájú egységeket kínálja', async () => {
      const { user } = renderForm()
      expect(unitOptions()).toEqual(['kg', 'dkg', 'g', 'l', 'dl', 'cl', 'ml', 'db'])

      await user.type(field.name(), 'vaj')

      expect(field.unit()).toHaveValue('g')
      expect(field.calories()).toHaveValue('717')
      expect(unitOptions()).toEqual(['kg', 'dkg', 'g'])
      expect(screen.getByText('Ismert alapanyag: Vaj')).toBeInTheDocument()
      expect(screen.getByLabelText('Kalória (kcal/100 g)')).toBeInTheDocument()
    })

    it('térfogatú alapanyagnál ml-re vált, és a kalória alapja 100 ml', async () => {
      const { user } = renderForm()
      await user.type(field.name(), 'Tej (2,8%)')

      expect(field.unit()).toHaveValue('ml')
      expect(unitOptions()).toEqual(['l', 'dl', 'cl', 'ml'])
      expect(screen.getByLabelText('Kalória (kcal/100 ml)')).toHaveValue('60')
    })

    it('az ingredientId-t és az alapanyag pontos nevét küldi', async () => {
      const { onSubmit, user } = renderForm()
      await user.type(field.name(), 'vaj ')
      await user.type(field.quantity(), '25')
      await user.selectOptions(field.unit(), 'dkg')
      setDate('2026-12-20')
      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

      expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
        name: 'Vaj',
        quantity: 25,
        unit: 'dkg',
        expirationDate: '2026-12-20',
        caloriesPer100: 717,
        ingredientId: 4,
      })
    })

    it('ha a név már nem ismert alapanyag, megszűnik a hozzárendelés', async () => {
      const { onSubmit, user } = renderForm()
      await user.type(field.name(), 'Vaj')
      await user.type(field.name(), 'as kifli')
      expect(unitOptions()).toHaveLength(8)

      await user.type(field.quantity(), '2')
      await user.selectOptions(field.unit(), 'db')
      setDate('2026-12-04')
      await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

      expect(onSubmit.mock.calls[0][0]).not.toHaveProperty('ingredientId')
      expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: 'Vajas kifli', unit: 'db', caloriesPer100: 717 })
    })
  })

  it('múltbeli dátumot elfogad, de jelzi, hogy a tétel már lejárt', async () => {
    const { onSubmit, user } = renderForm()
    await user.type(field.name(), 'Joghurt')
    await user.type(field.quantity(), '1')
    setDate('2026-11-30')
    await user.type(field.calories(), '62')

    expect(screen.getByText(/Ez a dátum már elmúlt/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('mentés közben letiltja a gombot, és a szerver hibaüzenetét mutatja', async () => {
    let rejectSave: (error: unknown) => void = () => {}
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((_, reject) => {
          rejectSave = reject
        }),
    )
    const { user } = renderForm({ onSubmit })
    await user.type(field.name(), 'Vaj')
    await user.type(field.quantity(), '1')
    setDate('2026-12-20')
    await user.click(screen.getByRole('button', { name: 'Hozzáadás' }))

    const saveButton = screen.getByRole('button', { name: 'Mentés…' })
    expect(saveButton).toBeDisabled()
    expect(saveButton).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: 'Mégse' })).toBeDisabled()

    rejectSave(new ApiError('A megadott alapanyag nem található.', 'validation', 400))
    expect(await screen.findByRole('alert')).toHaveTextContent('A megadott alapanyag nem található.')
    expect(screen.getByRole('button', { name: 'Hozzáadás' })).toBeEnabled()
  })

  it('módosításnál a meglévő adatokkal indul, tizedesvesszővel', async () => {
    const item: FoodItem = {
      id: 7,
      name: 'Vaj',
      quantity: 0.25,
      unit: 'kg',
      expirationDate: '2026-12-23',
      caloriesPer100: 717,
      userId: 1,
      ingredientId: 4,
    }
    const { onSubmit, user } = renderForm({ item })

    expect(field.name()).toHaveValue('Vaj')
    expect(field.quantity()).toHaveValue('0,25')
    expect(field.unit()).toHaveValue('kg')
    expect(field.date()).toHaveValue('2026-12-23')
    expect(unitOptions()).toEqual(['kg', 'dkg', 'g'])

    await user.clear(field.quantity())
    await user.type(field.quantity(), '0,1')
    await user.click(screen.getByRole('button', { name: 'Módosítások mentése' }))

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      name: 'Vaj',
      quantity: 0.1,
      unit: 'kg',
      expirationDate: '2026-12-23',
      caloriesPer100: 717,
      ingredientId: 4,
    })
  })

  it('a Mégse gomb meghívja az onCancel-t', async () => {
    const { onCancel, user } = renderForm()
    await user.click(screen.getByRole('button', { name: 'Mégse' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })
})
