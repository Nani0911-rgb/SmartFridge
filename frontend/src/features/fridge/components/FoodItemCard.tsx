import { CalendarDays, Flame } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { FoodItem, Unit } from '@/types/food'
import { cn } from '@/utils/cn'
import {
  formatDate,
  formatExpiration,
  getDaysUntilExpiration,
  getExpirationStatus,
  type ExpirationStatus,
} from '../expiration'

const quantityFormatter = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 })

/** A backend `caloriesPer100` értéke térfogatnál 100 ml-re, egyébként 100 g-ra vonatkozik. */
const VOLUME_UNITS: readonly Unit[] = ['l', 'dl', 'cl', 'ml']

const badgeStyles: Record<ExpirationStatus, string> = {
  expired: 'bg-danger-soft text-danger',
  soon: 'bg-peach-soft text-ink',
  ok: 'bg-sage-soft text-primary',
}

const badgeDots: Record<ExpirationStatus, string> = {
  expired: 'bg-danger',
  soon: 'bg-peach',
  ok: 'bg-primary',
}

interface FoodItemCardProps {
  item: FoodItem
  today?: Date
}

/** Egy hűtőtétel: név, mennyiség, lejárat és kalória. */
export function FoodItemCard({ item, today }: FoodItemCardProps) {
  const daysLeft = getDaysUntilExpiration(item.expirationDate, today)
  const status = getExpirationStatus(daysLeft)
  const calorieBase = VOLUME_UNITS.includes(item.unit) ? '100 ml' : '100 g'
  const expirationLabel = formatExpiration(item.expirationDate, daysLeft)
  const expirationDate = formatDate(item.expirationDate)
  // Távoli lejáratnál a badge már a dátumot mutatja, ott nem ismételjük meg.
  const showDateRow = expirationLabel !== expirationDate

  return (
    <Card padding="sm" className={cn('flex h-full flex-col gap-3', status === 'expired' && 'border-danger/30')}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 font-bold wrap-break-word">{item.name}</h3>
        <span
          className={cn(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
            badgeStyles[status],
          )}
        >
          <span className={cn('size-1.5 rounded-full', badgeDots[status])} aria-hidden="true" />
          <span className="sr-only">Lejárat: </span>
          {expirationLabel}
        </span>
      </div>

      <p className="text-2xl font-extrabold tracking-tight">
        {quantityFormatter.format(item.quantity)}{' '}
        <span className="text-base font-semibold text-ink-muted">{item.unit}</span>
      </p>

      <dl className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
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
            {quantityFormatter.format(item.caloriesPer100)} kcal/{calorieBase}
          </dd>
        </div>
      </dl>
    </Card>
  )
}
