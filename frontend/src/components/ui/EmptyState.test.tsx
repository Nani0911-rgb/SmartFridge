import { render, screen } from '@testing-library/react'
import { Inbox } from 'lucide-react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from './EmptyState'

describe('EmptyState', () => {
  it('alapból h2 címmel, leírással és teendővel jelenik meg', () => {
    render(
      <EmptyState
        icon={Inbox}
        title="Üres a lista"
        description="Vegyél fel egy tételt."
        action={<button type="button">Új tétel</button>}
      />,
    )

    expect(screen.getByRole('heading', { level: 2, name: 'Üres a lista' })).toBeInTheDocument()
    expect(screen.getByText('Vegyél fel egy tételt.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Új tétel' })).toBeInTheDocument()
  })

  it('önálló oldalon (pl. 404) h1 lehet a címe', () => {
    render(<EmptyState icon={Inbox} title="Az oldal nem található" headingLevel="h1" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Az oldal nem található' })).toBeInTheDocument()
  })
})
