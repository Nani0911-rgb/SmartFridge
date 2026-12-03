import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BellOff, CheckCheck } from 'lucide-react'
import { getErrorMessage } from '@/api/errors'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { LoadError } from '@/components/ui/LoadError'
import { LoadingState, Skeleton } from '@/components/ui/Skeleton'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { EmptyState } from '@/components/ui/EmptyState'
import { ROUTES } from '@/constants/routes'
import { NotificationItem } from '@/features/notifications/components/NotificationItem'
import { getDismissButtonId } from '@/features/notifications/notificationLinks'
import { useNotifications } from '@/features/notifications/useNotifications'
import type { AppNotification } from '@/types/notification'
import { cn } from '@/utils/cn'

type Filter = 'all' | 'unread'

const FILTER_LABELS: Record<Filter, string> = { all: 'Mind', unread: 'Olvasatlan' }
/** Az URL-ben: `?szures=olvasatlan`; a „Mind” az alapértelmezés (nincs paraméter). */
const FILTER_PARAM = 'szures'
const UNREAD_PARAM_VALUE = 'olvasatlan'

/** A szűrőgombok azonosítójának előtagja (pl. `notification-filters-all`). */
const FILTER_GROUP_ID = 'notification-filters'

export function NotificationsPage() {
  const { notifications, unreadCount, hasLoaded, isLoading, error, refresh, markAsRead, markAllAsRead, dismiss } =
    useNotifications()
  const [searchParams, setSearchParams] = useSearchParams()
  const filter: Filter = searchParams.get(FILTER_PARAM) === UNREAD_PARAM_VALUE ? 'unread' : 'all'
  const [actionError, setActionError] = useState<string | null>(null)
  const [isMarkingAll, setIsMarkingAll] = useState(false)
  /** Elvetés után ide kerül a fókusz (a következő értesítés „Elvetés” gombja, vagy a szűrő). */
  const pendingFocusRef = useRef<string | null>(null)

  const visible = filter === 'unread' ? notifications.filter((notification) => !notification.isRead) : notifications

  useEffect(() => {
    const target = pendingFocusRef.current
    if (target === null) return
    pendingFocusRef.current = null
    document.getElementById(target)?.focus()
  }, [notifications])

  const setFilter = (next: Filter) =>
    setSearchParams(
      (params) => {
        if (next === 'unread') params.set(FILTER_PARAM, UNREAD_PARAM_VALUE)
        else params.delete(FILTER_PARAM)
        return params
      },
      { replace: true },
    )

  const handleMarkAsRead = (notification: AppNotification) => {
    setActionError(null)
    markAsRead(notification.id).catch((caught: unknown) =>
      setActionError(`Nem sikerült olvasottnak jelölni: ${notification.message} ${getErrorMessage(caught)}`),
    )
  }

  const handleMarkAll = async () => {
    setActionError(null)
    setIsMarkingAll(true)
    const { failed, error: firstError } = await markAllAsRead()
    setIsMarkingAll(false)
    if (failed > 0) setActionError(`${failed} értesítést nem sikerült olvasottnak jelölni. ${firstError ?? ''}`.trim())
  }

  const handleDismiss = (notification: AppNotification) => {
    setActionError(null)
    const index = visible.findIndex((candidate) => candidate.id === notification.id)
    const neighbour = visible[index + 1] ?? visible[index - 1]
    pendingFocusRef.current = neighbour ? getDismissButtonId(neighbour.id) : `${FILTER_GROUP_ID}-all`
    dismiss(notification.id).catch((caught: unknown) =>
      setActionError(`Nem sikerült elvetni: ${notification.message} ${getErrorMessage(caught)}`),
    )
  }

  const renderContent = () => {
    if (!hasLoaded) {
      if (error) {
        return (
          <LoadError
            title="Nem sikerült betölteni az értesítéseket"
            message={error}
            onRetry={refresh}
            isRetrying={isLoading}
          />
        )
      }
      return <NotificationsSkeleton />
    }

    if (notifications.length === 0) {
      return (
        <EmptyState
          icon={BellOff}
          title="Nincs új értesítés – minden élelmiszered rendben van."
          description="Ha valami hamarosan lejár, itt szólunk."
          action={
            <Link to={ROUTES.fridge} className={buttonStyles({ variant: 'secondary' })}>
              Hűtőm megnyitása
            </Link>
          }
        />
      )
    }

    return (
      <>
        <div
          role="group"
          aria-label="Szűrés olvasottság szerint"
          className="mb-4 flex flex-wrap items-center gap-2"
        >
          {(['all', 'unread'] as const).map((option) => {
            const isActive = filter === option
            return (
              <button
                key={option}
                id={`${FILTER_GROUP_ID}-${option}`}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilter(option)}
                className={buttonStyles({ variant: isActive ? 'primary' : 'secondary', size: 'sm' })}
              >
                {FILTER_LABELS[option]}
                <span
                  className={cn('min-w-6 rounded-full px-1.5 text-xs font-bold', isActive ? 'bg-surface text-primary' : 'bg-surface')}
                >
                  {option === 'all' ? notifications.length : unreadCount}
                </span>
              </button>
            )
          })}
        </div>

        {visible.length === 0 ? (
          <EmptyState
            icon={CheckCheck}
            title="Nincs olvasatlan értesítés."
            action={
              <Button variant="secondary" onClick={() => setFilter('all')}>
                Összes értesítés mutatása
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Értesítések listája">
            {visible.map((notification) => (
              <li key={notification.id}>
                <NotificationItem
                  notification={notification}
                  onMarkAsRead={handleMarkAsRead}
                  onDismiss={handleDismiss}
                />
              </li>
            ))}
          </ul>
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Értesítések"
        description="Figyelmeztetések a hamarosan lejáró és a lejárt élelmiszerekről."
        actions={
          hasLoaded &&
          unreadCount > 0 && (
            <Button variant="secondary" icon={CheckCheck} onClick={handleMarkAll} isLoading={isMarkingAll}>
              Összes olvasottnak jelölése
            </Button>
          )
        }
      />

      {actionError && (
        <Alert variant="error" className="mb-5">
          {actionError}
        </Alert>
      )}
      {hasLoaded && error && (
        <LoadError
          title="Nem sikerült frissíteni az értesítéseket"
          message={error}
          onRetry={refresh}
          isRetrying={isLoading}
          className="mb-5"
        />
      )}

      {renderContent()}
    </>
  )
}

/** A szűrősáv és az első értesítések helyén áll, így betöltés után nem ugrik az elrendezés. */
function NotificationsSkeleton() {
  return (
    <LoadingState className="flex flex-col gap-2">
      <Skeleton className="mb-2 h-11 w-56 rounded-xl lg:h-9" />
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-20 rounded-2xl bg-surface" />
      ))}
    </LoadingState>
  )
}
