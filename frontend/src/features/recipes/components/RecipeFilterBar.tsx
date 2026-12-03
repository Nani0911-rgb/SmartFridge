import { Search } from 'lucide-react'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Input } from '@/components/ui/Input'
import { cn } from '@/utils/cn'
import { RECIPE_STATUS_FILTERS, type RecipeFilters, type RecipeStatusFilter } from '../filterRecipes'

const STATUS_LABELS: Record<RecipeStatusFilter, string> = {
  all: 'Mind',
  'can-make': 'Elkészíthető',
  missing: 'Hiányzik valami',
}

interface RecipeFilterBarProps {
  filters: RecipeFilters
  /** Darabszám szűrőnként (a keresésnek megfelelő receptekből). */
  counts: Record<RecipeStatusFilter, number>
  onChange: (changes: Partial<RecipeFilters>) => void
}

/** Keresés cím szerint és szűrés aszerint, hogy a recept elkészíthető-e a hűtőből. */
export function RecipeFilterBar({ filters, counts, onChange }: RecipeFilterBarProps) {
  return (
    <div className="mb-5 flex flex-col gap-3">
      <Input
        label="Keresés cím szerint"
        hideLabel
        type="search"
        name="q"
        icon={Search}
        placeholder="Keresés cím szerint…"
        autoComplete="off"
        value={filters.query}
        onChange={(event) => onChange({ query: event.target.value })}
      />

      <div role="group" aria-label="Szűrés elkészíthetőség szerint" className="flex flex-wrap gap-2">
        {RECIPE_STATUS_FILTERS.map((status) => {
          const isActive = filters.status === status
          return (
            <button
              key={status}
              type="button"
              aria-pressed={isActive}
              onClick={() => onChange({ status })}
              className={buttonStyles({
                variant: isActive ? 'primary' : 'secondary',
                size: 'sm',
                className: 'shrink-0',
              })}
            >
              {STATUS_LABELS[status]}
              <span
                className={cn(
                  'min-w-6 rounded-full px-1.5 text-xs font-bold',
                  isActive ? 'bg-surface text-primary' : 'bg-surface',
                )}
              >
                {counts[status]}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
