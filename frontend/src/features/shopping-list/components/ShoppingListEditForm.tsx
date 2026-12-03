import { Check } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { getUnitOptions } from '@/features/ingredients/ingredientFields'
import { useForm } from '@/hooks/useForm'
import type { Ingredient } from '@/types/food'
import type { ShoppingListItem } from '@/types/shopping'
import { getEditValues, validateShoppingListEdit, type ShoppingListEditValues } from '../shoppingListForm'

interface ShoppingListEditFormProps {
  item: ShoppingListItem
  /** Az alapanyag a mértékegység-kategóriához; ha nem ismert, minden egység választható. */
  ingredient: Ingredient | undefined
  /** Érvényes adatokkal hívódik; ha hibát dob, annak üzenete az űrlapon jelenik meg. */
  onSubmit: (values: ShoppingListEditValues) => Promise<void>
  onCancel: () => void
}

/** Bevásárlólista-tétel mennyiségének és mértékegységének módosítása. */
export function ShoppingListEditForm({ item, ingredient, onSubmit, onCancel }: ShoppingListEditFormProps) {
  const { values, errors, isSubmitting, submitError, handleChange, handleSubmit } = useForm({
    initialValues: getEditValues(item),
    validate: (formValues) => validateShoppingListEdit(formValues, ingredient),
    onSubmit,
  })

  const unitOptions = getUnitOptions(ingredient)
  // Ha a tétel egysége (pl. régi adatból) nem szerepel a választhatók között, akkor is látszódjon.
  const options = unitOptions.includes(item.unit) ? unitOptions : [item.unit, ...unitOptions]

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {submitError && <Alert variant="error">{submitError}</Alert>}
      <p className="font-semibold">{item.ingredientName}</p>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Mennyiség"
          name="quantity"
          inputMode="decimal"
          autoComplete="off"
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
          {options.map((unit) => (
            <option key={unit} value={unit}>
              {unit}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onCancel} disabled={isSubmitting}>
          Mégse
        </Button>
        <Button type="submit" icon={Check} isLoading={isSubmitting}>
          {isSubmitting ? 'Mentés…' : 'Módosítások mentése'}
        </Button>
      </div>
    </form>
  )
}
