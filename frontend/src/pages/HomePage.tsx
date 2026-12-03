import { Link } from 'react-router'
import { ChefHat, CircleAlert, Leaf, Plus, Refrigerator, ShoppingCart, Sparkles, TimerReset } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { LoadError } from '@/components/ui/LoadError'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/useAuth'
import { ExpirationBadge } from '@/features/fridge/components/ExpirationBadge'
import { useFoodItems } from '@/features/fridge/useFoodItems'
import { HomeSection, SectionEmpty, SectionSkeleton, SummaryCard } from '@/features/home/components/HomeBlocks'
import {
  buildSummarySentence,
  CAN_MAKE_RECIPES_PATH,
  getAttentionStatus,
  getFridgeStatusPath,
  recommendRecipes,
  selectExpiringItems,
  summarizeFridge,
} from '@/features/home/homeDashboard'
import { formatQuantity } from '@/features/fridge/units'
import { RecipeCard } from '@/features/recipes/components/RecipeCard'
import { countRecipesByStatus } from '@/features/recipes/filterRecipes'
import { useRecipes } from '@/features/recipes/useRecipes'
import { groupShoppingList } from '@/features/shopping-list/groupShoppingList'
import { useShoppingList } from '@/features/shopping-list/useShoppingList'

/**
 * Kezdőlap: üdvözlés, összesítő kártyák, „Hamarosan lejár” és „Ajánlott receptek”.
 * A három adatforrás (hűtő, receptek, bevásárlólista) külön töltődik, így ha az egyik
 * hibára fut, csak az ő kártyája/blokkja mutat hibát, a többi működik.
 */
export function HomePage() {
  const { user } = useAuth()
  const food = useFoodItems()
  const recipes = useRecipes()
  const shopping = useShoppingList()
  const today = new Date()

  const isFoodReady = !food.isLoading && !food.error
  const isRecipesReady = !recipes.isLoading && !recipes.error
  const isShoppingReady = !shopping.isLoading && !shopping.error

  const fridgeSummary = isFoodReady ? summarizeFridge(food.items, today) : null
  const attentionCount = fridgeSummary ? fridgeSummary.expired + fridgeSummary.soon : null
  const canMakeCount = isRecipesReady ? countRecipesByStatus(recipes.recipes)['can-make'] : null
  const toBuyCount = isShoppingReady ? groupShoppingList(shopping.items).toBuy.length : null
  const isFridgeEmpty = fridgeSummary?.total === 0

  const attentionPath =
    fridgeSummary && attentionCount ? getFridgeStatusPath(getAttentionStatus(fridgeSummary)) : ROUTES.fridge
  const expiringItems = isFoodReady ? selectExpiringItems(food.items, today) : []
  // Ha a hűtő nem töltődött be, az ajánlás a lejáró alapanyagok nélkül is működik.
  const recommendations = isRecipesReady ? recommendRecipes(recipes.recipes, isFoodReady ? food.items : [], today) : []

  const sentence = buildSummarySentence({ fridge: fridgeSummary, canMakeRecipes: canMakeCount })

  return (
    <>
      <PageHeader
        title={user ? `Szia, ${user.userName}!` : 'Szia!'}
        description={sentence ?? (food.error ? 'Nézd meg, mi újság a konyhában.' : 'Összeszedjük a hűtőd adatait…')}
      />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <SummaryCard
          label="A hűtőben"
          icon={Refrigerator}
          to={ROUTES.fridge}
          value={fridgeSummary?.total ?? null}
          hint="élelmiszer"
          isLoading={food.isLoading}
          error={food.error}
          onRetry={food.reload}
        />
        <SummaryCard
          label="Lejárt vagy hamarosan lejár"
          icon={TimerReset}
          to={attentionPath}
          value={attentionCount}
          hint={
            fridgeSummary && attentionCount
              ? `${fridgeSummary.expired} lejárt · ${fridgeSummary.soon} hamarosan`
              : 'minden friss'
          }
          tone={attentionCount ? 'warning' : 'default'}
          isLoading={food.isLoading}
          error={food.error}
          onRetry={food.reload}
        />
        <SummaryCard
          label="Elkészíthető recept"
          icon={ChefHat}
          to={CAN_MAKE_RECIPES_PATH}
          value={canMakeCount}
          hint="a hűtőd tartalmából"
          isLoading={recipes.isLoading}
          error={recipes.error}
          onRetry={recipes.reload}
        />
        <SummaryCard
          label="Megvásárolandó"
          icon={ShoppingCart}
          to={ROUTES.shoppingList}
          value={toBuyCount}
          hint="tétel a bevásárlólistán"
          isLoading={shopping.isLoading}
          error={shopping.error}
          onRetry={shopping.reload}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <HomeSection
          title="Hamarosan lejár"
          icon={CircleAlert}
          link={expiringItems.length > 0 ? { to: attentionPath, label: 'Összes megtekintése' } : undefined}
        >
          {food.error ? (
            <LoadError title="Nem sikerült betölteni a hűtő tartalmát" message={food.error} onRetry={food.reload} isRetrying={food.isLoading} />
          ) : food.isLoading ? (
            <SectionSkeleton rows={3} />
          ) : isFridgeEmpty ? (
            <SectionEmpty icon={Refrigerator}>
              <p>Még üres a hűtőd.</p>
              {/* A gombstílus nem törik (whitespace-nowrap), ez a hosszú felirat viszont keskeny kijelzőn törjön. */}
              <Link
                to={ROUTES.fridge}
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-center text-sm font-semibold text-white shadow-soft transition-colors duration-150 hover:bg-primary-hover"
              >
                <Plus size={16} aria-hidden="true" />
                Kezdd az első élelmiszer hozzáadásával
              </Link>
            </SectionEmpty>
          ) : expiringItems.length === 0 ? (
            <SectionEmpty icon={Leaf}>
              <p className="font-semibold text-ink">Minden élelmiszered friss.</p>
              <p>A következő 3 napban semmi sem jár le.</p>
            </SectionEmpty>
          ) : (
            <ul className="flex flex-col gap-2" aria-label="Hamarosan lejáró élelmiszerek">
              {expiringItems.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-line/70 px-3 py-2.5"
                >
                  <span className="min-w-0">
                    <span className="font-semibold wrap-break-word">{item.name}</span>{' '}
                    <span className="text-sm whitespace-nowrap text-ink-muted">
                      {formatQuantity(item.quantity, item.unit)}
                    </span>
                  </span>
                  <ExpirationBadge expirationDate={item.expirationDate} today={today} />
                </li>
              ))}
            </ul>
          )}
        </HomeSection>

        <HomeSection title="Ajánlott receptek" icon={Sparkles} link={{ to: ROUTES.recipes, label: 'Összes recept' }}>
          {recipes.error ? (
            <LoadError title="Nem sikerült betölteni a recepteket" message={recipes.error} onRetry={recipes.reload} isRetrying={recipes.isLoading} />
          ) : recipes.isLoading ? (
            <SectionSkeleton rows={3} rowClassName="h-28" />
          ) : recommendations.length === 0 ? (
            <SectionEmpty icon={ChefHat}>
              <p>
                {isFridgeEmpty
                  ? 'Ha lesz valami a hűtődben, innen ajánlunk recepteket.'
                  : 'Most nincs olyan recept, amelyhez legfeljebb két hozzávaló hiányzik.'}
              </p>
              <Link to={ROUTES.recipes} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                Receptek böngészése
              </Link>
            </SectionEmpty>
          ) : (
            <ul className="flex flex-col gap-3" aria-label="Ajánlott receptek listája">
              {recommendations.map(({ recipe, usesExpiring }) => (
                <li key={recipe.id}>
                  <RecipeCard
                    recipe={recipe}
                    highlight={
                      usesExpiring.length > 0 && (
                        <p className="flex items-start gap-1.5 rounded-lg bg-peach-soft px-2.5 py-1.5 text-sm">
                          <TimerReset size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                          <span>
                            <span className="font-semibold">Felhasználja:</span> {usesExpiring.join(', ')}
                          </span>
                        </p>
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </HomeSection>
      </div>
    </>
  )
}
