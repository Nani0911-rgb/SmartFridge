/**
 * Alapanyag-név, mennyiség és mértékegység mezők közös, tiszta logikája.
 * A hűtőtétel-űrlap (`foodItemForm.ts`) és a bevásárlólista beviteli sora is ezt használja:
 * alapanyag-felismerés név alapján, választható egységek, validáció.
 */
import { areUnitsCompatible, getCompatibleUnits, getUnitMismatchMessage, isUnit, UNITS } from '@/features/fridge/units'
import type { Ingredient, Unit } from '@/types/food'
import { parseDecimal } from '@/utils/number'
import { isBlank } from '@/utils/validation'

/** A mezők szövegként (a `useForm` így kezeli őket). */
export interface IngredientFieldValues {
  name: string
  quantity: string
  unit: string
  /** A felismert alapanyag azonosítója, vagy üres szöveg, ha nincs. */
  ingredientId: string
}

/** Új tételnél az alapértelmezett mértékegység. */
export const DEFAULT_UNIT: Unit = 'g'

/** Alapanyag keresése név alapján, kis- és nagybetűtől és szélső szóközöktől függetlenül (mint a backend). */
export function findIngredientByName(ingredients: Ingredient[], name: string): Ingredient | undefined {
  const normalized = name.trim().toLocaleLowerCase('hu')
  if (!normalized) return undefined
  return ingredients.find((ingredient) => ingredient.name.toLocaleLowerCase('hu') === normalized)
}

export function getSelectedIngredient(
  values: Pick<IngredientFieldValues, 'ingredientId'>,
  ingredients: Ingredient[],
): Ingredient | undefined {
  if (!values.ingredientId) return undefined
  return ingredients.find((ingredient) => String(ingredient.id) === values.ingredientId)
}

/**
 * A név változása. Ha a név egy (másik) ismert alapanyag neve, hozzárendeli, és a mértékegységet
 * az alapanyag `defaultUnit`-jára állítja (plusz amit `onIngredientMatch` még kitölt, pl. kalória);
 * ha egyik sem, megszünteti a hozzárendelést.
 */
export function applyIngredientNameChange<V extends IngredientFieldValues>(
  values: V,
  name: string,
  ingredients: Ingredient[],
  onIngredientMatch?: (ingredient: Ingredient) => Partial<V>,
): V {
  const match = findIngredientByName(ingredients, name)
  if (!match) return { ...values, name, ingredientId: '' }
  if (String(match.id) === values.ingredientId) return { ...values, name }

  return {
    ...values,
    name,
    ingredientId: String(match.id),
    unit: match.defaultUnit,
    ...onIngredientMatch?.(match),
  }
}

/** Választható egységek: ismert alapanyagnál csak az azonos kategóriájúak, egyébként mind. */
export function getUnitOptions(ingredient: Ingredient | undefined): Unit[] {
  return ingredient ? getCompatibleUnits(ingredient.defaultUnit) : [...UNITS]
}

export function validateQuantity(value: string): string | undefined {
  if (isBlank(value)) return 'Add meg a mennyiséget.'
  const quantity = parseDecimal(value)
  if (quantity === null) return 'Számot adj meg, pl. 1,5.'
  if (quantity <= 0) return 'A mennyiségnek nagyobbnak kell lennie 0-nál.'
  return undefined
}

export function validateUnit(value: string, ingredient: Ingredient | undefined): string | undefined {
  if (!isUnit(value)) return 'Válassz mértékegységet.'
  if (ingredient && !areUnitsCompatible(value, ingredient.defaultUnit)) {
    return getUnitMismatchMessage(ingredient.name, ingredient.defaultUnit)
  }
  return undefined
}

/**
 * A küldendő név: ha csak kis- és nagybetűben tér el a hozzárendelt alapanyagétól („vaj”),
 * az alapanyag pontos neve („Vaj”), egyébként a beírt név szóközök nélkül.
 */
export function getCanonicalName(values: IngredientFieldValues, ingredients: Ingredient[]): string {
  const name = values.name.trim()
  const ingredient = getSelectedIngredient(values, ingredients)
  return ingredient && findIngredientByName([ingredient], name) ? ingredient.name : name
}
