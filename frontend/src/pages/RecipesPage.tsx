import { useMemo } from 'react'
import { useLocation } from 'react-router'
import { ChefHat, FilterX, SearchX } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { LoadError } from '@/components/ui/LoadError'
import { LoadingState, Skeleton } from '@/components/ui/Skeleton'
import { RecipeCard } from '@/features/recipes/components/RecipeCard'
import { RecipeFilterBar } from '@/features/recipes/components/RecipeFilterBar'
import { countRecipesByStatus, filterRecipes, matchesRecipeQuery } from '@/features/recipes/filterRecipes'
import { useRecipeFilters } from '@/features/recipes/useRecipeFilters'
import { useRecipes } from '@/features/recipes/useRecipes'
import type { Recipe } from '@/types/recipe'

export function RecipesPage() {
  const { recipes, isLoading, error, reload } = useRecipes()
  const { filters, updateFilters, clearFilters } = useRecipeFilters()
  const { search } = useLocation()

  const visibleRecipes = useMemo(() => filterRecipes(recipes, filters), [recipes, filters])
  // A gombokon a keresésnek megfelelő receptek száma szűrőnként.
  const statusCounts = useMemo(
    () => countRecipesByStatus(recipes.filter((recipe) => matchesRecipeQuery(recipe, filters.query))),
    [recipes, filters.query],
  )

  const renderContent = () => {
    if (error) {
      return (
        <LoadError title="Nem sikerült betölteni a recepteket" message={error} onRetry={reload} isRetrying={isLoading} />
      )
    }
    if (isLoading && recipes.length === 0) return <RecipesSkeleton />
    if (recipes.length === 0) {
      return (
        <EmptyState
          icon={ChefHat}
          title="Még nincsenek receptek"
          description="Amint receptek kerülnek az adatbázisba, itt böngészheted őket a hűtőd tartalmával összevetve."
        />
      )
    }

    return (
      <>
        <RecipesSummary recipes={recipes} />
        <RecipeFilterBar filters={filters} counts={statusCounts} onChange={updateFilters} />
        <h2 className="sr-only">Receptek listája</h2>
        {visibleRecipes.length > 0 ? (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleRecipes.map((recipe) => (
              <li key={recipe.id}>
                <RecipeCard recipe={recipe} listSearch={search} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={SearchX}
            title="Nincs a szűrésnek megfelelő recept"
            description="Próbálj más keresőszót, vagy válassz másik szűrőt."
            action={
              <Button variant="secondary" icon={FilterX} onClick={clearFilters}>
                Szűrők törlése
              </Button>
            }
          />
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Receptek"
        description="Böngéssz a receptek között, és nézd meg, mi hiányzik a hűtődből."
      />
      {renderContent()}
    </>
  )
}

/** Összesítő az összes receptről (a szűréstől független). */
function RecipesSummary({ recipes }: { recipes: Recipe[] }) {
  const counts = countRecipesByStatus(recipes)
  // Kijelentkezve (valódi backendnél elvben lehetséges) nincs hűtővel összevetve.
  const isCompared = recipes.some((recipe) => recipe.canMake !== null)

  return (
    <p className="mb-4 text-sm text-ink-muted">
      <span className="font-bold text-ink">{counts.all} recept</span>
      {isCompared && (
        <>
          {' · '}
          <span className={counts['can-make'] > 0 ? 'font-bold text-primary' : undefined}>
            {counts['can-make']} elkészíthető a hűtődből
          </span>
        </>
      )}
    </p>
  )
}

/** A betöltött oldal szerkezetét követi (összesítő, szűrősáv, kártyák), így nem ugrik az elrendezés. */
function RecipesSkeleton() {
  return (
    <LoadingState>
      <Skeleton className="mb-4 h-5 w-56" />
      <div className="mb-5 flex flex-col gap-3">
        <Skeleton className="h-11 rounded-xl" />
        <div className="flex flex-wrap gap-2">
          {['w-24', 'w-36', 'w-32', 'w-32'].map((width, index) => (
            <Skeleton key={index} className={`h-11 rounded-xl lg:h-9 ${width}`} />
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Card key={index} padding="sm" className="flex flex-col gap-3" aria-hidden="true">
            <div className="flex justify-between gap-3">
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-6 w-24 bg-sage-soft" />
            </div>
            <Skeleton className="h-4 w-full bg-canvas" />
            <Skeleton className="h-4 w-3/4 bg-canvas" />
            <Skeleton className="h-4 w-48" />
          </Card>
        ))}
      </div>
    </LoadingState>
  )
}
