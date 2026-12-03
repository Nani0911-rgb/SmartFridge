/**
 * A bevásárlólista űrlapjainak tiszta logikája: a gyors beviteli sor (név, mennyiség, egység)
 * és a módosítás (mennyiség, egység). A név/mennyiség/egység szabályai közösek a hűtőtétel-űrlappal
 * (`ingredientFields.ts`).
 */
import {
  DEFAULT_UNIT,
  getCanonicalName,
  getSelectedIngredient,
  validateQuantity,
  validateUnit,
  type IngredientFieldValues,
} from '@/features/ingredients/ingredientFields'
import type { Ingredient, Unit } from '@/types/food'
import type { FieldErrors } from '@/types/form'
import type { ShoppingListItem, ShoppingListItemInput, ShoppingListItemUpdate } from '@/types/shopping'
import { parseDecimal, toDecimalInput } from '@/utils/number'
import { isBlank } from '@/utils/validation'

export type ShoppingListFormValues = IngredientFieldValues

export const EMPTY_SHOPPING_LIST_FORM: ShoppingListFormValues = {
  name: '',
  quantity: '',
  unit: DEFAULT_UNIT,
  ingredientId: '',
}

/** Csak a hibás mezők, a megadott sorrendben. */
function onlyErrors<T>(errors: FieldErrors<T>): FieldErrors<T> {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message !== undefined)) as FieldErrors<T>
}

export function validateShoppingListForm(
  values: ShoppingListFormValues,
  ingredients: Ingredient[],
): FieldErrors<ShoppingListFormValues> {
  return onlyErrors<ShoppingListFormValues>({
    name: isBlank(values.name) ? 'Add meg a termék nevét.' : undefined,
    quantity: validateQuantity(values.quantity),
    unit: validateUnit(values.unit, getSelectedIngredient(values, ingredients)),
  })
}

/**
 * Az érvényes értékekből a küldendő adat: felismert alapanyagnál az azonosító, egyébként a név
 * (ismeretlen névnél a backend új alapanyagot hoz létre). Csak validálás után hívd.
 */
export function toShoppingListItemInput(
  values: ShoppingListFormValues,
  ingredients: Ingredient[],
): ShoppingListItemInput {
  const quantity = parseDecimal(values.quantity) ?? 0
  const unit = values.unit as Unit
  const ingredient = getSelectedIngredient(values, ingredients)
  return ingredient
    ? { ingredientId: ingredient.id, quantity, unit }
    : { ingredientName: getCanonicalName(values, ingredients), quantity, unit }
}

/** A módosító űrlap mezői szövegként. */
export interface ShoppingListEditValues {
  quantity: string
  unit: string
}

export function getEditValues(item: ShoppingListItem): ShoppingListEditValues {
  return { quantity: toDecimalInput(item.quantity), unit: item.unit }
}

export function validateShoppingListEdit(
  values: ShoppingListEditValues,
  ingredient: Ingredient | undefined,
): FieldErrors<ShoppingListEditValues> {
  return onlyErrors<ShoppingListEditValues>({
    quantity: validateQuantity(values.quantity),
    unit: validateUnit(values.unit, ingredient),
  })
}

/** A PUT kérés: a kipipáltság a tétel aktuális állapota marad (a backend felülírja). */
export function toShoppingListItemUpdate(values: ShoppingListEditValues, isChecked: boolean): ShoppingListItemUpdate {
  return { quantity: parseDecimal(values.quantity) ?? 0, unit: values.unit as Unit, isChecked }
}
