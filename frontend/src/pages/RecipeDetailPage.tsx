import { Link, useLocation, useParams } from 'react-router'
import { ArrowLeft, Check, ChefHat, RotateCw } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Card, CardHeader } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { ROUTES } from '@/constants/routes'
import { formatQuantity } from '@/features/fridge/units'
import { RecipeStatusBadge } from '@/features/recipes/components/RecipeStatusBadge'
import { formatCalories, formatIngredientProgress, splitInstructions } from '@/features/recipes/formatRecipe'
import { useRecipe } from '@/features/recipes/useRecipe'
import type { MissingIngredient, Recipe } from '@/types/recipe'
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
        <Alert variant="error" title="Nem sikerült betölteni a receptet">
          <p>{error}</p>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload} className="mt-3">
            Újrapróbálás
          </Button>
        </Alert>
      </>
    )
  }

  if (isLoading || !recipe) {
    return (
      <>
        {backLink}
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
        <IngredientsCard recipe={recipe} />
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

function IngredientsCard({ recipe }: { recipe: Recipe }) {
  const missingById = new Map<number, MissingIngredient>(
    (recipe.missingIngredients ?? []).map((missing) => [missing.ingredientId, missing]),
  )
  const isCompared = recipe.missingIngredients !== null

  return (
    <Card role="region" aria-label="Hozzávalók" padding="md">
      <CardHeader title="Hozzávalók" description={`${recipe.totalIngredientsCount} hozzávaló`} />
      <ul className="flex flex-col gap-1.5">
        {recipe.ingredients.map((ingredient, index) => {
          const missing = missingById.get(ingredient.ingredientId)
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
                </span>
              </span>
              <span className="shrink-0 font-semibold">{formatQuantity(ingredient.quantity, ingredient.unit)}</span>
            </li>
          )
        })}
      </ul>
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

function RecipeDetailSkeleton() {
  return (
    <div role="status" aria-label="Betöltés…" className="animate-pulse">
      <div className="mb-3 h-8 w-64 rounded-full bg-line" />
      <div className="mb-8 h-4 w-full max-w-md rounded-full bg-canvas" />
      <div className="mb-6 grid grid-cols-3 gap-3">
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index} padding="sm" aria-hidden="true">
            <div className="h-3 w-12 rounded-full bg-canvas" />
            <div className="mt-2 h-6 w-20 rounded-full bg-line" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        <Card aria-hidden="true" className="h-64" />
        <Card aria-hidden="true" className="h-64" />
      </div>
    </div>
  )
}
