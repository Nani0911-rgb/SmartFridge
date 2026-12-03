import type { IsoDateString } from '@/types/common'
import { cn } from '@/utils/cn'
import { formatExpiration, getDaysUntilExpiration, getExpirationStatus, type ExpirationStatus } from '../expiration'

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

interface ExpirationBadgeProps {
  expirationDate: IsoDateString
  today?: Date
  className?: string
}

/** Lejárati jelvény az állapot színével, pl. „Lejárt 2 napja”, „Holnap jár le” (a Hűtőm kártyáin és a kezdőlapon). */
export function ExpirationBadge({ expirationDate, today, className }: ExpirationBadgeProps) {
  const daysLeft = getDaysUntilExpiration(expirationDate, today)
  const status = getExpirationStatus(daysLeft)

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
        badgeStyles[status],
        className,
      )}
    >
      <span className={cn('size-1.5 rounded-full', badgeDots[status])} aria-hidden="true" />
      <span className="sr-only">Lejárat: </span>
      {formatExpiration(expirationDate, daysLeft)}
    </span>
  )
}
