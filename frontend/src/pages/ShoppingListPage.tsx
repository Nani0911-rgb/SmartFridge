import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Refrigerator, ShoppingCart, Trash2 } from 'lucide-react'
import { getErrorMessage } from '@/api/errors'
import { shoppingListService } from '@/api/shoppingListService'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { LoadError } from '@/components/ui/LoadError'
import { LoadingState, Skeleton } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { ROUTES } from '@/constants/routes'
import { formatQuantity } from '@/features/fridge/units'
import { useIngredients } from '@/features/fridge/useIngredients'
import { MoveToFridgeDialog } from '@/features/shopping-list/components/MoveToFridgeDialog'
import { ShoppingListEditForm } from '@/features/shopping-list/components/ShoppingListEditForm'
import { ShoppingListItemRow } from '@/features/shopping-list/components/ShoppingListItemRow'
import { QUICK_ADD_NAME_ID, ShoppingListQuickAdd } from '@/features/shopping-list/components/ShoppingListQuickAdd'
import { getCheckboxId, groupShoppingList } from '@/features/shopping-list/groupShoppingList'
import type { MoveToFridgeResult } from '@/features/shopping-list/moveToFridge'
import { toShoppingListItemUpdate, type ShoppingListEditValues } from '@/features/shopping-list/shoppingListForm'
import { useShoppingList } from '@/features/shopping-list/useShoppingList'
import type { ShoppingListItem, ShoppingListItemInput } from '@/types/shopping'
import { cn } from '@/utils/cn'

/**
 * Visszajelzés: a sikeres művelet (info) magától eltűnik, a hiba a következő műveletig látszik.
 * A linkes visszajelzés (pl. „Hűtőm megnyitása”) szintén megmarad, hogy legyen idő rákattintani.
 */
type Notice = { variant: 'info' | 'error'; text: string; link?: { to: string; label: string } }

/** Hová kerüljön a fókusz a következő renderelés után: egy tétel jelölőnégyzetére, vagy a beviteli sorra. */
type PendingFocus = { itemId: number } | 'quick-add'

const FEEDBACK_DURATION_MS = 5000

const replaceItem = (saved: ShoppingListItem) => (items: ShoppingListItem[]) =>
  items.map((item) => (item.id === saved.id ? saved : item))

export function ShoppingListPage() {
  const { items, isLoading, error, reload, setItems } = useShoppingList()
  const ingredients = useIngredients()
  const [notice, setNotice] = useState<Notice | null>(null)
  const [itemToEdit, setItemToEdit] = useState<ShoppingListItem | null>(null)
  const [itemToDelete, setItemToDelete] = useState<ShoppingListItem | null>(null)
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false)
  const [isMoveDialogOpen, setIsMoveDialogOpen] = useState(false)
  /** Folyamatban lévő kipipálások (ugyanarra a tételre közben érkező kattintást figyelmen kívül hagyjuk). */
  const pendingToggles = useRef(new Set<number>())
  const pendingFocusRef = useRef<PendingFocus | null>(null)

  const { toBuy, bought } = useMemo(() => groupShoppingList(items), [items])

  useEffect(() => {
    if (notice?.variant !== 'info' || notice.link) return
    const timer = setTimeout(() => setNotice(null), FEEDBACK_DURATION_MS)
    return () => clearTimeout(timer)
  }, [notice])

  // A lista változása után (a tétel másik csoportba került, vagy törlődött) a fókusz a kért helyre kerül.
  useEffect(() => {
    const target = pendingFocusRef.current
    if (target === null) return
    pendingFocusRef.current = null
    const id = target === 'quick-add' ? QUICK_ADD_NAME_ID : getCheckboxId(target.itemId)
    ;(document.getElementById(id) ?? document.getElementById(QUICK_ADD_NAME_ID))?.focus()
  }, [items])

  const handleAdd = async (input: ShoppingListItemInput) => {
    const saved = await shoppingListService.addItem(input)
    setItems((current) => [...current, saved])
    setNotice({ variant: 'info', text: `${saved.ingredientName} felkerült a listára.` })
  }

  /** Optimista kipipálás: azonnal átkerül a másik csoportba; hiba esetén visszaáll. */
  const handleToggle = async (item: ShoppingListItem) => {
    if (pendingToggles.current.has(item.id)) return
    pendingToggles.current.add(item.id)

    // A jelölőnégyzet a másik csoportba kerülve újra létrejön: a fókuszt utána visszaadjuk neki.
    const keepFocus = document.activeElement?.id === getCheckboxId(item.id)
    if (keepFocus) pendingFocusRef.current = { itemId: item.id }
    setNotice(null)
    setItems(replaceItem({ ...item, isChecked: !item.isChecked }))

    try {
      const saved = await shoppingListService.toggleItem(item.id)
      setItems(replaceItem(saved))
    } catch (caught) {
      if (keepFocus) pendingFocusRef.current = { itemId: item.id }
      setItems(replaceItem(item))
      setNotice({
        variant: 'error',
        text: `Nem sikerült ${item.isChecked ? 'visszavonni a kipipálást' : 'kipipálni'}: ${item.ingredientName}. ${getErrorMessage(caught)}`,
      })
    } finally {
      pendingToggles.current.delete(item.id)
    }
  }

  const handleEdit = async (values: ShoppingListEditValues) => {
    if (!itemToEdit) return
    // A kipipáltság a tétel aktuális állapota (közben változhatott).
    const current = items.find((item) => item.id === itemToEdit.id) ?? itemToEdit
    const saved = await shoppingListService.updateItem(current.id, toShoppingListItemUpdate(values, current.isChecked))
    setItems(replaceItem(saved))
    setItemToEdit(null)
    setNotice({ variant: 'info', text: `${saved.ingredientName} módosítva.` })
  }

  const handleDelete = async (item: ShoppingListItem) => {
    await shoppingListService.deleteItem(item.id)
    // A következő látható tétel, ha nincs, az előző; ha egy sem marad, a beviteli sor.
    const visible = [...toBuy, ...bought]
    const index = visible.findIndex((candidate) => candidate.id === item.id)
    const neighbour = visible[index + 1] ?? visible[index - 1]
    pendingFocusRef.current = neighbour ? { itemId: neighbour.id } : 'quick-add'
    setItemToDelete(null)
    setItems((current) => current.filter((candidate) => candidate.id !== item.id))
    setNotice({ variant: 'info', text: `${item.ingredientName} törölve.` })
  }

  /** A megvásárolt tételek törlése egyenként (nincs tömeges végpont); a sikeresek akkor is törlődnek, ha egy elakad. */
  const handleClearBought = async () => {
    const toDelete = bought
    for (const item of toDelete) {
      await shoppingListService.deleteItem(item.id)
      setItems((current) => current.filter((candidate) => candidate.id !== item.id))
    }
    pendingFocusRef.current = 'quick-add'
    setIsClearDialogOpen(false)
    setNotice({ variant: 'info', text: `${toDelete.length} megvásárolt tétel törölve.` })
  }

  /**
   * Minden áthelyezési futás után (részleges sikernél is): a hűtőbe került és a listáról törölt
   * tételek lekerülnek a listáról, és a visszajelzés mutatja, hány termék került át.
   */
  const handleMoved = (results: MoveToFridgeResult[]) => {
    const movedIds = new Set(results.filter((result) => result.status === 'moved').map((result) => result.item.id))
    if (movedIds.size === 0) return
    setItems((current) => current.filter((item) => !movedIds.has(item.id)))
    setNotice({
      variant: 'info',
      text: `${movedIds.size} termék a hűtőbe került.`,
      link: { to: ROUTES.fridge, label: 'Hűtőm megnyitása' },
    })
    // Ha nem marad kipipált tétel, a megnyitó gomb eltűnik: bezáráskor a fókusz a beviteli sorra kerül.
    if (bought.every((item) => movedIds.has(item.id))) pendingFocusRef.current = 'quick-add'
  }

  const renderList = () => {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={ShoppingCart}
          title="Üres a bevásárlólista"
          description="Vedd fel, amit meg kell venned, a fenti sorban – vagy tedd fel egy recept hiányzó hozzávalóit."
          action={
            <Link to={ROUTES.recipes} className={buttonStyles({ variant: 'secondary' })}>
              Receptek böngészése
            </Link>
          }
        />
      )
    }

    const renderItems = (group: ShoppingListItem[]) => (
      <ul className="flex flex-col gap-2">
        {group.map((item) => (
          <li key={item.id}>
            <ShoppingListItemRow
              item={item}
              onToggle={handleToggle}
              onEdit={setItemToEdit}
              onDelete={setItemToDelete}
            />
          </li>
        ))}
      </ul>
    )

    return (
      <div className="flex flex-col gap-8">
        <ShoppingListGroup title="Megvásárolandó" count={toBuy.length}>
          {toBuy.length > 0 ? (
            renderItems(toBuy)
          ) : (
            <p className="text-sm text-ink-muted">Mindent megvettél a listáról.</p>
          )}
        </ShoppingListGroup>

        <ShoppingListGroup
          title="Megvásárolva"
          count={bought.length}
          muted
          actions={
            bought.length > 0 && (
              <>
                <Button variant="secondary" size="sm" icon={Refrigerator} onClick={() => setIsMoveDialogOpen(true)}>
                  Áthelyezés a hűtőbe
                </Button>
                <Button variant="ghost" size="sm" icon={Trash2} onClick={() => setIsClearDialogOpen(true)}>
                  Megvásároltak törlése
                </Button>
              </>
            )
          }
        >
          {bought.length > 0 ? (
            renderItems(bought)
          ) : (
            <p className="text-sm text-ink-muted">Még nincs kipipált tétel.</p>
          )}
        </ShoppingListGroup>
      </div>
    )
  }

  const renderContent = () => {
    if (error) {
      return (
        <LoadError title="Nem sikerült betölteni a bevásárlólistát" message={error} onRetry={reload} isRetrying={isLoading} />
      )
    }
    if (isLoading && items.length === 0) return <ShoppingListSkeleton />

    return (
      <>
        <ShoppingListQuickAdd ingredients={ingredients} onAdd={handleAdd} />
        {renderList()}
      </>
    )
  }

  const ingredientToEdit = itemToEdit ? ingredients.find((i) => i.id === itemToEdit.ingredientId) : undefined

  return (
    <>
      <PageHeader title="Bevásárlólista" description="Amit legközelebb meg kell venned." />

      {notice && (
        <Alert variant={notice.variant} className="mb-5">
          {notice.text}
          {notice.link && (
            <>
              {' '}
              <Link to={notice.link.to} className="font-bold text-primary underline-offset-2 hover:underline">
                {notice.link.label}
              </Link>
            </>
          )}
        </Alert>
      )}

      {renderContent()}

      <Modal open={itemToEdit !== null} title="Tétel módosítása" onClose={() => setItemToEdit(null)}>
        {itemToEdit && (
          <ShoppingListEditForm
            key={itemToEdit.id}
            item={itemToEdit}
            ingredient={ingredientToEdit}
            onSubmit={handleEdit}
            onCancel={() => setItemToEdit(null)}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={itemToDelete !== null}
        title="Tétel törlése"
        onCancel={() => setItemToDelete(null)}
        onConfirm={async () => {
          if (itemToDelete) await handleDelete(itemToDelete)
        }}
      >
        {itemToDelete && (
          <p>
            Biztosan törlöd a listáról:{' '}
            <strong>
              {itemToDelete.ingredientName} ({formatQuantity(itemToDelete.quantity, itemToDelete.unit)})
            </strong>
            ?
          </p>
        )}
      </ConfirmDialog>

      {isMoveDialogOpen && (
        <MoveToFridgeDialog
          items={bought}
          onClose={() => setIsMoveDialogOpen(false)}
          onMoved={handleMoved}
          onCompleted={() => setIsMoveDialogOpen(false)}
        />
      )}

      <ConfirmDialog
        open={isClearDialogOpen}
        title="Megvásárolt tételek törlése"
        onCancel={() => setIsClearDialogOpen(false)}
        onConfirm={handleClearBought}
      >
        <p>
          Biztosan törlöd a listáról a <strong>{bought.length} megvásárolt tételt</strong>?
        </p>
      </ConfirmDialog>
    </>
  )
}

interface ShoppingListGroupProps {
  title: string
  count: number
  /** A „Megvásárolva” csoport címe halványabb (a tételek maguk is áthúzva, halványan látszanak). */
  muted?: boolean
  actions?: ReactNode
  children: ReactNode
}

function ShoppingListGroup({ title, count, muted = false, actions, children }: ShoppingListGroupProps) {
  return (
    <section aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className={cn('flex items-center gap-2 text-lg font-bold', muted && 'text-ink-muted')}>
          {title}
          <span className="min-w-7 rounded-full bg-sage-soft px-2 text-center text-sm font-bold text-primary">
            {count}
          </span>
        </h2>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

/** A gyors hozzáadás és az első csoport helyén áll, így betöltés után nem ugrik az elrendezés. */
function ShoppingListSkeleton() {
  return (
    <LoadingState className="flex flex-col gap-2">
      <Skeleton className="mb-4 h-16 rounded-2xl bg-surface" />
      <Skeleton className="mb-1 h-6 w-48" />
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-14 rounded-2xl bg-surface" />
      ))}
    </LoadingState>
  )
}
