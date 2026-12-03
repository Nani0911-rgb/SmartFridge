import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { ShoppingCart } from 'lucide-react'
import { getErrorMessage } from '@/api/errors'
import { recipeService } from '@/api/recipeService'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { ROUTES } from '@/constants/routes'
import { formatQuantity, normalizeUnit } from '@/features/fridge/units'
import type { ShoppingListItem } from '@/types/shopping'
import type { MissingShoppingInfo } from '../missingOnShoppingList'

type Notice = { variant: 'success'; count: number } | { variant: 'error'; message: string }

interface AddMissingToShoppingListProps {
  recipeId: number
  /** A hiányzó hozzávalók a bevásárlólistával összevetve (legalább egy). */
  missingInfo: MissingShoppingInfo[]
  /** Betöltődött-e már a bevásárlólista (addig nem tudjuk, mi van fent, ezért a gomb tiltott). */
  isShoppingListReady: boolean
  /** Sikeres felvétel után a módosult és új tételekkel hívódik. */
  onAdded: (affected: ShoppingListItem[]) => void
}

const shoppingListLink = (
  <Link to={ROUTES.shoppingList} className="font-bold text-primary underline-offset-2 hover:underline">
    Bevásárlólista megnyitása
  </Link>
)

/** Egy tétel mennyisége a saját (backendtől kapott) egységében; a `liter` írásmódot `l`-ként mutatja. */
const formatItemQuantity = (quantity: number, unit: string) => formatQuantity(quantity, normalizeUnit(unit) ?? 'g')

/**
 * „Hiányzók a bevásárlólistára”: ha már van fent valami a hiányzókból, előbb megerősítést kér
 * (a végpont a meglévő tételekhez újra hozzáadja a teljes hiányt); ha minden fent van, gomb helyett
 * ezt jelzi. Mentés közben a gomb tiltott, így a dupla kattintás sem küld két kérést.
 */
export function AddMissingToShoppingList({
  recipeId,
  missingInfo,
  isShoppingListReady,
  onAdded,
}: AddMissingToShoppingListProps) {
  const [isSaving, setIsSaving] = useState(false)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  /** Azonnali védelem a dupla kattintás ellen (az állapot csak a következő renderelésben frissül). */
  const isSavingRef = useRef(false)

  const allOnList = missingInfo.every((info) => info.status === 'on-list')
  const toAdd = missingInfo.filter((info) => info.status !== 'on-list')
  const alreadyOnList = missingInfo.filter((info) => info.status === 'on-list')
  const needsConfirmation = missingInfo.some((info) => info.mergeTarget !== null)

  /** A kérés; hibánál továbbdobja (a megerősítő ablak a saját helyén mutatja). */
  const addMissing = async () => {
    if (isSavingRef.current) return
    isSavingRef.current = true
    setIsSaving(true)
    setNotice(null)
    try {
      const affected = await recipeService.addMissingToShoppingList(recipeId)
      onAdded(affected)
      setNotice({ variant: 'success', count: affected.length })
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }

  const handleClick = async () => {
    if (needsConfirmation) {
      setIsConfirmOpen(true)
      return
    }
    try {
      await addMissing()
    } catch (error) {
      setNotice({ variant: 'error', message: getErrorMessage(error) })
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
      {notice?.variant === 'success' && (
        <Alert variant="info">
          {notice.count} tétel a bevásárlólistára került. {shoppingListLink}
        </Alert>
      )}
      {notice?.variant === 'error' && <Alert variant="error">{notice.message}</Alert>}

      {allOnList ? (
        <p className="flex items-start gap-2 text-sm text-ink-muted">
          <ShoppingCart size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Minden hiányzó hozzávaló a bevásárlólistán van.
            {notice?.variant !== 'success' && <> {shoppingListLink}</>}
          </span>
        </p>
      ) : (
        <Button
          icon={ShoppingCart}
          isLoading={isSaving}
          disabled={!isShoppingListReady}
          onClick={handleClick}
          className="self-start"
        >
          {isSaving ? 'Mentés…' : 'Hiányzók a bevásárlólistára'}
        </Button>
      )}

      <ConfirmDialog
        open={isConfirmOpen}
        title="Hiányzók a bevásárlólistára"
        confirmLabel="Felvétel a listára"
        pendingLabel="Mentés…"
        confirmIcon={ShoppingCart}
        confirmVariant="primary"
        note="A már fent lévő tételekhez a teljes hiányzó mennyiség hozzáadódik."
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={async () => {
          await addMissing()
          setIsConfirmOpen(false)
        }}
      >
        <div className="flex flex-col gap-4 text-sm">
          {toAdd.length > 0 && (
            <div>
              <p className="mb-1.5 font-bold">Felkerül a listára:</p>
              <ul className="flex flex-col gap-1">
                {toAdd.map((info) => (
                  <li key={info.missing.ingredientId}>
                    <strong>{info.missing.ingredientName}</strong>:{' '}
                    {formatQuantity(info.missing.missingQuantity, info.missing.unit)}
                    {info.mergeTarget && info.quantityAfterAdd !== null && (
                      <span className="text-ink-muted">
                        {' '}
                        (a listán lévőhöz adódik: {formatItemQuantity(info.mergeTarget.quantity, info.mergeTarget.unit)} →{' '}
                        {formatItemQuantity(info.quantityAfterAdd, info.mergeTarget.unit)})
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {alreadyOnList.length > 0 && (
            <div>
              <p className="mb-1.5 font-bold">Már a listán van, a mennyisége növekedni fog:</p>
              <ul className="flex flex-col gap-1">
                {alreadyOnList.map((info) => (
                  <li key={info.missing.ingredientId}>
                    <strong>{info.missing.ingredientName}</strong>:{' '}
                    {formatItemQuantity(info.mergeTarget!.quantity, info.mergeTarget!.unit)} →{' '}
                    {formatItemQuantity(info.quantityAfterAdd!, info.mergeTarget!.unit)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </ConfirmDialog>
    </div>
  )
}
