import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LoadError } from './LoadError'

describe('LoadError', () => {
  it('hibaüzenetként felolvasva mutatja a címet és az üzenetet; az „Újrapróbálás” újratölt', async () => {
    const onRetry = vi.fn()
    render(<LoadError title="Nem sikerült betölteni a recepteket" message="Szerverhiba történt." onRetry={onRetry} />)

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent('Nem sikerült betölteni a recepteket')
    expect(alert).toHaveTextContent('Szerverhiba történt.')

    await userEvent.click(screen.getByRole('button', { name: 'Újrapróbálás' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('újrapróbálás közben a gomb tiltott', () => {
    render(<LoadError title="Hiba" message="Szerverhiba történt." onRetry={() => {}} isRetrying />)
    expect(screen.getByRole('button', { name: /Újrapróbálás/ })).toBeDisabled()
  })
})
