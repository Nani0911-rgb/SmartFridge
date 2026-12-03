/**
 * Recept-mintaadatok – CSAK FEJLESZTÉSHEZ, amíg nincs bekötve a backend.
 *
 * A hozzávalók a mock alapanyagokra hivatkoznak (`INGREDIENT_IDS`), az egységek az alapanyag
 * kategóriájához illenek. A mintahűtőhöz (`foodItems.ts`) mérve:
 * - elkészíthető: Rántotta, Krumplipüré, Tejfölös-sajtos csirkemell
 * - kevés hiányzik: Rakott krumpli (több tejföl kell), Sajtos melegszendvics, Palacsinta
 * - sok hiányzik: Paprikás csirke rizzsel (a csirkemellből is kevés van), Gyümölcsös joghurt
 *
 * Az elkészítés lépései soronként vannak (`\n`), a részletes oldal így listaként mutatja őket.
 */
import type { Unit } from '@/types/food'
import { INGREDIENT_IDS } from './ingredients'

export interface MockRecipe {
  id: number
  title: string
  description: string
  instructions: string
  servings: number
  ingredients: { ingredientId: number; quantity: number; unit: Unit }[]
}

const ids = INGREDIENT_IDS

const steps = (...lines: string[]) => lines.join('\n')

export const mockRecipes: MockRecipe[] = [
  {
    id: 1,
    title: 'Rántotta',
    description: 'Krémes, vajas rántotta – gyors reggeli öt perc alatt.',
    instructions: steps(
      'A tojásokat a tejjel és egy csipet sóval villával felverjük.',
      'A vajat serpenyőben közepes lángon felolvasztjuk.',
      'Beleöntjük a tojást, és folyamatosan kevergetve krémesre sütjük.',
    ),
    servings: 2,
    ingredients: [
      { ingredientId: ids.tojas, quantity: 4, unit: 'db' },
      { ingredientId: ids.vaj, quantity: 2, unit: 'dkg' },
      { ingredientId: ids.tej, quantity: 5, unit: 'cl' },
    ],
  },
  {
    id: 2,
    title: 'Krumplipüré',
    description: 'Selymes, vajas krumplipüré, a legtöbb főételhez illik.',
    instructions: steps(
      'A burgonyát meghámozzuk, felkockázzuk, és sós vízben puhára főzzük.',
      'Leszűrjük, majd a vajjal áttörjük.',
      'A meleg tejet apránként hozzáadva simára keverjük, sóval ízesítjük.',
    ),
    servings: 4,
    ingredients: [
      { ingredientId: ids.burgonya, quantity: 1, unit: 'kg' },
      { ingredientId: ids.tej, quantity: 2, unit: 'dl' },
      { ingredientId: ids.vaj, quantity: 5, unit: 'dkg' },
    ],
  },
  {
    id: 3,
    title: 'Tejfölös-sajtos csirkemell',
    description: 'Sütőben sült csirkemell tejfölös sajtkéreggel.',
    instructions: steps(
      'A csirkemellet szeletekre vágjuk, sózzuk, és tepsibe fektetjük.',
      'Megkenjük a tejföllel, majd megszórjuk a reszelt sajttal.',
      '180 °C-on kb. 30 percig sütjük, amíg a teteje aranybarna lesz.',
    ),
    servings: 3,
    ingredients: [
      { ingredientId: ids.csirkemell, quantity: 50, unit: 'dkg' },
      { ingredientId: ids.tejfol, quantity: 1.5, unit: 'dl' },
      { ingredientId: ids.trappista, quantity: 15, unit: 'dkg' },
    ],
  },
  {
    id: 4,
    title: 'Rakott krumpli',
    description: 'Klasszikus, rétegezett rakott krumpli főtt tojással és sok tejföllel.',
    instructions: steps(
      'A burgonyát héjában, a tojásokat keményre főzzük, majd meghámozzuk és felkarikázzuk.',
      'Kivajazott tűzálló tálba rétegezzük a burgonyát és a tojást, minden réteget sózunk és megkenünk tejföllel.',
      'A tetejét bőven meglocsoljuk tejföllel, és 180 °C-on kb. 35 percig sütjük.',
    ),
    servings: 4,
    ingredients: [
      { ingredientId: ids.burgonya, quantity: 1.5, unit: 'kg' },
      { ingredientId: ids.tojas, quantity: 6, unit: 'db' },
      { ingredientId: ids.tejfol, quantity: 4, unit: 'dl' },
      { ingredientId: ids.vaj, quantity: 3, unit: 'dkg' },
    ],
  },
  {
    id: 5,
    title: 'Sajtos melegszendvics',
    description: 'Ropogós, olvadt sajtos szendvics sütőből vagy szendvicssütőből.',
    instructions: steps(
      'A kenyérszeleteket vékonyan megkenjük vajjal.',
      'Megszórjuk a reszelt sajttal.',
      '200 °C-os sütőben 8–10 perc alatt pirosra sütjük.',
    ),
    servings: 2,
    ingredients: [
      { ingredientId: ids.kenyer, quantity: 20, unit: 'dkg' },
      { ingredientId: ids.vaj, quantity: 2, unit: 'dkg' },
      { ingredientId: ids.trappista, quantity: 10, unit: 'dkg' },
    ],
  },
  {
    id: 6,
    title: 'Palacsinta',
    description: 'Vékony, hajtogatható palacsinta – kb. 12 darab.',
    instructions: steps(
      'A lisztet a tojással, a tejjel és egy csipet sóval csomómentesre keverjük.',
      'Az olajat a tésztába keverjük, és 15 percig pihentetjük.',
      'Forró serpenyőben merőkanalanként vékonyra sütjük, mindkét oldalát aranybarnára.',
    ),
    servings: 4,
    ingredients: [
      { ingredientId: ids.liszt, quantity: 20, unit: 'dkg' },
      { ingredientId: ids.tej, quantity: 5, unit: 'dl' },
      { ingredientId: ids.tojas, quantity: 2, unit: 'db' },
      { ingredientId: ids.napraforgoolaj, quantity: 3, unit: 'cl' },
    ],
  },
  {
    id: 7,
    title: 'Paprikás csirke rizzsel',
    description: 'Tejfölös paprikás csirke friss paprikával és paradicsommal, rizzsel tálalva.',
    instructions: steps(
      'A vöröshagymát apróra vágjuk, és kevés vízen üvegesre pároljuk.',
      'Hozzáadjuk a felkockázott csirkemellet, a paprikát és a paradicsomot, sózzuk, és fedő alatt puhára pároljuk.',
      'Közben a rizst kétszeres mennyiségű sós vízben megfőzzük.',
      'A szaftot a tejföllel behabarjuk, és egyet forralunk rajta. Rizzsel tálaljuk.',
    ),
    servings: 4,
    ingredients: [
      { ingredientId: ids.csirkemell, quantity: 60, unit: 'dkg' },
      { ingredientId: ids.voroshagyma, quantity: 15, unit: 'dkg' },
      { ingredientId: ids.paprika, quantity: 20, unit: 'dkg' },
      { ingredientId: ids.paradicsom, quantity: 15, unit: 'dkg' },
      { ingredientId: ids.tejfol, quantity: 2, unit: 'dl' },
      { ingredientId: ids.rizs, quantity: 25, unit: 'dkg' },
    ],
  },
  {
    id: 8,
    title: 'Gyümölcsös joghurt',
    description: 'Könnyű uzsonna friss almával és banánnal.',
    instructions: steps(
      'Az almát kimagozzuk és felkockázzuk, a banánt felkarikázzuk.',
      'A gyümölcsöt a joghurttal összekeverjük, és két pohárba osztjuk.',
    ),
    servings: 2,
    ingredients: [
      { ingredientId: ids.joghurt, quantity: 30, unit: 'dkg' },
      { ingredientId: ids.alma, quantity: 150, unit: 'g' },
      { ingredientId: ids.banan, quantity: 120, unit: 'g' },
    ],
  },
]
