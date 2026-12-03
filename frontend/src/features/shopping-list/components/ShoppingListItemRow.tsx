import { Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatQuantity } from '@/features/fridge/units'
import type { ShoppingListItem } from '@/types/shopping'
import { cn } from '@/utils/cn'
import { getCheckboxId } from '../groupShoppingList'

interface ShoppingListItemRowProps {
  item: ShoppingListItem
  onToggle: (item: ShoppingListItem) => void
  onEdit: (item: ShoppingListItem) => void
  onDelete: (item: ShoppingListItem) => void
}

/**
 * Egy tétel: a teljes bal oldali rész (jelölőnégyzet, név, mennyiség) egyetlen nagy kattintási
 * felület a kipipáláshoz; jobbra a módosítás és a törlés.
 */
export function ShoppingListItemRow({ item, onToggle, onEdit, onDelete }: ShoppingListItemRowProps) {
  const checkboxId = getCheckboxId(item.id)
  const quantity = formatQuantity(item.quantity, item.unit)

  return (
    <div
      className={cn(
        'flex items-center gap-1 rounded-2xl border border-line/70 bg-surface pr-2 shadow-soft transition-colors duration-150',
        item.isChecked && 'bg-canvas shadow-none',
      )}
    >
      <label htmlFor={checkboxId} className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-4">
        <input
          id={checkboxId}
          type="checkbox"
          checked={item.isChecked}
          onChange={() => onToggle(item)}
          className="size-5 shrink-0 cursor-pointer accent-primary"
        />
        <span
          className={cn(
            'flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3',
            item.isChecked && 'text-ink-muted line-through',
          )}
        >
          <span className="font-semibold wrap-break-word">{item.ingredientName}</span>
          <span className="text-sm whitespace-nowrap">{quantity}</span>
        </span>
      </label>

      <Button variant="ghost" size="icon" aria-label={`${item.ingredientName} módosítása`} onClick={() => onEdit(item)}>
        <Pencil size={18} aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon" aria-label={`${item.ingredientName} törlése`} onClick={() => onDelete(item)}>
        <Trash2 size={18} aria-hidden="true" />
      </Button>
    </div>
  )
}
