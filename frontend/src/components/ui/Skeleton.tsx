import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

/**
 * Helykitöltő elem betöltés közben (halványan pulzáló doboz). Méretét és formáját a `className`
 * adja; a valódi tartalom méretét kövesse, hogy betöltés után ne ugorjon az elrendezés.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('animate-pulse rounded-full bg-line', className)} />
}

interface LoadingStateProps {
  children: ReactNode
  /** A képernyőolvasónak felolvasott szöveg. */
  label?: string
  className?: string
}

/**
 * Betöltési állapot: a helykitöltők köré `role="status"`-t és felolvasható feliratot tesz.
 * Minden oldal és blokk betöltésjelzője ebbe kerüljön.
 */
export function LoadingState({ children, label = 'Betöltés…', className }: LoadingStateProps) {
  return (
    <div role="status" aria-label={label} className={className}>
      {children}
    </div>
  )
}
