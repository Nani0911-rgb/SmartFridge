import { useEffect, useState } from 'react'
import { Plus, RotateCw, Refrigerator } from 'lucide-react'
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
import { getDaysUntilExpiration, getExpirationStatus } from '@/features/fridge/expiration'
import { useFoodItems } from '@/features/fridge/useFoodItems'
import { useIngredients } from '@/features/fridge/useIngredients'
import type { FoodItem, FoodItemInput } from '@/types/food'

/** Az űrlap-ablak állapota: zárva, új tétel, vagy egy meglévő módosítása. */
type FormState = { mode: 'closed' } | { mode: 'add' } | { mode: 'edit'; item: FoodItem }

/** Ennyi ideig látszik a sikeres művelet visszajelzése. */
const FEEDBACK_DURATION_MS = 5000

export function FridgePage() {
  const { items, isLoading, error, reload } = useFoodItems()
  const ingredients = useIngredients()
  const [formState, setFormState] = useState<FormState>({ mode: 'closed' })
  const [itemToDelete, setItemToDelete] = useState<FoodItem | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)

  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_DURATION_MS)
    return () => clearTimeout(timer)
  }, [feedback])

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
    setItemToDelete(null)
    setFeedback(`${item.name} törölve.`)
    reload()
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

      {error ? (
        <Alert variant="error" title="Nem sikerült betölteni a hűtő tartalmát">
          <p>{error}</p>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload} className="mt-3">
            Újrapróbálás
          </Button>
        </Alert>
      ) : isLoading && items.length === 0 ? (
        <FridgeSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Refrigerator}
          title="Üres a hűtőd"
          description="Még nincs egyetlen élelmiszer sem a hűtődben. Add hozzá az elsőt, és figyeljük a lejáratát."
          action={
            <Button icon={Plus} onClick={openAddForm}>
              Első élelmiszer hozzáadása
            </Button>
          }
        />
      ) : (
        <>
          <FridgeSummary items={items} />
          <FoodItemList items={items} onEdit={openEditForm} onDelete={setItemToDelete} />
        </>
      )}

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

function FridgeSummary({ items }: { items: FoodItem[] }) {
  const today = new Date()
  let expired = 0
  let soon = 0
  for (const item of items) {
    const status = getExpirationStatus(getDaysUntilExpiration(item.expirationDate, today))
    if (status === 'expired') expired++
    else if (status === 'soon') soon++
  }

  return (
    <p className="mb-5 text-sm text-ink-muted">
      <span className="font-bold text-ink">{items.length} tétel</span>
      {' · '}
      <span className={expired > 0 ? 'font-bold text-danger' : undefined}>{expired} lejárt</span>
      {' · '}
      <span className={soon > 0 ? 'font-bold text-ink' : undefined}>{soon} hamarosan lejár</span>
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
