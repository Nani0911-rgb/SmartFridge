/**
 * Hűtőtétel-mintaadatok – CSAK FEJLESZTÉSHEZ, amíg nincs bekötve a backend.
 *
 * A lejárati dátumok a mai naphoz képest számolódnak, így bármikor tesztelhető
 * a lejárt, a hamarosan lejáró és a még friss tételek megjelenítése.
 */
import type { IsoDateString } from '@/types/common'
import type { FoodItem, Unit } from '@/types/food'
import { INGREDIENT_IDS, mockIngredients } from './ingredients'

/** A mai naphoz képest `offsetDays` nappal eltolt dátum, helyi idő szerint (`ÉÉÉÉ-HH-NN`). */
function dateFromToday(offsetDays: number): IsoDateString {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

type SampleItem = {
  quantity: number
  unit: Unit
  /** Hány nap múlva jár le (negatív: már lejárt). */
  expiresInDays: number
} & (
  | { ingredientId: number }
  /** Alapanyaghoz nem kötött tétel (a backendben `ingredientId: null`). */
  | { ingredientId: null; name: string; caloriesPer100: number }
)

const ids = INGREDIENT_IDS

const SAMPLE_ITEMS: SampleItem[] = [
  // Lejárt
  { ingredientId: ids.tej, quantity: 1, unit: 'l', expiresInDays: -2 },
  { ingredientId: ids.csirkemell, quantity: 50, unit: 'dkg', expiresInDays: -1 },

  // 3 napon belül lejár
  { ingredientId: ids.tejfol, quantity: 2, unit: 'dl', expiresInDays: 1 },
  { ingredientId: ids.daraltSertes, quantity: 0.5, unit: 'kg', expiresInDays: 2 },
  { ingredientId: null, name: 'Maradék pörkölt', caloriesPer100: 180, quantity: 40, unit: 'dkg', expiresInDays: 2 },
  { ingredientId: ids.trappista, quantity: 25, unit: 'dkg', expiresInDays: 3 },

  // Később jár le – a tej másodszor is szerepel, eltérő lejárattal
  { ingredientId: ids.tej, quantity: 1, unit: 'l', expiresInDays: 9 },
  { ingredientId: ids.tojas, quantity: 10, unit: 'db', expiresInDays: 12 },
  { ingredientId: ids.vaj, quantity: 250, unit: 'g', expiresInDays: 21 },
  { ingredientId: ids.burgonya, quantity: 2, unit: 'kg', expiresInDays: 30 },
]

/**
 * Mintaadatokkal feltöltött hűtőtartalom a megadott felhasználónak.
 * @param generateId az azonosítókat kiosztó függvény (a szolgáltatás tárolt számlálója)
 */
export function createSampleFoodItems(userId: number, generateId: () => number): FoodItem[] {
  return SAMPLE_ITEMS.map((sample): FoodItem => {
    const base = {
      id: generateId(),
      quantity: sample.quantity,
      unit: sample.unit,
      expirationDate: dateFromToday(sample.expiresInDays),
      userId,
    }

    if (sample.ingredientId === null) {
      return { ...base, name: sample.name, caloriesPer100: sample.caloriesPer100, ingredientId: null }
    }

    // Alapanyaghoz kötött tételnél a név és a kalória az alapanyagból jön, mint a backendben.
    const ingredient = mockIngredients.find((i) => i.id === sample.ingredientId)
    if (!ingredient) {
      throw new Error(`Hibás mintaadat: nincs ${sample.ingredientId} azonosítójú alapanyag.`)
    }
    return {
      ...base,
      name: ingredient.name,
      caloriesPer100: ingredient.caloriesPer100,
      ingredientId: ingredient.id,
    }
  })
}
