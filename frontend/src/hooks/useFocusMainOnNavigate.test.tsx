import { useRef } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SkipLink } from '@/components/layout/SkipLink'
import { MAIN_CONTENT_ID, useFocusMainOnNavigate } from './useFocusMainOnNavigate'

function Layout() {
  const mainRef = useRef<HTMLElement>(null)
  useFocusMainOnNavigate(mainRef)
  return (
    <>
      <SkipLink />
      <nav>
        <Link to="/masik">Másik oldal</Link>
        <Link to="/?szures=1">Szűrés</Link>
      </nav>
      <main ref={mainRef} id={MAIN_CONTENT_ID} tabIndex={-1}>
        <Outlet />
      </main>
    </>
  )
}

function renderLayout() {
  const router = createMemoryRouter(
    [
      {
        element: <Layout />,
        children: [
          { path: '/', element: <h1>Első oldal</h1> },
          { path: '/masik', element: <h1>Másik oldal</h1> },
        ],
      },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
  return userEvent.setup()
}

describe('SkipLink és fókusz oldalváltáskor', () => {
  it('az „Ugrás a tartalomra” az első fókuszálható elem, és a fő tartalomra mutat', async () => {
    const user = renderLayout()

    await user.tab()
    const skipLink = screen.getByRole('link', { name: 'Ugrás a tartalomra' })
    expect(skipLink).toHaveFocus()
    expect(skipLink).toHaveAttribute('href', `#${MAIN_CONTENT_ID}`)
  })

  it('első megjelenéskor nem mozdítja a fókuszt; oldalváltáskor a fő tartalomra viszi', async () => {
    const user = renderLayout()
    expect(screen.getByRole('main')).not.toHaveFocus()

    await user.click(screen.getByRole('link', { name: 'Másik oldal' }))
    expect(await screen.findByRole('heading', { name: 'Másik oldal' })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveFocus()
  })

  it('ha csak a szűrés (query) változik, a fókusz marad', async () => {
    const user = renderLayout()
    const filterLink = screen.getByRole('link', { name: 'Szűrés' })

    await user.click(filterLink)
    expect(filterLink).toHaveFocus()
  })
})
