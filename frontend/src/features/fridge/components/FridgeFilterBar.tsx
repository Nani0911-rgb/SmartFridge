import { Search } from 'lucide-react'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { cn } from '@/utils/cn'
import { SORT_ORDERS, STATUS_FILTERS, type FridgeFilters, type SortOrder, type StatusFilter } from '../filterFoodItems'

const STATUS_LABELS: Record<StatusFilter, string> = {
  all: 'Mind',
  expired: 'Lejárt',
  soon: 'Hamarosan lejár',
  ok: 'Rendben',
}

const SORT_LABELS: Record<SortOrder, string> = {
  expiration: 'Rendezés: lejárat szerint',
  name: 'Rendezés: név szerint',
  added: 'Rendezés: hozzáadás sorrendjében',
}

interface FridgeFilterBarProps {
  filters: FridgeFilters
  /** Darabszám állapotonként (a keresésnek megfelelő tételekből). */
  counts: Record<StatusFilter, number>
  onChange: (changes: Partial<FridgeFilters>) => void
}

/** Keresés név szerint, állapotszűrő gombcsoport és rendezés. */
export function FridgeFilterBar({ filters, counts, onChange }: FridgeFilterBarProps) {
  return (
    <div className="mb-5 flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input
          label="Keresés név szerint"
          hideLabel
          type="search"
          name="q"
          icon={Search}
          placeholder="Keresés név szerint…"
          autoComplete="off"
          value={filters.query}
          onChange={(event) => onChange({ query: event.target.value })}
          className="flex-1"
        />
        <Select
          label="Rendezés"
          hideLabel
          name="sort"
          value={filters.sort}
          onChange={(event) => onChange({ sort: event.target.value as SortOrder })}
          className="sm:w-72"
        >
          {SORT_ORDERS.map((sort) => (
            <option key={sort} value={sort}>
              {SORT_LABELS[sort]}
            </option>
          ))}
        </Select>
      </div>

      {/* Keskeny képernyőn sort tör, így minden lehetőség látható marad (görgetés nélkül). */}
      <div role="group" aria-label="Szűrés állapot szerint" className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((status) => {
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
