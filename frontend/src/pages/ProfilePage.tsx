import { Children, useState, type ReactNode } from 'react'
import { Bell, CalendarDays, ChefHat, DatabaseBackup, Info, Mail, Refrigerator, ShoppingCart, UserRound, type LucideIcon } from 'lucide-react'
import { demoDataService } from '@/api/demoDataService'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { LoadError } from '@/components/ui/LoadError'
import { LoadingState, Skeleton } from '@/components/ui/Skeleton'
import { LogoutButton } from '@/features/auth/components/LogoutButton'
import { useAuth } from '@/features/auth/useAuth'
import { useFoodItems } from '@/features/fridge/useFoodItems'
import { useIngredients } from '@/features/fridge/useIngredients'
import { summarizeFridge } from '@/features/home/homeDashboard'
import { useNotifications } from '@/features/notifications/useNotifications'
import { getAvatarColor, getInitials } from '@/features/profile/avatar'
import { estimateFridgeCalories } from '@/features/profile/fridgeCalories'
import { countRecipesByStatus } from '@/features/recipes/filterRecipes'
import { useRecipes } from '@/features/recipes/useRecipes'
import { groupShoppingList } from '@/features/shopping-list/groupShoppingList'
import { useShoppingList } from '@/features/shopping-list/useShoppingList'
import { cn } from '@/utils/cn'
import { formatNumber } from '@/utils/number'
import { calendarDaysBetween, formatLongDate } from '@/utils/relativeTime'

/**
 * Profil: fiókadatok, statisztika a meglévő szolgáltatásokból, munkamenet.
 * Adatmódosítás nincs, mert a backend nem támogatja (csak register, login, logout, me).
 */
export function ProfilePage() {
  const { user } = useAuth()
  const food = useFoodItems()
  const ingredients = useIngredients()
  const recipes = useRecipes()
  const shopping = useShoppingList()
  const notifications = useNotifications()
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const handleReset = async () => {
    if (!demoDataService) return
    await demoDataService.reset()
    setIsResetDialogOpen(false)
    food.reload()
    recipes.reload()
    shopping.reload()
    notifications.refresh()
    setNotice('A demóadatok visszaálltak a mintaadatokra.')
  }

  const today = new Date()
  const fridge = summarizeFridge(food.items, today)
  const calories = estimateFridgeCalories(food.items, ingredients)
  const shoppingGroups = groupShoppingList(shopping.items)

  return (
    <>
      <PageHeader title="Profilom" description="Fiókadataid, a hűtőd számokban és a munkameneted." />

      {notice && (
        <Alert variant="info" className="mb-5">
          {notice}
        </Alert>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          {user && (
            <Card>
              <div className="mb-5 flex items-center gap-4">
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-16 shrink-0 items-center justify-center rounded-full text-xl font-extrabold',
                    getAvatarColor(user.userName),
                  )}
                >
                  {getInitials(user.userName)}
                </span>
                <div className="min-w-0">
                  <h2 className="text-xl font-bold wrap-break-word">{user.userName}</h2>
                  <p className="text-sm text-ink-muted">{getMembershipText(user.createdAt, today)}</p>
                </div>
              </div>

              <dl className="flex flex-col gap-4 text-sm">
                <AccountRow icon={UserRound} label="Felhasználónév">
                  {user.userName}
                </AccountRow>
                <AccountRow icon={Mail} label="E-mail-cím">
                  {user.email}
                </AccountRow>
                <AccountRow icon={CalendarDays} label="Regisztráció">
                  {formatLongDate(user.createdAt)}
                </AccountRow>
              </dl>

              <p className="mt-5 flex items-start gap-2 rounded-xl bg-canvas p-3 text-sm text-ink-muted">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                A név, az e-mail-cím és a jelszó módosítása jelenleg nem érhető el – a szerver még nem támogatja.
              </p>
            </Card>
          )}

          <Card>
            <CardHeader title="Munkamenet" />
            {demoDataService && (
              <p className="mb-4 flex items-start gap-2 rounded-xl bg-peach-soft p-3 text-sm">
                <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                Demó mód – az adatok csak ebben a böngészőben tárolódnak.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <LogoutButton className={buttonStyles({ variant: 'secondary' })} />
              {demoDataService && (
                <Button variant="ghost" icon={DatabaseBackup} onClick={() => setIsResetDialogOpen(true)}>
                  Demóadatok visszaállítása
                </Button>
              )}
            </div>
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHeader title="Statisztika" description="A hűtőd, a receptek és a listák állapota." />
          <div className="flex flex-col divide-y divide-line">
            <StatGroup title="Hűtő" icon={Refrigerator} source={food}>
              <StatRow label="Élelmiszerek a hűtőben" value={formatNumber(fridge.total)} />
              <StatRow label="Ebből lejárt / hamarosan lejár" value={`${fridge.expired} / ${fridge.soon}`} />
              <StatRow
                label="Becsült összes kalória"
                value={`${formatNumber(calories.totalCalories)} kcal`}
                hint={
                  calories.skippedCountItems > 0
                    ? `${calories.skippedCountItems} darabos tétel nélkül, ismeretlen darabtömeg miatt`
                    : undefined
                }
              />
            </StatGroup>
            <StatGroup title="Receptek" icon={ChefHat} source={recipes}>
              <StatRow label="Most elkészíthető" value={String(countRecipesByStatus(recipes.recipes)['can-make'])} />
            </StatGroup>
            <StatGroup title="Bevásárlólista" icon={ShoppingCart} source={shopping}>
              <StatRow
                label="Megvásárolandó / megvásárolt"
                value={`${shoppingGroups.toBuy.length} / ${shoppingGroups.bought.length}`}
              />
            </StatGroup>
            <StatGroup
              title="Értesítések"
              icon={Bell}
              source={{
                isLoading: !notifications.hasLoaded && !notifications.error,
                error: notifications.hasLoaded ? null : notifications.error,
                reload: notifications.refresh,
              }}
            >
              <StatRow label="Olvasatlan értesítés" value={String(notifications.unreadCount)} />
            </StatGroup>
          </div>
        </Card>
      </div>

      {demoDataService && (
        <ConfirmDialog
          open={isResetDialogOpen}
          title="Demóadatok visszaállítása"
          confirmLabel="Visszaállítás"
          pendingLabel="Visszaállítás…"
          confirmIcon={DatabaseBackup}
          onCancel={() => setIsResetDialogOpen(false)}
          onConfirm={handleReset}
          note="A saját módosításaid (hűtő, bevásárlólista, értesítések) elvesznek."
        >
          <p>Visszaállítod a hűtőt, a bevásárlólistát és az értesítéseket a mintaadatokra?</p>
        </ConfirmDialog>
      )}
    </>
  )
}

/** „Ma csatlakoztál” / „1 napja vagy velünk” / „12 napja vagy velünk”. */
function getMembershipText(createdAt: string, today: Date): string {
  const days = calendarDaysBetween(new Date(createdAt), today)
  return days <= 0 ? 'Ma csatlakoztál – üdv köztünk!' : `${days} napja vagy velünk`
}

function AccountRow({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <dt className="flex w-36 items-center gap-3 text-ink-muted">
        <Icon size={18} aria-hidden="true" />
        {label}
      </dt>
      <dd className="min-w-0 font-semibold break-all">{children}</dd>
    </div>
  )
}

interface StatSource {
  isLoading: boolean
  error: string | null
  reload: () => void
}

/** Egy adatforrás statisztikái: betöltés alatt helykitöltő, hibánál üzenet újrapróbálással. */
function StatGroup({ title, icon: Icon, source, children }: { title: string; icon: LucideIcon; source: StatSource; children: ReactNode }) {
  return (
    <section aria-label={title} className="py-4 first:pt-0 last:pb-0">
      <h3 className="mb-2 flex items-center gap-2 font-bold">
        <Icon size={18} className="text-primary" aria-hidden="true" />
        {title}
      </h3>
      {source.error ? (
        <LoadError title="Nem sikerült betölteni" message={source.error} onRetry={source.reload} isRetrying={source.isLoading} />
      ) : source.isLoading ? (
        // Soronként egy helykitöltő, így betöltés után nem ugrik az elrendezés.
        <LoadingState className="flex flex-col gap-1.5">
          {Children.map(children, () => (
            <Skeleton className="h-6 w-3/4" />
          ))}
        </LoadingState>
      ) : (
        <dl className="flex flex-col gap-1.5 text-sm">{children}</dl>
      )}
    </section>
  )
}

function StatRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="text-ink-muted">
        {label}
        {hint && <span className="block text-xs">({hint})</span>}
      </dt>
      <dd className="shrink-0 text-base font-bold whitespace-nowrap">{value}</dd>
    </div>
  )
}
