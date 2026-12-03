/**
 * A backend közös hibaüzenetei, szó szerint – a mock szolgáltatások ezeket használják, hogy mock és
 * valódi módban ugyanazt lássa a felhasználó.
 */

/** A backend `UnitConverter.AllowedUnits` listája, a backend sorrendjében (a `liter` írásmóddal együtt). */
export const BACKEND_ALLOWED_UNITS = ['kg', 'dkg', 'g', 'liter', 'l', 'dl', 'cl', 'ml', 'db'] as const

/** A backend `UnitConverter.InvalidUnitMessage`-e. */
export const INVALID_UNIT_MESSAGE = `Érvénytelen mértékegység. Engedélyezett: ${BACKEND_ALLOWED_UNITS.join(', ')}.`

/** Más felhasználó tételénél (403) a `FridgeController` és a `ShoppingListController` üzenete. */
export const FORBIDDEN_ITEM_MESSAGE = 'Nincs jogosultságod ehhez a tételhez.'
