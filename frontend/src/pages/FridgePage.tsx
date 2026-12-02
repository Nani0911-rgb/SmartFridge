import { Plus, RotateCw, Refrigerator } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { FoodItemList } from '@/features/fridge/components/FoodItemList'
import { getDaysUntilExpiration, getExpirationStatus } from '@/features/fridge/expiration'
import { useFoodItems } from '@/features/fridge/useFoodItems'
import type { FoodItem } from '@/types/food'

export function FridgePage() {
  const { items, isLoading, error, reload } = useFoodItems()

  return (
    <>
      <PageHeader
        title="Hűtőm"
        description="A hűtődben lévő élelmiszerek, mennyiségek és lejárati dátumok."
        actions={
          <Button icon={Plus} disabled>
            Új élelmiszer
          </Button>
        }
      />

      {isLoading ? (
        <FridgeSkeleton />
      ) : error ? (
        <Alert variant="error" title="Nem sikerült betölteni a hűtő tartalmát">
          <p>{error}</p>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload} className="mt-3">
            Újrapróbálás
          </Button>
        </Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Refrigerator}
          title="Üres a hűtőd"
          description="Még nincs egyetlen élelmiszer sem a hűtődben. Hamarosan itt tudsz majd újat hozzáadni."
        />
      ) : (
        <>
          <FridgeSummary items={items} />
          <FoodItemList items={items} />
        </>
      )}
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
    <p className="mb-5 text-sm text-ink-muted" role="status">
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
