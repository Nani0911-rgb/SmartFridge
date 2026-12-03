import type { ShoppingListItem } from '@/types/shopping'

export interface ShoppingListGroups {
  /** Ki nem pipált tételek, felvétel sorrendjében. */
  toBuy: ShoppingListItem[]
  /** Kipipált tételek, felvétel sorrendjében. */
  bought: ShoppingListItem[]
}

/** „Megvásárolandó” és „Megvásárolva” csoport, a backend rendezése szerint (azonosító). */
export function groupShoppingList(items: ShoppingListItem[]): ShoppingListGroups {
  const sorted = [...items].sort((a, b) => a.id - b.id)
  return {
    toBuy: sorted.filter((item) => !item.isChecked),
    bought: sorted.filter((item) => item.isChecked),
  }
}

/** A tétel kipipáló mezőjének DOM-azonosítója (fókuszáthelyezéshez). */
export function getCheckboxId(itemId: number): string {
  return `shopping-item-${itemId}-checkbox`
}
