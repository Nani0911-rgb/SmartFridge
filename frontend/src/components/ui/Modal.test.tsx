import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { Modal } from './Modal'

function Harness({ dismissible = true }: { dismissible?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Megnyitás
      </button>
      <Modal
        open={open}
        title="Próba ablak"
        description="Rövid leírás"
        onClose={() => setOpen(false)}
        dismissible={dismissible}
      >
        <p>Tartalom</p>
        <label>
          Első mező <input name="first" />
        </label>
        <button type="button">Utolsó gomb</button>
      </Modal>
    </>
  )
}

async function openModal(dismissible?: boolean) {
  const user = userEvent.setup()
  render(<Harness dismissible={dismissible} />)
  await user.click(screen.getByRole('button', { name: 'Megnyitás' }))
  return user
}

describe('Modal', () => {
  it('akadálymentes párbeszédablak címmel és leírással', async () => {
    await openModal()
    const dialog = screen.getByRole('dialog', { name: 'Próba ablak' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('Rövid leírás')
  })

  it('megnyitáskor az első mezőre kerül a fókusz', async () => {
    await openModal()
    expect(screen.getByLabelText('Első mező')).toHaveFocus()
  })

  it('Esc-re bezár, és a fókusz visszakerül a megnyitó gombra', async () => {
    const user = await openModal()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Megnyitás' })).toHaveFocus()
  })

  it('háttérkattintásra bezár, a panelre kattintás nem', async () => {
    const user = await openModal()
    await user.click(screen.getByText('Tartalom'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.click(screen.getByRole('dialog').parentElement!)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a ✕ gomb bezár', async () => {
    const user = await openModal()
    await user.click(screen.getByRole('button', { name: 'Bezárás' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('a fókusz nem szökik ki: Tab az utolsóról az elsőre, Shift+Tab az elsőről az utolsóra', async () => {
    const user = await openModal()
    const close = screen.getByRole('button', { name: 'Bezárás' })
    const last = screen.getByRole('button', { name: 'Utolsó gomb' })

    last.focus()
    await user.tab()
    expect(close).toHaveFocus()

    await user.tab({ shift: true })
    expect(last).toHaveFocus()
  })

  it('nem bezárható állapotban (pl. mentés közben) az Esc és a háttér nem zár be', async () => {
    const user = await openModal(false)
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('dialog').parentElement!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
