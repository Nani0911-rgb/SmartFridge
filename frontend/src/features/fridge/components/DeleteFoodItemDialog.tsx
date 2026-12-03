import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import type { FoodItem } from '@/types/food'
import { formatQuantity } from '../units'

interface DeleteFoodItemDialogProps {
  /** A törlendő tétel; ha `null`, az ablak zárva van. */
  item: FoodItem | null
  onCancel: () => void
  /** A törlés végrehajtása; ha hibát dob, annak üzenete az ablakban jelenik meg. */
  onConfirm: (item: FoodItem) => Promise<void>
}

/** Hűtőtétel törlése előtti megerősítés. */
export function DeleteFoodItemDialog({ item, onCancel, onConfirm }: DeleteFoodItemDialogProps) {
  return (
    <ConfirmDialog
      open={item !== null}
      title="Élelmiszer törlése"
      onCancel={onCancel}
      onConfirm={async () => {
        if (item) await onConfirm(item)
      }}
    >
      {item && (
        <p>
          Biztosan törlöd:{' '}
          <strong>
            {item.name} ({formatQuantity(item.quantity, item.unit)})
          </strong>
          ?
        </p>
      )}
    </ConfirmDialog>
  )
}
