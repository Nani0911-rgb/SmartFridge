import { useId, type ChangeEvent } from 'react'
import { Check, Plus } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useForm } from '@/hooks/useForm'
import type { FoodItem, FoodItemInput, Ingredient } from '@/types/food'
import { getDaysUntilExpiration } from '../expiration'
import {
  applyNameChange,
  getInitialFormValues,
  getSelectedIngredient,
  getUnitOptions,
  toFoodItemInput,
  validateFoodItemForm,
} from '../foodItemForm'
import { getCalorieBase, isUnit } from '../units'

interface FoodItemFormProps {
  /** A választható alapanyagok (a név mezőben ajánlatként jelennek meg). */
  ingredients: Ingredient[]
  /** Módosításnál a meglévő tétel; hozzáadásnál üres. */
  item?: FoodItem
  /** Érvényes adatokkal hívódik; ha hibát dob, annak üzenete az űrlapon jelenik meg. */
  onSubmit: (input: FoodItemInput) => Promise<void>
  onCancel: () => void
}

/** Hűtőtétel hozzáadása vagy módosítása. */
export function FoodItemForm({ ingredients, item, onSubmit, onCancel }: FoodItemFormProps) {
  const datalistId = useId()
  const { values, errors, isSubmitting, submitError, handleChange, handleSubmit, setValues } = useForm({
    initialValues: getInitialFormValues(item),
    validate: (formValues) => validateFoodItemForm(formValues, ingredients),
    onSubmit: (formValues) => onSubmit(toFoodItemInput(formValues, ingredients)),
  })

  const ingredient = getSelectedIngredient(values, ingredients)
  const unitOptions = getUnitOptions(ingredient)
  const calorieBase = getCalorieBase(isUnit(values.unit) ? values.unit : 'g')
  const isExpired =
    !errors.expirationDate && values.expirationDate !== '' && getDaysUntilExpiration(values.expirationDate) < 0

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setValues(applyNameChange(values, event.target.value, ingredients))
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {submitError && <Alert variant="error">{submitError}</Alert>}

      <Input
        label="Élelmiszer neve"
        name="name"
        list={datalistId}
        autoComplete="off"
        placeholder="Kezdd el gépelni, pl. Tej"
        hint={
          ingredient
            ? `Ismert alapanyag: ${ingredient.name}`
            : 'Válassz a listából, vagy írj be saját nevet.'
        }
        value={values.name}
        onChange={handleNameChange}
        error={errors.name}
        disabled={isSubmitting}
        required
      />
      <datalist id={datalistId}>
        {ingredients.map((option) => (
          <option key={option.id} value={option.name} />
        ))}
      </datalist>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Mennyiség"
          name="quantity"
          inputMode="decimal"
          autoComplete="off"
          placeholder="pl. 1,5"
          value={values.quantity}
          onChange={handleChange}
          error={errors.quantity}
          disabled={isSubmitting}
          required
        />
        <Select
          label="Mértékegység"
          name="unit"
          value={values.unit}
          onChange={handleChange}
          error={errors.unit}
          disabled={isSubmitting}
          required
        >
          {unitOptions.map((unit) => (
            <option key={unit} value={unit}>
              {unit}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Lejárati dátum"
          type="date"
          name="expirationDate"
          value={values.expirationDate}
          onChange={handleChange}
          error={errors.expirationDate}
          hint={isExpired ? 'Ez a dátum már elmúlt: a tétel lejártként kerül a hűtőbe.' : undefined}
          disabled={isSubmitting}
          required
        />
        <Input
          label={`Kalória (kcal/${calorieBase})`}
          name="caloriesPer100"
          inputMode="decimal"
          autoComplete="off"
          placeholder="pl. 52"
          value={values.caloriesPer100}
          onChange={handleChange}
          error={errors.caloriesPer100}
          disabled={isSubmitting}
          required
        />
      </div>

      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Mégse
        </Button>
        <Button type="submit" icon={item ? Check : Plus} isLoading={isSubmitting}>
          {isSubmitting ? 'Mentés…' : item ? 'Módosítások mentése' : 'Hozzáadás'}
        </Button>
      </div>
    </form>
  )
}
