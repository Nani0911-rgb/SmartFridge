import { useEffect, useEffectEvent, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

const FIELD_SELECTOR = 'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])'

function getFocusable(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
}

interface ModalProps {
  open: boolean
  title: string
  description?: string
  /** Bezárás: Esc, háttérkattintás, ✕ gomb. */
  onClose: () => void
  /** Ha hamis (pl. mentés közben), az Esc és a háttérkattintás nem zár be. */
  dismissible?: boolean
  children: ReactNode
}

/**
 * Akadálymentes párbeszédablak.
 * - `role="dialog"`, `aria-modal`, a címmel (és leírással) címkézve
 * - megnyitáskor az első űrlapmezőre (ennek hiányában az első gombra) kerül a fókusz,
 *   bezáráskor visszakerül oda, ahol megnyitás előtt volt (pl. a megnyitó gombra)
 * - a Tab / Shift+Tab nem viszi ki a fókuszt az ablakból
 * - mobilon teljes szélességű, alulról nyíló lap; nagyobb képernyőn középre igazított
 */
export function Modal({ open, title, description, onClose, dismissible = true, children }: ModalProps) {
  const titleId = useId()
  const descriptionId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)

  const requestClose = useEffectEvent(() => {
    if (dismissible) onClose()
  })

  useEffect(() => {
    if (!open) return

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const body = bodyRef.current
    const panel = panelRef.current
    const initialFocus =
      body?.querySelector<HTMLElement>(FIELD_SELECTOR) ?? (body && getFocusable(body)[0]) ?? panel
    initialFocus?.focus()

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        requestClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow
      if (previouslyFocused?.isConnected) previouslyFocused.focus()
    }
  }, [open])

  if (!open) return null

  /** Fókuszcsapda: a Tab az utolsó elemről az elsőre ugrik, a Shift+Tab fordítva. */
  const handlePanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Tab' || !panelRef.current) return
    const focusable = getFocusable(panelRef.current)
    if (focusable.length === 0) {
      event.preventDefault()
      return
    }
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement
    const isInside = panelRef.current.contains(active)

    if (event.shiftKey && (active === first || !isInside)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || !isInside)) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4"
      onMouseDown={(event) => {
        // Csak a háttérre kattintás zár be (a panelen belüli kattintás vagy kijelölés nem).
        if (event.target === event.currentTarget && dismissible) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
        onKeyDown={handlePanelKeyDown}
        className="flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-surface shadow-raised focus:outline-none sm:max-w-lg sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-bold text-ink">
              {title}
            </h2>
            {description && (
              <p id={descriptionId} className="mt-1 text-sm text-ink-muted">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={!dismissible}
            aria-label="Bezárás"
            className="-mt-2 -mr-3 flex size-11 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-ink/5 hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div
          ref={bodyRef}
          className="overflow-y-auto overscroll-contain px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6"
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
