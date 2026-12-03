import { ROUTES } from '@/constants/routes'
import { DEFAULT_FILTERS, filtersToSearchParams } from '@/features/fridge/filterFoodItems'

/** A Hűtőm oldal az élelmiszer nevére szűrve, pl. `/hutom?q=Tej+%282%2C8%25%29`. */
export function getFridgeSearchPath(foodItemName: string): string {
  return `${ROUTES.fridge}?${filtersToSearchParams({ ...DEFAULT_FILTERS, query: foodItemName })}`
}

/** Az értesítés „Elvetés” gombjának DOM-azonosítója (elvetés utáni fókuszáthelyezéshez). */
export const getDismissButtonId = (notificationId: number) => `notification-${notificationId}-dismiss`
