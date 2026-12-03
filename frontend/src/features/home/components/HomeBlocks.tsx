import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, RotateCw, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { cn } from '@/utils/cn'

interface SummaryCardProps {
  label: string
  icon: LucideIcon
  to: string
  /** A szám; null, ha még töltődik vagy hiba történt. */
  value: number | null
  /** Kis kiegészítő szöveg a szám alatt (pl. „1 lejárt · 2 hamarosan”). */
  hint?: string
  isLoading: boolean
  error: string | null
  onRetry: () => void
  /** Kiemelés (pl. ha van lejárt tétel). */
  tone?: 'default' | 'warning'
}

/**
 * Összesítő kártya a kezdőlap tetején: kattintásra a megfelelő oldalra visz.
 * Betöltés közben helykitöltő, hibánál üzenet és újrapróbálás (ilyenkor nem link).
 */
export function SummaryCard({ label, icon: Icon, to, value, hint, isLoading, error, onRetry, tone = 'default' }: SummaryCardProps) {
  const iconBox = (
    <span
      className={cn(
        'flex size-10 shrink-0 items-center justify-center rounded-xl',
        tone === 'warning' ? 'bg-peach-soft text-ink' : 'bg-sage-soft text-primary',
      )}
    >
      <Icon size={22} aria-hidden="true" />
    </span>
  )

  if (error) {
    return (
      <Card padding="sm" className="flex h-full flex-col gap-2">
        <CardHeading icon={iconBox} label={label} />
        <p role="alert" className="text-sm text-danger">
          Nem sikerült betölteni.
        </p>
        <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry} className="mt-auto self-start">
          Újrapróbálás
        </Button>
      </Card>
    )
  }

  if (isLoading || value === null) {
    return (
      <Card padding="sm" className="flex h-full animate-pulse flex-col gap-3" aria-busy="true">
        <CardHeading icon={iconBox} label={label} />
        <div className="h-8 w-12 rounded-lg bg-line" aria-hidden="true" />
        <span className="sr-only">Betöltés…</span>
      </Card>
    )
  }

  return (
    <Link to={to} className="group rounded-2xl">
      <Card padding="sm" className="flex h-full flex-col gap-2 transition-colors duration-150 group-hover:border-sage">
        <CardHeading icon={iconBox} label={label} />
        <p className="text-3xl font-extrabold tracking-tight">{value}</p>
        {hint && <p className="text-sm text-ink-muted">{hint}</p>}
      </Card>
    </Link>
  )
}

/** Ikon és felirat: keskeny (kétoszlopos mobil) kártyán egymás alatt, szélesebben egymás mellett. */
function CardHeading({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
      {icon}
      <p className="min-w-0 text-sm font-semibold wrap-break-word">{label}</p>
    </div>
  )
}

interface HomeSectionProps {
  title: string
  icon: LucideIcon
  /** Link a blokk jobb felső sarkában (pl. „Összes megtekintése”). */
  link?: { to: string; label: string }
  children: ReactNode
}

/** A kezdőlap egy tartalmi blokkja (pl. „Hamarosan lejár”). */
export function HomeSection({ title, icon: Icon, link, children }: HomeSectionProps) {
  return (
    <section aria-label={title} className="min-w-0">
      <Card padding="md" className="flex h-full flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Icon size={22} className="text-primary" aria-hidden="true" />
            {title}
          </h2>
          {link && (
            <Link
              to={link.to}
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary underline-offset-2 hover:underline"
            >
              {link.label}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
        {children}
      </Card>
    </section>
  )
}

/** Blokkon belüli hiba újrapróbálással. */
export function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-danger/20 bg-danger-soft p-4 text-sm text-danger">
      <p>{message}</p>
      <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry} className="mt-3">
        Újrapróbálás
      </Button>
    </div>
  )
}

/** Blokkon belüli üres állapot (barátságos üzenet, opcionális művelettel). */
export function SectionEmpty({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl bg-canvas p-6 text-center text-sm text-ink-muted">
      <span className="flex size-11 items-center justify-center rounded-xl bg-sage-soft text-primary">
        <Icon size={22} aria-hidden="true" />
      </span>
      {children}
    </div>
  )
}

/** Blokkon belüli betöltésjelző (`rows` darab sor). */
export function SectionSkeleton({ rows, rowClassName = 'h-14' }: { rows: number; rowClassName?: string }) {
  return (
    <div role="status" aria-label="Betöltés…" className="flex animate-pulse flex-col gap-2">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className={cn('rounded-xl bg-canvas', rowClassName)} aria-hidden="true" />
      ))}
    </div>
  )
}
