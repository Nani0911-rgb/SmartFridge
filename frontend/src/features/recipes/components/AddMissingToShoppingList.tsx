import { useRef, useState, type ReactNode } from 'react'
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
import { describeAddResult, type MissingShoppingInfo } from '../missingOnShoppingList'

type Notice =
  /** `nothingAdded`: a backend üres listát adott (minden hiányzó már fent volt). */
  | { variant: 'success'; message: string; nothingAdded: boolean }
  | { variant: 'error'; message: string }

interface AddMissingToShoppingListProps {
  recipeId: number
  /** A hiányzó hozzávalók a bevásárlólistával összevetve (legalább egy). */
  missingInfo: MissingShoppingInfo[]
  /** Betöltődött-e már a bevásárlólista (addig nem tudjuk, mi van fent, ezért a gomb tiltott). */
  isShoppingListReady: boolean
  /** Sikeres felvétel után a módosult és új tételekkel hívódik (üres, ha semmi sem változott). */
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
 * „Hiányzók a bevásárlólistára”: ha már van fent valami a hiányzókból, előbb megerősítést kér, és
 * pontosan megmutatja, mi kerül fel újonnan, minek nő a mennyisége (mennyivel), és miből van már
 * elég fent (a végpont a fent lévőt beszámítja, csak a különbséget adja hozzá). Ha minden fent van,
 * gomb helyett ezt jelzi. Mentés közben a gomb tiltott, így a dupla kattintás sem küld két kérést.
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
  const newItems = missingInfo.filter((info) => info.status === 'new')
  const increased = missingInfo.filter((info) => info.status === 'partial')
  const alreadyOnList = missingInfo.filter((info) => info.status === 'on-list')
  const nothingAddedNotice = notice?.variant === 'success' && notice.nothingAdded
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
      setNotice({
        variant: 'success',
        message: describeAddResult(affected, missingInfo),
        nothingAdded: affected.length === 0,
      })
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
          {notice.message} {shoppingListLink}
        </Alert>
      )}
      {notice?.variant === 'error' && <Alert variant="error">{notice.message}</Alert>}

      {allOnList ? (
        // Ha épp ezt jeleztük vissza, ne ismételjük meg.
        !nothingAddedNotice && (
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <ShoppingCart size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Minden hiányzó hozzávaló a bevásárlólistán van.
              {notice?.variant !== 'success' && <> {shoppingListLink}</>}
            </span>
          </p>
        )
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
        note="A listán már fent lévő mennyiséget beszámítjuk: csak a különbség kerül fel."
        onCancel={() => setIsConfirmOpen(false)}
        onConfirm={async () => {
          await addMissing()
          setIsConfirmOpen(false)
        }}
      >
        <div className="flex flex-col gap-4 text-sm">
          {newItems.length > 0 && (
            <ConfirmSection title="Új tételként felkerül:">
              {newItems.map((info) => (
                <li key={info.missing.ingredientId}>
                  <strong>{info.missing.ingredientName}</strong>:{' '}
                  {formatQuantity(info.missing.missingQuantity, info.missing.unit)}
                </li>
              ))}
            </ConfirmSection>
          )}
          {increased.length > 0 && (
            <ConfirmSection title="Nő a mennyisége a listán:">
              {increased.map((info) => (
                <li key={info.missing.ingredientId}>
                  <strong>{info.missing.ingredientName}</strong>:{' '}
                  {formatItemQuantity(info.mergeTarget!.quantity, info.mergeTarget!.unit)} →{' '}
                  {formatItemQuantity(info.quantityAfterAdd!, info.mergeTarget!.unit)}{' '}
                  <span className="text-ink-muted">
                    (+{formatItemQuantity(info.addedQuantity!, info.mergeTarget!.unit)})
                  </span>
                </li>
              ))}
            </ConfirmSection>
          )}
          {alreadyOnList.length > 0 && (
            <ConfirmSection title="Már elég van a listán, nem változik:">
              {alreadyOnList.map((info) => (
                <li key={info.missing.ingredientId}>
                  <strong>{info.missing.ingredientName}</strong>: kell{' '}
                  {formatQuantity(info.missing.missingQuantity, info.missing.unit)}, a listán{' '}
                  {formatItemQuantity(info.onListQuantity, info.mergeTarget!.unit)}
                </li>
              ))}
            </ConfirmSection>
          )}
        </div>
      </ConfirmDialog>
    </div>
  )
}

function ConfirmSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 font-bold">{title}</p>
      <ul className="flex flex-col gap-1">{children}</ul>
    </div>
  )
}
