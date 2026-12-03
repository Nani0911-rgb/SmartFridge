import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Flame, ListChecks, Users } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { getRecipePath } from '@/constants/routes'
import type { Recipe } from '@/types/recipe'
import { formatCalories, formatIngredientProgress } from '../formatRecipe'
import { RecipeStatusBadge } from './RecipeStatusBadge'

interface RecipeCardProps {
  recipe: Recipe
  /** A lista aktuális query paraméterei, hogy a részletes oldalról a szűrt listára lehessen visszatérni. */
  listSearch?: string
  /** Kiemelt sor a leírás alatt (pl. a kezdőlapon: „Felhasználja: Tej, Tojás”). */
  highlight?: ReactNode
}

/** Egy recept a listában; az egész kártya a részletes oldalra visz. */
export function RecipeCard({ recipe, listSearch = '', highlight }: RecipeCardProps) {
  return (
    <Card
      padding="sm"
      className="relative flex h-full flex-col gap-3 transition-colors duration-150 hover:border-sage has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-primary"
    >
      {/* A jelvény a cím alatt van, így a hosszabb cím sem törik szét keskeny kártyán. */}
      <div className="flex flex-col items-start gap-2">
        <h3 className="font-bold wrap-break-word">
          {/* A link a teljes kártyát lefedi (after:inset-0), így bárhová lehet kattintani. */}
          <Link
            to={getRecipePath(recipe.id)}
            state={{ listSearch }}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none"
          >
            {recipe.title}
          </Link>
        </h3>
        <RecipeStatusBadge recipe={recipe} />
      </div>

      <p className="line-clamp-2 text-sm text-ink-muted">{recipe.description}</p>

      {highlight}

      <ul className="mt-auto flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
        <li className="flex items-center gap-1.5">
          <Users size={15} aria-hidden="true" />
          {recipe.servings} adag
        </li>
        <li className="flex items-center gap-1.5">
          <Flame size={15} aria-hidden="true" />
          {formatCalories(recipe.caloriesPerServing)}/adag
        </li>
        {recipe.matchedIngredientsCount !== null && (
          <li className="flex items-center gap-1.5">
            <ListChecks size={15} aria-hidden="true" />
            {formatIngredientProgress(recipe)}
          </li>
        )}
      </ul>
    </Card>
  )
}
