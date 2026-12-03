/** Az alkalmazás összes útvonala egy helyen, hogy ne legyenek szétszórt szövegek. */
export const ROUTES = {
  home: '/',
  fridge: '/hutom',
  recipes: '/receptek',
  /** Egy recept részletes oldala; konkrét címhez a `getRecipePath(id)`-t használd. */
  recipeDetail: '/receptek/:id',
  shoppingList: '/bevasarlolista',
  notifications: '/ertesitesek',
  profile: '/profil',
  login: '/bejelentkezes',
  register: '/regisztracio',
} as const

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES]

/** Egy recept részletes oldalának címe, pl. `/receptek/3`. */
export function getRecipePath(id: number): string {
  return ROUTES.recipeDetail.replace(':id', String(id))
}
