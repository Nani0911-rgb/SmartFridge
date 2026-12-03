import type { FoodItem, Ingredient } from '@/types/food'
import { findGramsPerPiece } from '../pieceCalories'
import { FoodItemCard } from './FoodItemCard'

interface FoodItemListProps {
  /** A megjelenítendő tételek, már szűrve és rendezve (lásd `filterFoodItems`). */
  items: FoodItem[]
  /** Az alapanyag-törzsadatok: darabos tételnél ebből jön egy darab tömege (#12). */
  ingredients?: Ingredient[]
  today?: Date
  onEdit?: (item: FoodItem) => void
  onDelete?: (item: FoodItem) => void
}

/** A hűtő tételei rácsban, a kapott sorrendben. */
export function FoodItemList({ items, ingredients = [], today, onEdit, onDelete }: FoodItemListProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <li key={item.id}>
          <FoodItemCard
            item={item}
            gramsPerPiece={findGramsPerPiece(item, ingredients)}
            today={today}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        </li>
      ))}
    </ul>
  )
}
