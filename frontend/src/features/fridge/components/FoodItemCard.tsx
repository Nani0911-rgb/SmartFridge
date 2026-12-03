import { CalendarDays, Flame, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { FoodItem } from '@/types/food'
import { cn } from '@/utils/cn'
import { formatNumber } from '@/utils/number'
import { formatDate, formatExpiration, getDaysUntilExpiration, getExpirationStatus } from '../expiration'
import { getEditButtonId } from '../filterFoodItems'
import { getCaloriesPerPiece } from '../pieceCalories'
import { getCalorieBase, getUnitCategory } from '../units'
import { ExpirationBadge } from './ExpirationBadge'

interface FoodItemCardProps {
  item: FoodItem
  /** Egy darab tömege grammban (darabos tételnél, ha ismert) – ekkor a kártya a darabonkénti kalóriát is mutatja (#12). */
  gramsPerPiece?: number | null
  today?: Date
  /** Ha meg van adva, megjelenik a „Módosítás” gomb. */
  onEdit?: (item: FoodItem) => void
  /** Ha meg van adva, megjelenik a „Törlés” gomb. */
  onDelete?: (item: FoodItem) => void
}

/** Egy hűtőtétel: név, mennyiség, lejárat, kalória, és opcionálisan a műveletek. */
export function FoodItemCard({ item, gramsPerPiece, today, onEdit, onDelete }: FoodItemCardProps) {
  const daysLeft = getDaysUntilExpiration(item.expirationDate, today)
  const status = getExpirationStatus(daysLeft)
  const calorieBase = getCalorieBase(item.unit)
  const caloriesPerPiece =
    getUnitCategory(item.unit) === 'count' && gramsPerPiece != null && gramsPerPiece > 0
      ? getCaloriesPerPiece(item.caloriesPer100, gramsPerPiece)
      : null
  const expirationLabel = formatExpiration(item.expirationDate, daysLeft)
  const expirationDate = formatDate(item.expirationDate)
  // Távoli lejáratnál a badge már a dátumot mutatja, ott nem ismételjük meg.
  const showDateRow = expirationLabel !== expirationDate

  return (
    <Card padding="sm" className={cn('flex h-full flex-col gap-3', status === 'expired' && 'border-danger/30')}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-bold wrap-break-word">{item.name}</h3>
        <ExpirationBadge expirationDate={item.expirationDate} today={today} />
      </div>

      <p className="text-2xl font-extrabold tracking-tight">
        {formatNumber(item.quantity)}{' '}
        <span className="text-base font-semibold text-ink-muted">{item.unit}</span>
      </p>

      <div className="mt-auto flex items-end justify-between gap-3">
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
          {showDateRow && (
            <div className="flex items-center gap-1.5">
              <dt>
                <CalendarDays size={15} aria-hidden="true" />
                <span className="sr-only">Lejárati dátum:</span>
              </dt>
              <dd>
                <time dateTime={item.expirationDate}>{expirationDate}</time>
              </dd>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <dt>
              <Flame size={15} aria-hidden="true" />
              <span className="sr-only">Energiatartalom:</span>
            </dt>
            <dd>
              {formatNumber(item.caloriesPer100)} kcal/{calorieBase}
              {caloriesPerPiece != null && <> · kb. {formatNumber(Math.round(caloriesPerPiece))} kcal/db</>}
            </dd>
          </div>
        </dl>

        {(onEdit || onDelete) && (
          <div className="-mr-2 -mb-2 flex shrink-0 gap-1">
            {onEdit && (
              <Button
                id={getEditButtonId(item.id)}
                variant="ghost"
                size="icon"
                icon={Pencil}
                aria-label={`${item.name} módosítása`}
                title="Módosítás"
                onClick={() => onEdit(item)}
              />
            )}
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                icon={Trash2}
                aria-label={`${item.name} törlése`}
                title="Törlés"
                onClick={() => onDelete(item)}
              />
            )}
          </div>
        )}
      </div>
    </Card>
  )
}
