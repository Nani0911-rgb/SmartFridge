import { useRef, type ChangeEvent } from 'react'
import { Plus } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  applyIngredientNameChange,
  getSelectedIngredient,
  getUnitOptions,
} from '@/features/ingredients/ingredientFields'
import { IngredientNameField } from '@/features/ingredients/IngredientNameField'
import { useForm } from '@/hooks/useForm'
import type { Ingredient } from '@/types/food'
import type { ShoppingListItemInput } from '@/types/shopping'
import {
  EMPTY_SHOPPING_LIST_FORM,
  toShoppingListItemInput,
  validateShoppingListForm,
} from '../shoppingListForm'

/** A név mező DOM-azonosítója (pl. hogy törlés után ide kerülhessen a fókusz). */
export const QUICK_ADD_NAME_ID = 'shopping-quick-add-name'

interface ShoppingListQuickAddProps {
  ingredients: Ingredient[]
  /** Érvényes adatokkal hívódik; ha hibát dob, annak üzenete a sor felett jelenik meg. */
  onAdd: (input: ShoppingListItemInput) => Promise<void>
}

/**
 * Gyors felvétel a lista tetején: név (alapanyag-ajánlással vagy szabad szöveggel), mennyiség,
 * mértékegység. Sikeres felvétel után kiürül, és a fókusz a név mezőben marad a következő tételhez.
 */
export function ShoppingListQuickAdd({ ingredients, onAdd }: ShoppingListQuickAddProps) {
  const nameRef = useRef<HTMLInputElement>(null)
  const { values, errors, isSubmitting, submitError, handleChange, handleSubmit, setValues, reset } = useForm({
    initialValues: EMPTY_SHOPPING_LIST_FORM,
    validate: (formValues) => validateShoppingListForm(formValues, ingredients),
    onSubmit: async (formValues) => {
      await onAdd(toShoppingListItemInput(formValues, ingredients))
      reset()
      nameRef.current?.focus()
    },
  })

  const ingredient = getSelectedIngredient(values, ingredients)
  const unitOptions = getUnitOptions(ingredient)

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setValues(applyIngredientNameChange(values, event.target.value, ingredients))
  }

  return (
    <Card padding="sm" className="mb-6">
      <form onSubmit={handleSubmit} noValidate aria-label="Tétel felvétele a listára" className="flex flex-col gap-3">
        {submitError && <Alert variant="error">{submitError}</Alert>}
        {/* A mezők mentés közben sem tiltottak: így a fókusz a név mezőben maradhat a következő tételhez
            (a dupla beküldést a useForm akadályozza meg). */}

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <IngredientNameField
            ingredients={ingredients}
            ref={nameRef}
            id={QUICK_ADD_NAME_ID}
            label="Termék neve"
            hideLabel
            name="name"
            placeholder="Mit kell venni? pl. Tej"
            value={values.name}
            onChange={handleNameChange}
            error={errors.name}
          />

          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-3 sm:grid-cols-[7rem_6rem_auto]">
            <Input
              label="Mennyiség"
              hideLabel
              name="quantity"
              inputMode="decimal"
              autoComplete="off"
              placeholder="Mennyiség"
              value={values.quantity}
              onChange={handleChange}
              error={errors.quantity}
              />
            <Select
              label="Mértékegység"
              hideLabel
              name="unit"
              value={values.unit}
              onChange={handleChange}
              error={errors.unit}
              >
              {unitOptions.map((unit) => (
                <option key={unit} value={unit}>
                  {unit}
                </option>
              ))}
            </Select>
            {/* Keskeny képernyőn csak ikon, hogy a mezők kiférjenek; a felirat a képernyőolvasónak megmarad. */}
            <Button type="submit" icon={Plus} isLoading={isSubmitting} className="px-3.5 sm:px-5">
              <span className="sr-only sm:not-sr-only">Hozzáadás</span>
            </Button>
          </div>
        </div>
      </form>
    </Card>
  )
}
