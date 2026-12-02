/**
 * Hűtőtétel-mintaadatok – CSAK FEJLESZTÉSHEZ, amíg nincs kész a backend.
 *
 * A lejárati dátumok a mai naphoz képest számolódnak, így bármikor tesztelhető
 * a lejárt, a hamarosan lejáró és a még friss tételek megjelenítése.
 */
import type { FoodItem, FoodItemInput, IsoDateString } from '@/types/food'

/** A mai naphoz képest `offsetDays` nappal eltolt dátum, helyi idő szerint (`ÉÉÉÉ-HH-NN`). */
function dateFromToday(offsetDays: number): IsoDateString {
  const date = new Date()
  date.setDate(date.getDate() + offsetDays)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

interface SampleItem extends Omit<FoodItemInput, 'expirationDate'> {
  /** Hány nap múlva jár le (negatív: már lejárt). */
  expiresInDays: number
  /** Hány napja került a hűtőbe. */
  addedDaysAgo: number
}

const SAMPLE_ITEMS: SampleItem[] = [
  // Lejárt
  { ingredientId: 'ing-tej', quantity: 1, unit: 'l', expiresInDays: -2, addedDaysAgo: 9 },
  { ingredientId: 'ing-csirkemell', quantity: 50, unit: 'dkg', expiresInDays: -1, addedDaysAgo: 4 },

  // 3 napon belül lejár
  { ingredientId: 'ing-tejfol', quantity: 2, unit: 'dl', expiresInDays: 1, addedDaysAgo: 6 },
  { ingredientId: 'ing-daralt-sertes', quantity: 0.5, unit: 'kg', expiresInDays: 2, addedDaysAgo: 1 },
  { ingredientId: 'ing-trappista', quantity: 25, unit: 'dkg', expiresInDays: 3, addedDaysAgo: 10 },

  // Később jár le – a tej másodszor is szerepel, eltérő lejárattal
  { ingredientId: 'ing-tej', quantity: 1, unit: 'l', expiresInDays: 9, addedDaysAgo: 1 },
  { ingredientId: 'ing-vaj', quantity: 250, unit: 'g', expiresInDays: 21, addedDaysAgo: 3 },
  { ingredientId: 'ing-burgonya', quantity: 2, unit: 'kg', expiresInDays: 30, addedDaysAgo: 2 },
  { ingredientId: 'ing-narancsle', quantity: 1, unit: 'l', expiresInDays: 14, addedDaysAgo: 5 },
]

/** Mintaadatokkal feltöltött hűtőtartalom a megadott felhasználónak. */
export function createSampleFoodItems(userId: string): FoodItem[] {
  const now = Date.now()
  const dayMs = 24 * 60 * 60 * 1000

  return SAMPLE_ITEMS.map(({ expiresInDays, addedDaysAgo, ...item }) => ({
    ...item,
    id: crypto.randomUUID(),
    userId,
    expirationDate: dateFromToday(expiresInDays),
    createdAt: new Date(now - addedDaysAgo * dayMs).toISOString(),
  }))
}
