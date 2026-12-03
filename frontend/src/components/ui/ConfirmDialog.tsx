import { useState, type ReactNode } from 'react'
import { Trash2, type LucideIcon } from 'lucide-react'
import { getErrorMessage } from '@/api/errors'
import { Alert } from './Alert'
import { Button } from './Button'
import type { ButtonVariant } from './buttonStyles'
import { Modal } from './Modal'

interface ConfirmDialogProps {
  open: boolean
  title: string
  /** A kérdés, pl. „Biztosan törlöd: Tej (1 l)?”. */
  children: ReactNode
  /** Kiegészítő megjegyzés a kérdés alatt. */
  note?: string
  confirmLabel?: string
  /** A művelet közbeni felirat, pl. „Törlés…”. */
  pendingLabel?: string
  confirmIcon?: LucideIcon
  /** A megerősítő gomb stílusa; törlésnél `danger` (alapértelmezés), egyébként pl. `primary`. */
  confirmVariant?: ButtonVariant
  onCancel: () => void
  /** A művelet végrehajtása; ha hibát dob, annak üzenete az ablakban jelenik meg. */
  onConfirm: () => Promise<void>
}

/**
 * Megerősítés egy (általában törlő) művelet előtt, a böngésző `confirm()`-ja helyett.
 * Művelet közben az ablak nem zárható be, a hiba az ablakban jelenik meg.
 */
export function ConfirmDialog({
  open,
  title,
  children,
  note = 'A törlés nem vonható vissza.',
  confirmLabel = 'Törlés',
  pendingLabel = 'Törlés…',
  confirmIcon = Trash2,
  confirmVariant = 'danger',
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const [isPending, setIsPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCancel = () => {
    setError(null)
    onCancel()
  }

  const handleConfirm = async () => {
    setIsPending(true)
    setError(null)
    try {
      await onConfirm()
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Modal open={open} title={title} onClose={handleCancel} dismissible={!isPending}>
      <div className="flex flex-col gap-4">
        {error && <Alert variant="error">{error}</Alert>}
        <div className="text-ink">{children}</div>
        {note && <p className="text-sm text-ink-muted">{note}</p>}
        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={handleCancel} disabled={isPending}>
            Mégse
          </Button>
          <Button variant={confirmVariant} icon={confirmIcon} isLoading={isPending} onClick={handleConfirm}>
            {isPending ? pendingLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
