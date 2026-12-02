/**
 * A Hűtőm oldal a valódi mock szolgáltatással (`VITE_USE_MOCK` alapértelmezés: mock),
 * a demófelhasználó mintaadataival. A mock mesterséges késleltetése miatt a `findBy…`
 * lekérdezések hosszabb időt kapnak.
 */
import { fireEvent, render, screen, waitFor, waitForElementToBeRemoved, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { foodService } from '@/api/foodService'
import { FridgePage } from './FridgePage'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const WAIT = { timeout: 3000 }

async function renderPage() {
  const user = userEvent.setup()
  render(<FridgePage />)
  await screen.findByText('10 tétel', undefined, WAIT)
  return user
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  sessionStorage.setItem(SESSION_KEY, '1') // demófiók
})

describe('FridgePage', () => {
  it('hozzáadás után megjelenik az új tétel és a visszajelzés', async () => {
    const user = await renderPage()

    await user.click(screen.getByRole('button', { name: 'Új élelmiszer' }))
    const dialog = screen.getByRole('dialog', { name: 'Új élelmiszer' })
    expect(within(dialog).getByLabelText('Élelmiszer neve')).toHaveFocus()

    await user.type(within(dialog).getByLabelText('Élelmiszer neve'), 'Maradék lecsó')
    await user.type(within(dialog).getByLabelText('Mennyiség'), '0,5')
    await user.selectOptions(within(dialog).getByLabelText('Mértékegység'), 'kg')
    fireEvent.change(within(dialog).getByLabelText('Lejárati dátum'), { target: { value: '2026-12-04' } })
    await user.type(within(dialog).getByLabelText(/^Kalória/), '95')
    await user.click(within(dialog).getByRole('button', { name: 'Hozzáadás' }))

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
    expect(screen.getByText('Maradék lecsó hozzáadva.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Maradék lecsó' }, WAIT)).toBeInTheDocument()
    expect(screen.getByText('11 tétel')).toBeInTheDocument()
    // A fókusz visszakerül a megnyitó gombra.
    expect(screen.getByRole('button', { name: 'Új élelmiszer' })).toHaveFocus()
  })

  it('módosítás után a kártya az új mennyiséget mutatja', async () => {
    const user = await renderPage()

    await user.click(screen.getByRole('button', { name: 'Vaj módosítása' }))
    const dialog = screen.getByRole('dialog', { name: 'Élelmiszer módosítása' })
    const quantity = within(dialog).getByLabelText('Mennyiség')
    expect(quantity).toHaveValue('250')
    await user.clear(quantity)
    await user.type(quantity, '125,5')
    await user.click(within(dialog).getByRole('button', { name: 'Módosítások mentése' }))

    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'), WAIT)
    expect(screen.getByText('Vaj módosítva.')).toBeInTheDocument()
    const card = (await screen.findByRole('heading', { name: 'Vaj' }, WAIT)).closest('li')!
    await waitFor(() => expect(within(card).getByText('125,5')).toBeInTheDocument(), WAIT)
  })

  it('törlés megerősítés után a tétel eltűnik', async () => {
    const user = await renderPage()

    await user.click(screen.getByRole('button', { name: 'Vaj törlése' }))
    const dialog = screen.getByRole('dialog', { name: 'Élelmiszer törlése' })
    expect(dialog).toHaveTextContent('Biztosan törlöd: Vaj (250 g)?')

    await user.click(within(dialog).getByRole('button', { name: 'Törlés' }))

    await waitForElementToBeRemoved(() => screen.queryByRole('heading', { name: 'Vaj' }), WAIT)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('Vaj törölve.')).toBeInTheDocument()
    expect(screen.getByText('9 tétel')).toBeInTheDocument()
  })

  it('a Mégse gomb nem töröl', async () => {
    const user = await renderPage()
    const deleteSpy = vi.spyOn(foodService, 'deleteFoodItem')

    await user.click(screen.getByRole('button', { name: 'Vaj törlése' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mégse' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deleteSpy).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: 'Vaj' })).toBeInTheDocument()
    expect(screen.getByText('10 tétel')).toBeInTheDocument()
  })

  it('üres hűtőnél az EmptyState gombjával is lehet hozzáadni', async () => {
    localStorage.setItem('smartfridge:foodItems:1', '[]')
    const user = userEvent.setup()
    render(<FridgePage />)

    await user.click(await screen.findByRole('button', { name: 'Első élelmiszer hozzáadása' }, WAIT))
    expect(screen.getByRole('dialog', { name: 'Új élelmiszer' })).toBeInTheDocument()
  })
})
