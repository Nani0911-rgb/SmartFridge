import { cn } from '@/utils/cn'
import { formatUnreadCount, getUnreadLabel } from '../unreadBadge'

interface UnreadBadgeProps {
  count: number
  className?: string
}

/**
 * Olvasatlan értesítések száma (9 felett „9+”), pl. „3 olvasatlan értesítés” felirattal.
 * 0-nál nem jelenik meg. A felirat a befoglaló link nevébe is bekerül.
 */
export function UnreadBadge({ count, className }: UnreadBadgeProps) {
  if (count <= 0) return null
  return (
    <>
      {/* A szóköz a link nevében elválasztja a feliratot („Értesítések 3 olvasatlan…”); flexben nem látszik. */}
      {' '}
      <span
        role="img"
        aria-label={getUnreadLabel(count)}
        className={cn(
          'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-peach px-1.5 text-xs leading-none font-bold text-ink',
          className,
        )}
      >
        {formatUnreadCount(count)}
      </span>
    </>
  )
}
