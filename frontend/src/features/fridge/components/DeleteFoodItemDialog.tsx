import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { getErrorMessage } from '@/api/errors'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import type { FoodItem } from '@/types/food'
import { formatQuantity } from '../units'

interface DeleteFoodItemDialogProps {
  /** A törlendő tétel; ha `null`, az ablak zárva van. */
  item: FoodItem | null
  onCancel: () => void
  /** A törlés végrehajtása; ha hibát dob, annak üzenete az ablakban jelenik meg. */
  onConfirm: (item: FoodItem) => Promise<void>
}

/** Törlés előtti megerősítés (a böngésző `confirm()`-ja helyett). */
export function DeleteFoodItemDialog({ item, onCancel, onConfirm }: DeleteFoodItemDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCancel = () => {
    setError(null)
    onCancel()
  }

  const handleConfirm = async () => {
    if (!item) return
    setIsDeleting(true)
    setError(null)
    try {
      await onConfirm(item)
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Modal
      open={item !== null}
      title="Élelmiszer törlése"
      onClose={handleCancel}
      dismissible={!isDeleting}
    >
      {item && (
        <div className="flex flex-col gap-4">
          {error && <Alert variant="error">{error}</Alert>}
          <p className="text-ink">
            Biztosan törlöd:{' '}
            <strong>
              {item.name} ({formatQuantity(item.quantity, item.unit)})
            </strong>
            ?
          </p>
          <p className="text-sm text-ink-muted">A törlés nem vonható vissza.</p>
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={handleCancel} disabled={isDeleting}>
              Mégse
            </Button>
            <Button variant="danger" icon={Trash2} isLoading={isDeleting} onClick={handleConfirm}>
              {isDeleting ? 'Törlés…' : 'Törlés'}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
