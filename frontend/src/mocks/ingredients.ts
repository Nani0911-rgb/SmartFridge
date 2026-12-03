/**
 * Alapanyag-mintaadatok – CSAK FEJLESZTÉSHEZ, amíg nincs bekötve a backend.
 *
 * Az azonosítók számok (mint az adatbázisban), de az `INGREDIENT_IDS` objektumon keresztül
 * olvasható névvel lehet rájuk hivatkozni (pl. `INGREDIENT_IDS.tej`), így a hűtőtételek és
 * a receptek mintaadatai is érthetők maradnak.
 * A kalóriaértékek tájékoztató átlagértékek: kcal / 100 g, illetve `ml` egységnél kcal / 100 ml.
 * Darabos alapanyagnál a `gramsPerPiece` egy darab tömege (mint a backend seedjében).
 */
import type { Ingredient } from '@/types/food'

export const INGREDIENT_IDS = {
  tej: 1,
  tejfol: 2,
  joghurt: 3,
  vaj: 4,
  trappista: 5,
  csirkemell: 6,
  daraltSertes: 7,
  paradicsom: 8,
  paprika: 9,
  burgonya: 10,
  voroshagyma: 11,
  sargarepa: 12,
  alma: 13,
  banan: 14,
  kenyer: 15,
  liszt: 16,
  rizs: 17,
  narancsle: 18,
  tojas: 19,
  napraforgoolaj: 20,
} as const

const ids = INGREDIENT_IDS

export const mockIngredients: Ingredient[] = [
  // Tejtermékek
  { id: ids.tej, name: 'Tej (2,8%)', defaultUnit: 'ml', caloriesPer100: 60, gramsPerPiece: null },
  { id: ids.tejfol, name: 'Tejföl (20%)', defaultUnit: 'ml', caloriesPer100: 204, gramsPerPiece: null },
  { id: ids.joghurt, name: 'Natúr joghurt', defaultUnit: 'g', caloriesPer100: 62, gramsPerPiece: null },
  { id: ids.vaj, name: 'Vaj', defaultUnit: 'g', caloriesPer100: 717, gramsPerPiece: null },
  { id: ids.trappista, name: 'Trappista sajt', defaultUnit: 'g', caloriesPer100: 357, gramsPerPiece: null },

  // Húsok
  { id: ids.csirkemell, name: 'Csirkemell', defaultUnit: 'g', caloriesPer100: 110, gramsPerPiece: null },
  { id: ids.daraltSertes, name: 'Darált sertéshús', defaultUnit: 'g', caloriesPer100: 263, gramsPerPiece: null },

  // Zöldségek
  { id: ids.paradicsom, name: 'Paradicsom', defaultUnit: 'g', caloriesPer100: 18, gramsPerPiece: null },
  { id: ids.paprika, name: 'Paprika', defaultUnit: 'g', caloriesPer100: 20, gramsPerPiece: null },
  { id: ids.burgonya, name: 'Burgonya', defaultUnit: 'g', caloriesPer100: 77, gramsPerPiece: null },
  { id: ids.voroshagyma, name: 'Vöröshagyma', defaultUnit: 'g', caloriesPer100: 40, gramsPerPiece: null },
  { id: ids.sargarepa, name: 'Sárgarépa', defaultUnit: 'g', caloriesPer100: 41, gramsPerPiece: null },

  // Gyümölcsök
  { id: ids.alma, name: 'Alma', defaultUnit: 'g', caloriesPer100: 52, gramsPerPiece: null },
  { id: ids.banan, name: 'Banán', defaultUnit: 'g', caloriesPer100: 89, gramsPerPiece: null },

  // Pékáru és gabonafélék
  { id: ids.kenyer, name: 'Fehér kenyér', defaultUnit: 'g', caloriesPer100: 265, gramsPerPiece: null },
  { id: ids.liszt, name: 'Búzaliszt (BL55)', defaultUnit: 'g', caloriesPer100: 364, gramsPerPiece: null },
  { id: ids.rizs, name: 'Rizs', defaultUnit: 'g', caloriesPer100: 360, gramsPerPiece: null },

  // Italok
  { id: ids.narancsle, name: 'Narancslé (100%)', defaultUnit: 'ml', caloriesPer100: 45, gramsPerPiece: null },

  // Egyéb
  // A tojás darabban szerepel (mint a backend seedjében); a kalória 100 g-ra értendő, egy darab 55 g (#12).
  { id: ids.tojas, name: 'Tojás', defaultUnit: 'db', caloriesPer100: 155, gramsPerPiece: 55 },
  { id: ids.napraforgoolaj, name: 'Napraforgóolaj', defaultUnit: 'ml', caloriesPer100: 828, gramsPerPiece: null },
]
