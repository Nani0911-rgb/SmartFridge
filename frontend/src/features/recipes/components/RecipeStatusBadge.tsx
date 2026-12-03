import { CircleCheck, CircleAlert } from 'lucide-react'
import type { Recipe } from '@/types/recipe'
import { cn } from '@/utils/cn'
import { getMissingCount } from '../filterRecipes'

/** „Elkészíthető” (zöld) vagy „Hiányzik N hozzávaló” (sárga); hűtővel való összevetés nélkül semmi. */
export function RecipeStatusBadge({ recipe, className }: { recipe: Recipe; className?: string }) {
  const missingCount = getMissingCount(recipe)
  if (recipe.canMake === null || missingCount === null) return null

  const canMake = recipe.canMake
  const Icon = canMake ? CircleCheck : CircleAlert

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold',
        canMake ? 'bg-sage-soft text-primary' : 'bg-peach-soft text-ink',
        className,
      )}
    >
      <Icon size={14} aria-hidden="true" />
      {canMake ? 'Elkészíthető' : `Hiányzik ${missingCount} hozzávaló`}
    </span>
  )
}
