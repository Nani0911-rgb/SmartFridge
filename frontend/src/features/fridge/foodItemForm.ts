/**
 * A hűtőtétel-űrlap tiszta logikája (komponens nélkül, így külön tesztelhető):
 * kezdőértékek, alapanyag-felismerés, választható egységek, validáció, és a
 * `FoodItemInput` összeállítása.
 */
import type { IsoDateString } from '@/types/common'
import type { FoodItem, FoodItemInput, Ingredient, Unit } from '@/types/food'
import type { FieldErrors } from '@/types/form'
import { parseDecimal, toDecimalInput } from '@/utils/number'
import { isBlank } from '@/utils/validation'
import { areUnitsCompatible, getCompatibleUnits, getUnitMismatchMessage, isUnit, UNITS } from './units'

/** Az űrlap mezői szövegként (a `useForm` így kezeli őket). */
export interface FoodItemFormValues {
  name: string
  quantity: string
  unit: string
  expirationDate: string
  caloriesPer100: string
  /** A felismert alapanyag azonosítója, vagy üres szöveg, ha nincs. */
  ingredientId: string
}

const DEFAULT_UNIT: Unit = 'db'

export function getInitialFormValues(item?: FoodItem): FoodItemFormValues {
  if (!item) {
    return { name: '', quantity: '', unit: DEFAULT_UNIT, expirationDate: '', caloriesPer100: '', ingredientId: '' }
  }
  return {
    name: item.name,
    quantity: toDecimalInput(item.quantity),
    unit: item.unit,
    expirationDate: item.expirationDate,
    caloriesPer100: toDecimalInput(item.caloriesPer100),
    ingredientId: item.ingredientId === null ? '' : String(item.ingredientId),
  }
}

/** Alapanyag keresése név alapján, kis- és nagybetűtől és szélső szóközöktől függetlenül (mint a backend). */
export function findIngredientByName(ingredients: Ingredient[], name: string): Ingredient | undefined {
  const normalized = name.trim().toLocaleLowerCase('hu')
  if (!normalized) return undefined
  return ingredients.find((ingredient) => ingredient.name.toLocaleLowerCase('hu') === normalized)
}

export function getSelectedIngredient(
  values: FoodItemFormValues,
  ingredients: Ingredient[],
): Ingredient | undefined {
  if (!values.ingredientId) return undefined
  return ingredients.find((ingredient) => String(ingredient.id) === values.ingredientId)
}

/**
 * A név változása. Ha a név egy (másik) ismert alapanyag neve, hozzárendeli, és kitölti
 * a mértékegységet (`defaultUnit`) és a kalóriát; ha egyik sem, megszünteti a hozzárendelést.
 */
export function applyNameChange(
  values: FoodItemFormValues,
  name: string,
  ingredients: Ingredient[],
): FoodItemFormValues {
  const match = findIngredientByName(ingredients, name)
  if (!match) return { ...values, name, ingredientId: '' }
  if (String(match.id) === values.ingredientId) return { ...values, name }

  return {
    ...values,
    name,
    ingredientId: String(match.id),
    unit: match.defaultUnit,
    caloriesPer100: toDecimalInput(match.caloriesPer100),
  }
}

/** Választható egységek: ismert alapanyagnál csak az azonos kategóriájúak, egyébként mind. */
export function getUnitOptions(ingredient: Ingredient | undefined): Unit[] {
  return ingredient ? getCompatibleUnits(ingredient.defaultUnit) : [...UNITS]
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

function isValidIsoDate(value: string): value is IsoDateString {
  const match = ISO_DATE_PATTERN.exec(value)
  if (!match) return false
  const [, year, month, day] = match.map(Number)
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

function validateQuantity(value: string): string | undefined {
  if (isBlank(value)) return 'Add meg a mennyiséget.'
  const quantity = parseDecimal(value)
  if (quantity === null) return 'Számot adj meg, pl. 1,5.'
  if (quantity <= 0) return 'A mennyiségnek nagyobbnak kell lennie 0-nál.'
  return undefined
}

function validateCalories(value: string): string | undefined {
  if (isBlank(value)) return 'Add meg a kalóriaértéket.'
  const calories = parseDecimal(value)
  if (calories === null) return 'Számot adj meg, pl. 52.'
  if (calories < 0) return 'A kalóriaérték nem lehet negatív.'
  return undefined
}

function validateUnit(value: string, ingredient: Ingredient | undefined): string | undefined {
  if (!isUnit(value)) return 'Válassz mértékegységet.'
  if (ingredient && !areUnitsCompatible(value, ingredient.defaultUnit)) {
    return getUnitMismatchMessage(ingredient.name, ingredient.defaultUnit)
  }
  return undefined
}

function validateExpirationDate(value: string): string | undefined {
  if (isBlank(value)) return 'Add meg a lejárati dátumot.'
  if (!isValidIsoDate(value)) return 'Érvénytelen dátum.'
  return undefined
}

/** Mezőnkénti magyar hibaüzenetek; csak a hibás mezők szerepelnek, az űrlap sorrendjében. */
export function validateFoodItemForm(
  values: FoodItemFormValues,
  ingredients: Ingredient[],
): FieldErrors<FoodItemFormValues> {
  const errors: FieldErrors<FoodItemFormValues> = {
    name: isBlank(values.name) ? 'Add meg az élelmiszer nevét.' : undefined,
    quantity: validateQuantity(values.quantity),
    unit: validateUnit(values.unit, getSelectedIngredient(values, ingredients)),
    expirationDate: validateExpirationDate(values.expirationDate),
    caloriesPer100: validateCalories(values.caloriesPer100),
  }
  return Object.fromEntries(
    Object.entries(errors).filter(([, message]) => message !== undefined),
  ) as FieldErrors<FoodItemFormValues>
}

/**
 * Az érvényes űrlapértékekből a backendnek küldendő adat. Csak validálás után hívd.
 * Ha a név csak kis- és nagybetűben tér el a hozzárendelt alapanyagétól („vaj”), az alapanyag
 * pontos nevét („Vaj”) küldi.
 */
export function toFoodItemInput(values: FoodItemFormValues, ingredients: Ingredient[] = []): FoodItemInput {
  const name = values.name.trim()
  const ingredient = getSelectedIngredient(values, ingredients)
  const input: FoodItemInput = {
    name: ingredient && findIngredientByName([ingredient], name) ? ingredient.name : name,
    quantity: parseDecimal(values.quantity) ?? 0,
    unit: values.unit as Unit,
    expirationDate: values.expirationDate,
    caloriesPer100: parseDecimal(values.caloriesPer100) ?? 0,
  }
  if (values.ingredientId) input.ingredientId = Number(values.ingredientId)
  return input
}
