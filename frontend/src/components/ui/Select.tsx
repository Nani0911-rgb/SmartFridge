import { useId, type ComponentProps } from 'react'
import { ChevronDown, CircleExclamationPoint } from 'lucide-react'
import { cn } from '@/utils/cn'

interface SelectProps extends ComponentProps<'select'> {
  label: string
  hint?: string
  error?: string
  /** A címke vizuális elrejtése (képernyőolvasók továbbra is felolvassák). */
  hideLabel?: boolean
}

/** Legördülő lista, az `Input` megjelenésével és hibakezelésével. */
export function Select({ label, hint, error, hideLabel = false, id, className, children, ...props }: SelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const messageId = `${selectId}-message`
  const message = error ?? hint

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={selectId} className={cn('text-sm font-semibold text-ink', hideLabel && 'sr-only')}>
        {label}
      </label>

      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className={cn(
            'h-11 w-full appearance-none rounded-xl border bg-surface pr-10 pl-3.5 text-sm text-ink',
            'transition-colors duration-150 focus:ring-4 focus:outline-none',
            'disabled:cursor-not-allowed disabled:bg-canvas',
            error
              ? 'border-danger focus:border-danger focus:ring-danger/15'
              : 'border-line focus:border-primary focus:ring-primary/15',
          )}
          {...props}
        >
          {children}
        </select>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-ink-muted"
        />
      </div>

      {message && (
        <p
          id={messageId}
          className={cn('flex items-center gap-1.5 text-xs', error ? 'text-danger' : 'text-ink-muted')}
        >
          {error && <CircleExclamationPoint size={14} aria-hidden="true" />}
          {message}
        </p>
      )}
    </div>
  )
}
