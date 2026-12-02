/**
 * Alapanyag-mintaadatok – CSAK FEJLESZTÉSHEZ, amíg nincs kész a backend.
 *
 * Az azonosítók szándékosan fixek és olvashatók (`ing-…`), hogy a receptek és a
 * hűtőtételek hivatkozhassanak rájuk. A kalóriaértékek tájékoztató jellegű átlagértékek:
 * kcal / 100 g, illetve `ml` alapegységnél kcal / 100 ml.
 */
import type { Ingredient } from '@/types/food'

export const mockIngredients: Ingredient[] = [
  // Tejtermékek
  { id: 'ing-tej', name: 'Tej (2,8%)', category: 'Tejtermék', caloriesPer100: 60, baseUnit: 'ml' },
  { id: 'ing-tejfol', name: 'Tejföl (20%)', category: 'Tejtermék', caloriesPer100: 204, baseUnit: 'ml' },
  { id: 'ing-joghurt', name: 'Natúr joghurt', category: 'Tejtermék', caloriesPer100: 62, baseUnit: 'g' },
  { id: 'ing-vaj', name: 'Vaj', category: 'Tejtermék', caloriesPer100: 717, baseUnit: 'g' },
  { id: 'ing-trappista', name: 'Trappista sajt', category: 'Tejtermék', caloriesPer100: 357, baseUnit: 'g' },

  // Húsok
  { id: 'ing-csirkemell', name: 'Csirkemell', category: 'Hús', caloriesPer100: 110, baseUnit: 'g' },
  { id: 'ing-daralt-sertes', name: 'Darált sertéshús', category: 'Hús', caloriesPer100: 263, baseUnit: 'g' },

  // Zöldségek
  { id: 'ing-paradicsom', name: 'Paradicsom', category: 'Zöldség', caloriesPer100: 18, baseUnit: 'g' },
  { id: 'ing-paprika', name: 'Paprika', category: 'Zöldség', caloriesPer100: 20, baseUnit: 'g' },
  { id: 'ing-burgonya', name: 'Burgonya', category: 'Zöldség', caloriesPer100: 77, baseUnit: 'g' },
  { id: 'ing-voroshagyma', name: 'Vöröshagyma', category: 'Zöldség', caloriesPer100: 40, baseUnit: 'g' },
  { id: 'ing-sargarepa', name: 'Sárgarépa', category: 'Zöldség', caloriesPer100: 41, baseUnit: 'g' },

  // Gyümölcsök
  { id: 'ing-alma', name: 'Alma', category: 'Gyümölcs', caloriesPer100: 52, baseUnit: 'g' },
  { id: 'ing-banan', name: 'Banán', category: 'Gyümölcs', caloriesPer100: 89, baseUnit: 'g' },

  // Pékáru és gabonafélék
  { id: 'ing-kenyer', name: 'Fehér kenyér', category: 'Pékáru', caloriesPer100: 265, baseUnit: 'g' },
  { id: 'ing-liszt', name: 'Búzaliszt (BL55)', category: 'Gabona', caloriesPer100: 364, baseUnit: 'g' },
  { id: 'ing-rizs', name: 'Rizs', category: 'Gabona', caloriesPer100: 360, baseUnit: 'g' },

  // Italok
  { id: 'ing-narancsle', name: 'Narancslé (100%)', category: 'Ital', caloriesPer100: 45, baseUnit: 'ml' },

  // Egyéb
  { id: 'ing-tojas', name: 'Tojás', category: 'Egyéb', caloriesPer100: 143, baseUnit: 'g' },
  { id: 'ing-napraforgoolaj', name: 'Napraforgóolaj', category: 'Egyéb', caloriesPer100: 828, baseUnit: 'ml' },
]
