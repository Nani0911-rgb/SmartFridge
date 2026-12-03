import { useMemo, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, Check, ChefHat, ShoppingCart } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { LoadingState, Skeleton } from '@/components/ui/Skeleton'
import { ROUTES } from '@/constants/routes'
import { formatQuantity } from '@/features/fridge/units'
import { AddMissingToShoppingList } from '@/features/recipes/components/AddMissingToShoppingList'
import { RecipeStatusBadge } from '@/features/recipes/components/RecipeStatusBadge'
import { formatCalories, formatIngredientProgress, splitInstructions } from '@/features/recipes/formatRecipe'
import {
  getMissingShoppingInfo,
  mergeShoppingListItems,
  type MissingShoppingInfo,
} from '@/features/recipes/missingOnShoppingList'
import { useRecipe } from '@/features/recipes/useRecipe'
import { useShoppingList } from '@/features/shopping-list/useShoppingList'
import type { Recipe } from '@/types/recipe'
import type { ShoppingListItem } from '@/types/shopping'
import { cn } from '@/utils/cn'

/** Az útvonal `:id` paramétere azonosítóként; null, ha nem pozitív egész szám. */
function parseRecipeId(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function RecipeDetailPage() {
  const params = useParams()
  const location = useLocation()
  const { recipe, isLoading, error, isNotFound, reload } = useRecipe(parseRecipeId(params.id))
  // A bevásárlólista a „már a listán” jelöléshez; ha nem tölthető be, a jelölések elmaradnak.
  const shoppingList = useShoppingList()
  const missingInfo = useMemo(
    () => getMissingShoppingInfo(recipe?.missingIngredients ?? [], shoppingList.items),
    [recipe, shoppingList.items],
  )
  const { setItems: setShoppingListItems, reload: reloadShoppingList } = shoppingList
  const handleAdded = (affected: ShoppingListItem[]) => {
    // Üres válasz: a szerver szerint már minden fent van – a helyi lista elavult, frissítjük.
    if (affected.length === 0) reloadShoppingList()
    else setShoppingListItems((items) => mergeShoppingListItems(items, affected))
  }

  // Ha a listáról érkezett, a vissza link a szűrt listára visz.
  const listSearch = (location.state as { listSearch?: unknown } | null)?.listSearch
  const backTo = ROUTES.recipes + (typeof listSearch === 'string' ? listSearch : '')

  const backLink = (
    <Link to={backTo} className={buttonStyles({ variant: 'ghost', size: 'sm', className: '-ml-3 mb-4' })}>
      <ArrowLeft size={16} aria-hidden="true" />
      Vissza a receptekhez
    </Link>
  )

  if (isNotFound) {
    return (
      <>
        {backLink}
        <EmptyState
          headingLevel="h1"
          icon={ChefHat}
          title="A recept nem található"
          description="Lehet, hogy törölték, vagy hibás a hivatkozás."
          action={
            <Link to={ROUTES.recipes} className={buttonStyles({ variant: 'secondary' })}>
              Az összes recept
            </Link>
          }
        />
      </>
    )
  }

  if (error) {
    return (
      <>
        {backLink}
        {/* A fejléc már mutatja az oldal nevét; a címsor a képernyőolvasóknak kell. */}
        <h1 className="sr-only">Recept</h1>
        <LoadError title="Nem sikerült betölteni a receptet" message={error} onRetry={reload} isRetrying={isLoading} />
      </>
    )
  }

  if (isLoading || !recipe) {
    return (
      <>
        {backLink}
        <h1 className="sr-only">Recept betöltése</h1>
        <RecipeDetailSkeleton />
      </>
    )
  }

  return (
    <>
      {backLink}
      <PageHeader title={recipe.title} description={recipe.description} />
      <RecipeFacts recipe={recipe} />

      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        <IngredientsCard recipe={recipe} missingInfo={missingInfo}>
          {/* Kijelentkezve (missingIngredients: null) és hiány nélkül nincs mit a listára tenni. */}
          {missingInfo.length > 0 && (
            <AddMissingToShoppingList
              recipeId={recipe.id}
              missingInfo={missingInfo}
              isShoppingListReady={!shoppingList.isLoading}
              onAdded={handleAdded}
            />
          )}
        </IngredientsCard>
        <InstructionsCard instructions={recipe.instructions} />
      </div>
    </>
  )
}

/** Adagszám, kalória és a hűtővel való összevetés összefoglalója. */
function RecipeFacts({ recipe }: { recipe: Recipe }) {
  const progress = formatIngredientProgress(recipe)
  const facts = [
    { label: 'Adag', value: `${recipe.servings} adag` },
    { label: 'Összesen', value: formatCalories(recipe.totalCalories) },
    { label: 'Egy adag', value: formatCalories(recipe.caloriesPerServing) },
  ]

  return (
    <div className="mb-6 flex flex-col gap-4">
      {progress && (
        <div className="flex flex-wrap items-center gap-3">
          <RecipeStatusBadge recipe={recipe} />
          <span className="text-sm text-ink-muted">{progress}</span>
        </div>
      )}
      <dl className="grid grid-cols-3 gap-3">
        {facts.map((fact) => (
          <Card key={fact.label} padding="sm">
            <dt className="text-xs font-semibold text-ink-muted">{fact.label}</dt>
            <dd className="mt-1 text-base font-extrabold tracking-tight whitespace-nowrap sm:text-xl">{fact.value}</dd>
          </Card>
        ))}
      </dl>
    </div>
  )
}

interface IngredientsCardProps {
  recipe: Recipe
  /** A hiányzók a bevásárlólistával összevetve. */
  missingInfo: MissingShoppingInfo[]
  /** A lista alatti művelet (hiányzók a bevásárlólistára). */
  children?: ReactNode
}

function IngredientsCard({ recipe, missingInfo, children }: IngredientsCardProps) {
  const infoById = new Map(missingInfo.map((info) => [info.missing.ingredientId, info]))
  const isCompared = recipe.missingIngredients !== null

  return (
    <Card role="region" aria-label="Hozzávalók" padding="md">
      <CardHeader title="Hozzávalók" description={`${recipe.totalIngredientsCount} hozzávaló`} />
      <ul className="flex flex-col gap-1.5">
        {recipe.ingredients.map((ingredient, index) => {
          const info = infoById.get(ingredient.ingredientId)
          const missing = info?.missing
          return (
            <li
              key={`${ingredient.ingredientId}-${index}`}
              className={cn(
                'flex items-start justify-between gap-3 rounded-xl px-3 py-2 text-sm',
                missing ? 'bg-peach-soft' : 'bg-canvas',
              )}
            >
              <span className="flex min-w-0 items-start gap-2">
                {isCompared && !missing && (
                  <>
                    <Check size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                    <span className="sr-only">Megvan:</span>
                  </>
                )}
                <span className="min-w-0">
                  <span className="font-semibold wrap-break-word">{ingredient.name}</span>
                  {missing && (
                    <span className="block text-ink-muted">
                      Hiányzik: <strong className="text-ink">{formatQuantity(missing.missingQuantity, missing.unit)}</strong>
                    </span>
                  )}
                  {info?.status === 'on-list' && (
                    <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-primary">
                      <ShoppingCart size={13} aria-hidden="true" />
                      már a bevásárlólistán
                    </span>
                  )}
                </span>
              </span>
              <span className="shrink-0 font-semibold">{formatQuantity(ingredient.quantity, ingredient.unit)}</span>
            </li>
          )
        })}
      </ul>
      {children}
    </Card>
  )
}

function InstructionsCard({ instructions }: { instructions: string }) {
  const steps = splitInstructions(instructions)

  return (
    <Card role="region" aria-label="Elkészítés" padding="md">
      <CardHeader title="Elkészítés" />
      {steps.length > 0 ? (
        <ol className="flex flex-col gap-3">
          {steps.map((step, index) => (
            <li key={index} className="flex gap-3 text-sm">
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-sage-soft font-bold text-primary"
                aria-hidden="true"
              >
                {index + 1}
              </span>
              <span className="pt-1">{step}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-ink-muted">Ehhez a recepthez nincs leírás.</p>
      )}
    </Card>
  )
}

/** A betöltött oldal szerkezetét követi (cím, leírás, három tényező, két kártya). */
function RecipeDetailSkeleton() {
  return (
    <LoadingState>
      <Skeleton className="mb-3 h-8 w-64 max-w-full" />
      <Skeleton className="mb-8 h-4 w-full max-w-md bg-canvas" />
      <div className="mb-6 flex flex-col gap-4">
        <Skeleton className="h-7 w-56 max-w-full" />
        <div className="grid grid-cols-3 gap-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Card key={index} padding="sm" aria-hidden="true">
              <Skeleton className="h-3 w-12 bg-canvas" />
              <Skeleton className="mt-2 h-6 w-20 max-w-full sm:h-7" />
            </Card>
          ))}
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        <Card aria-hidden="true" className="h-64" />
        <Card aria-hidden="true" className="h-64" />
      </div>
    </LoadingState>
  )
}
