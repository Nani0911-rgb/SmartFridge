import { useMemo } from 'react'
import type { FoodItem } from '@/types/food'
import { FoodItemCard } from './FoodItemCard'

interface FoodItemListProps {
  items: FoodItem[]
  today?: Date
}

/** A hűtő tételei rácsban, a legkorábban lejáróval kezdve. */
export function FoodItemList({ items, today }: FoodItemListProps) {
  const sortedItems = useMemo(
    () =>
      [...items].sort(
        // Az ÉÉÉÉ-HH-NN dátumok szövegként is helyesen rendeződnek.
        (a, b) =>
          a.expirationDate.localeCompare(b.expirationDate) || a.name.localeCompare(b.name, 'hu'),
      ),
    [items],
  )

  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {sortedItems.map((item) => (
        <li key={item.id}>
          <FoodItemCard item={item} today={today} />
        </li>
      ))}
    </ul>
  )
}
