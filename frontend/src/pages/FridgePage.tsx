import { useEffect, useMemo, useRef, useState } from 'react'
import { FilterX, Plus, RotateCw, Refrigerator, SearchX } from 'lucide-react'
import { foodService } from '@/api/foodService'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { DeleteFoodItemDialog } from '@/features/fridge/components/DeleteFoodItemDialog'
import { FoodItemForm } from '@/features/fridge/components/FoodItemForm'
import { FoodItemList } from '@/features/fridge/components/FoodItemList'
import { FridgeFilterBar } from '@/features/fridge/components/FridgeFilterBar'
import { countByStatus, filterFoodItems, getEditButtonId, matchesQuery } from '@/features/fridge/filterFoodItems'
import { useFoodItems } from '@/features/fridge/useFoodItems'
import { useFridgeFilters } from '@/features/fridge/useFridgeFilters'
import { useIngredients } from '@/features/fridge/useIngredients'
import type { FoodItem, FoodItemInput } from '@/types/food'

/** Az űrlap-ablak állapota: zárva, új tétel, vagy egy meglévő módosítása. */
type FormState = { mode: 'closed' } | { mode: 'add' } | { mode: 'edit'; item: FoodItem }

/**
 * Hová kerüljön a fókusz a törlés utáni újratöltés végén: egy tétel „Módosítás” gombjára,
 * vagy – ha nem maradt látható tétel – az üres állapot gombjára.
 */
type PendingFocus = { itemId: number } | 'empty-state'

/** Ennyi ideig látszik a sikeres művelet visszajelzése. */
const FEEDBACK_DURATION_MS = 5000

export function FridgePage() {
  const { items, isLoading, error, reload } = useFoodItems()
  const ingredients = useIngredients()
  const { filters, updateFilters, clearFilters } = useFridgeFilters()
  const [formState, setFormState] = useState<FormState>({ mode: 'closed' })
  const [itemToDelete, setItemToDelete] = useState<FoodItem | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const pendingFocusRef = useRef<PendingFocus | null>(null)
  /** Az éppen látható üres állapot gombja („Első élelmiszer hozzáadása” vagy „Szűrők törlése”). */
  const emptyStateActionRef = useRef<HTMLButtonElement>(null)

  const visibleItems = useMemo(() => filterFoodItems(items, filters), [items, filters])
  // A gombokon a keresésnek megfelelő tételek száma állapotonként; az összesítő a teljes hűtőre vonatkozik.
  const statusCounts = useMemo(
    () => countByStatus(items.filter((item) => matchesQuery(item, filters.query))),
    [items, filters.query],
  )

  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_DURATION_MS)
    return () => clearTimeout(timer)
  }, [feedback])

  // Törlés után, amikor a frissített lista megérkezett, a fókusz a szomszédos kártyára kerül.
  useEffect(() => {
    const target = pendingFocusRef.current
    if (target === null || isLoading) return
    pendingFocusRef.current = null
    const element =
      target === 'empty-state' ? emptyStateActionRef.current : document.getElementById(getEditButtonId(target.itemId))
    ;(element ?? emptyStateActionRef.current)?.focus()
  }, [isLoading, items])

  const openAddForm = () => setFormState({ mode: 'add' })
  const openEditForm = (item: FoodItem) => setFormState({ mode: 'edit', item })
  const closeForm = () => setFormState({ mode: 'closed' })

  const handleSave = async (input: FoodItemInput) => {
    if (formState.mode === 'edit') {
      const saved = await foodService.updateFoodItem(formState.item.id, input)
      setFeedback(`${saved.name} módosítva.`)
    } else {
      const saved = await foodService.addFoodItem(input)
      setFeedback(`${saved.name} hozzáadva.`)
    }
    closeForm()
    reload()
  }

  const handleDelete = async (item: FoodItem) => {
    await foodService.deleteFoodItem(item.id)
    // A következő látható kártya, ha nincs, az előző; ha egy sem marad, az üres állapot gombja.
    const index = visibleItems.findIndex((visible) => visible.id === item.id)
    const neighbour = visibleItems[index + 1] ?? visibleItems[index - 1]
    pendingFocusRef.current = neighbour ? { itemId: neighbour.id } : 'empty-state'
    setItemToDelete(null)
    setFeedback(`${item.name} törölve.`)
    reload()
  }

  const renderContent = () => {
    if (error) {
      return (
        <Alert variant="error" title="Nem sikerült betölteni a hűtő tartalmát">
          <p>{error}</p>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload} className="mt-3">
            Újrapróbálás
          </Button>
        </Alert>
      )
    }
    if (isLoading && items.length === 0) return <FridgeSkeleton />
    if (items.length === 0) {
      return (
        <EmptyState
          icon={Refrigerator}
          title="Üres a hűtőd"
          description="Még nincs egyetlen élelmiszer sem a hűtődben. Add hozzá az elsőt, és figyeljük a lejáratát."
          action={
            <Button ref={emptyStateActionRef} icon={Plus} onClick={openAddForm}>
              Első élelmiszer hozzáadása
            </Button>
          }
        />
      )
    }

    return (
      <>
        <FridgeSummary items={items} />
        <FridgeFilterBar filters={filters} counts={statusCounts} onChange={updateFilters} />
        {visibleItems.length > 0 ? (
          <FoodItemList items={visibleItems} onEdit={openEditForm} onDelete={setItemToDelete} />
        ) : (
          <EmptyState
            icon={SearchX}
            title="Nincs a szűrésnek megfelelő élelmiszer"
            description="Próbálj más keresőszót, vagy válassz másik állapotot."
            action={
              <Button ref={emptyStateActionRef} variant="secondary" icon={FilterX} onClick={clearFilters}>
                Szűrők törlése
              </Button>
            }
          />
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Hűtőm"
        description="A hűtődben lévő élelmiszerek, mennyiségek és lejárati dátumok."
        actions={
          <Button icon={Plus} onClick={openAddForm}>
            Új élelmiszer
          </Button>
        }
      />

      {feedback && (
        <Alert variant="info" className="mb-5">
          {feedback}
        </Alert>
      )}

      {renderContent()}

      <Modal
        open={formState.mode !== 'closed'}
        title={formState.mode === 'edit' ? 'Élelmiszer módosítása' : 'Új élelmiszer'}
        onClose={closeForm}
      >
        {formState.mode !== 'closed' && (
          <FoodItemForm
            // Másik tétel megnyitásakor az űrlap tiszta lappal indul.
            key={formState.mode === 'edit' ? formState.item.id : 'new'}
            ingredients={ingredients}
            item={formState.mode === 'edit' ? formState.item : undefined}
            onSubmit={handleSave}
            onCancel={closeForm}
          />
        )}
      </Modal>

      <DeleteFoodItemDialog
        item={itemToDelete}
        onCancel={() => setItemToDelete(null)}
        onConfirm={handleDelete}
      />
    </>
  )
}

/** A teljes hűtőre vonatkozó összesítő (a szűréstől független). */
function FridgeSummary({ items }: { items: FoodItem[] }) {
  const counts = countByStatus(items)

  return (
    <p className="mb-4 text-sm text-ink-muted">
      <span className="font-bold text-ink">{counts.all} tétel</span>
      {' · '}
      <span className={counts.expired > 0 ? 'font-bold text-danger' : undefined}>{counts.expired} lejárt</span>
      {' · '}
      <span className={counts.soon > 0 ? 'font-bold text-ink' : undefined}>{counts.soon} hamarosan lejár</span>
    </p>
  )
}

function FridgeSkeleton() {
  return (
    <div role="status" aria-label="Betöltés…">
      <div className="mb-5 h-5 w-56 animate-pulse rounded-full bg-line" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Card key={index} padding="sm" className="flex animate-pulse flex-col gap-3" aria-hidden="true">
            <div className="flex justify-between gap-3">
              <div className="h-5 w-32 rounded-full bg-line" />
              <div className="h-6 w-24 rounded-full bg-sage-soft" />
            </div>
            <div className="h-8 w-20 rounded-lg bg-line" />
            <div className="h-4 w-48 rounded-full bg-canvas" />
          </Card>
        ))}
      </div>
    </div>
  )
}
