import { useMemo } from 'react'
import { useLocation } from 'react-router'
import { ChefHat, FilterX, RotateCw, SearchX } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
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
        <Alert variant="error" title="Nem sikerült betölteni a recepteket">
          <p>{error}</p>
          <Button variant="secondary" size="sm" icon={RotateCw} onClick={reload} className="mt-3">
            Újrapróbálás
          </Button>
        </Alert>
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

function RecipesSkeleton() {
  return (
    <div role="status" aria-label="Betöltés…">
      <div className="mb-5 h-5 w-56 animate-pulse rounded-full bg-line" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Card key={index} padding="sm" className="flex animate-pulse flex-col gap-3" aria-hidden="true">
            <div className="flex justify-between gap-3">
              <div className="h-5 w-36 rounded-full bg-line" />
              <div className="h-6 w-24 rounded-full bg-sage-soft" />
            </div>
            <div className="h-4 w-full rounded-full bg-canvas" />
            <div className="h-4 w-3/4 rounded-full bg-canvas" />
            <div className="h-4 w-48 rounded-full bg-line" />
          </Card>
        ))}
      </div>
    </div>
  )
}
