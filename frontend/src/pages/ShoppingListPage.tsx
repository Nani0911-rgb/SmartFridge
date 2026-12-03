import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { RotateCw, ShoppingCart, Trash2 } from 'lucide-react'
import { getErrorMessage } from '@/api/errors'
import { shoppingListService } from '@/api/shoppingListService'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { formatQuantity } from '@/features/fridge/units'
import { useIngredients } from '@/features/fridge/useIngredients'
import { ShoppingListEditForm } from '@/features/shopping-list/components/ShoppingListEditForm'
import { ShoppingListItemRow } from '@/features/shopping-list/components/ShoppingListItemRow'
import { QUICK_ADD_NAME_ID, ShoppingListQuickAdd } from '@/features/shopping-list/components/ShoppingListQuickAdd'
import { getCheckboxId, groupShoppingList } from '@/features/shopping-list/groupShoppingList'
import { toShoppingListItemUpdate, type ShoppingListEditValues } from '@/features/shopping-list/shoppingListForm'
import { useShoppingList } from '@/features/shopping-list/useShoppingList'
import type { ShoppingListItem, ShoppingListItemInput } from '@/types/shopping'
import { cn } from '@/utils/cn'

/** Visszajelzés: a sikeres művelet (info) magától eltűnik, a hiba a következő műveletig látszik. */
type Notice = { variant: 'info' | 'error'; text: string }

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
  /** Folyamatban lévő kipipálások (ugyanarra a tételre közben érkező kattintást figyelmen kívül hagyjuk). */
  const pendingToggles = useRef(new Set<number>())
  const pendingFocusRef = useRef<PendingFocus | null>(null)

  const { toBuy, bought } = useMemo(() => groupShoppingList(items), [items])

  useEffect(() => {
    if (notice?.variant !== 'info') return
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

  const renderList = () => {
    if (items.length === 0) {
      return (
        <EmptyState
          icon={ShoppingCart}
          title="Üres a bevásárlólista"
          description="Vedd fel, amit meg kell venned, a fenti sorban – vagy tedd fel egy recept hiányzó hozzávalóit."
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
                {/* #5: ide kerül majd az „Áthelyezés a hűtőbe” gomb. */}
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
        <Alert variant="error" title="Nem sikerült betölteni a bevásárlólistát">
          <p>{error}</p>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload} className="mt-3">
            Újrapróbálás
          </Button>
        </Alert>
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
  /** A „Megvásárolva” csoport halványabb. */
  muted?: boolean
  actions?: ReactNode
  children: ReactNode
}

function ShoppingListGroup({ title, count, muted = false, actions, children }: ShoppingListGroupProps) {
  return (
    <section aria-label={title} className={cn(muted && 'opacity-80')}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          {title}
          <span className="min-w-7 rounded-full bg-sage-soft px-2 text-center text-sm font-bold text-primary">
            {count}
          </span>
        </h2>
        {actions && <div className="flex gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  )
}

function ShoppingListSkeleton() {
  return (
    <div role="status" aria-label="Betöltés…" className="flex animate-pulse flex-col gap-2">
      <div className="mb-4 h-16 rounded-2xl bg-surface" />
      <div className="mb-1 h-6 w-48 rounded-full bg-line" />
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="h-14 rounded-2xl bg-surface" aria-hidden="true" />
      ))}
    </div>
  )
}
