import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LoadingState, Skeleton } from './Skeleton'

describe('LoadingState és Skeleton', () => {
  it('a betöltésjelző felolvasható állapot, a helykitöltők rejtettek a képernyőolvasó elől', () => {
    const { container } = render(
      <LoadingState>
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-5 w-16" />
      </LoadingState>,
    )

    expect(screen.getByRole('status', { name: 'Betöltés…' })).toBeInTheDocument()
    const placeholders = container.querySelectorAll('[aria-hidden="true"]')
    expect(placeholders).toHaveLength(2)
    // A megadott méret a pulzáló alapstílus mellé kerül.
    expect(placeholders[0]).toHaveClass('h-5', 'w-32', 'animate-pulse')
  })

  it('egyedi felirat adható', () => {
    render(
      <LoadingState label="Receptek betöltése…">
        <Skeleton />
      </LoadingState>,
    )
    expect(screen.getByRole('status', { name: 'Receptek betöltése…' })).toBeInTheDocument()
  })
})
