import { Link } from 'react-router'
import { Check, Refrigerator, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { AppNotification } from '@/types/notification'
import { cn } from '@/utils/cn'
import { formatDateTime, formatRelativeTime } from '@/utils/relativeTime'
import { getDismissButtonId, getFridgeSearchPath } from '../notificationLinks'

interface NotificationItemProps {
  notification: AppNotification
  /** Az értesítésre kattintva (a Hűtőmre navigálás előtt), és az „Olvasottnak jelölés” gombbal. */
  onMarkAsRead: (notification: AppNotification) => void
  onDismiss: (notification: AppNotification) => void
}

/**
 * Egy értesítés: olvasatlannál pont és félkövér üzenet. Ha a hűtőtétel még megvan, az üzenet
 * link a Hűtőm oldalra, az élelmiszer nevére szűrve.
 */
export function NotificationItem({ notification, onMarkAsRead, onDismiss }: NotificationItemProps) {
  const { message, foodItemName, isRead, createdAt } = notification
  /** A gombok feliratához: melyik értesítésről van szó. */
  const subject = foodItemName ?? message

  const body = (
    <>
      <span className={cn('block wrap-break-word', isRead ? 'font-normal text-ink-muted' : 'font-bold text-ink')}>
        {!isRead && <span className="sr-only">Olvasatlan: </span>}
        {message}
      </span>
      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
        {foodItemName ? (
          <span className="inline-flex min-w-0 items-center gap-1">
            <Refrigerator size={14} aria-hidden="true" className="shrink-0" />
            <span className="wrap-break-word">{foodItemName}</span>
          </span>
        ) : (
          <span>A tétel már nincs a hűtőben</span>
        )}
        <span aria-hidden="true">·</span>
        <time dateTime={createdAt} title={formatDateTime(createdAt)}>
          {formatRelativeTime(createdAt)}
        </time>
      </span>
    </>
  )

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl border p-3 transition-colors duration-150 sm:p-4',
        isRead ? 'border-line/70 bg-surface/60' : 'border-sage/50 bg-surface shadow-soft',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('mt-2 size-2.5 shrink-0 rounded-full', isRead ? 'bg-transparent' : 'bg-primary')}
      />

      {foodItemName ? (
        <Link
          to={getFridgeSearchPath(foodItemName)}
          onClick={() => onMarkAsRead(notification)}
          className="min-w-0 flex-1 rounded-lg hover:[&>span:first-child]:text-primary"
        >
          {body}
        </Link>
      ) : (
        <div className="min-w-0 flex-1">{body}</div>
      )}

      <div className="-my-1 -mr-1 flex shrink-0 items-center">
        {!isRead && (
          <Button
            variant="ghost"
            size="icon"
            icon={Check}
            onClick={() => onMarkAsRead(notification)}
            aria-label={`Olvasottnak jelölés: ${subject}`}
            title="Olvasottnak jelölés"
          />
        )}
        <Button
          id={getDismissButtonId(notification.id)}
          variant="ghost"
          size="icon"
          icon={X}
          onClick={() => onDismiss(notification)}
          aria-label={`Elvetés: ${subject}`}
          title="Elvetés"
        />
      </div>
    </div>
  )
}
