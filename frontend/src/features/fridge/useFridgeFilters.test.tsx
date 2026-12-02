import type { ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { useFridgeFilters } from './useFridgeFilters'

/** A hookot egy memóriabeli router alatt futtatja, hogy az URL ellenőrizhető legyen. */
function renderFilters(initialEntry = '/hutom') {
  let router!: ReturnType<typeof createMemoryRouter>
  const wrapper = ({ children }: { children: ReactNode }) => {
    router ??= createMemoryRouter([{ path: '/hutom', element: children }], { initialEntries: [initialEntry] })
    return <RouterProvider router={router} />
  }
  const hook = renderHook(() => useFridgeFilters(), { wrapper })
  return { ...hook, search: () => router.state.location.search, navigate: (to: string) => router.navigate(to) }
}

describe('useFridgeFilters', () => {
  it('az URL-ből indul', () => {
    const { result } = renderFilters('/hutom?q=tej&status=soon&sort=name')
    expect(result.current.filters).toEqual({ query: 'tej', status: 'soon', sort: 'name' })
  })

  it('a keresés azonnal hat, az URL-be késleltetve kerül', async () => {
    const { result, search } = renderFilters()
    act(() => result.current.updateFilters({ query: 'tojas' }))

    expect(result.current.filters.query).toBe('tojas')
    expect(search()).toBe('')
    await waitFor(() => expect(search()).toBe('?q=tojas'))
  })

  it('gyors egymás utáni bevitelnél nem vesznek el karakterek', async () => {
    const { result, search } = renderFilters()
    for (const value of ['t', 'to', 'toj', 'toja', 'tojas']) {
      act(() => result.current.updateFilters({ query: value }))
    }

    expect(result.current.filters.query).toBe('tojas')
    await waitFor(() => expect(search()).toBe('?q=tojas'))
    expect(result.current.filters.query).toBe('tojas')
  })

  it('az állapot és a rendezés azonnal az URL-be kerül, a keresés megmarad', async () => {
    const { result, search } = renderFilters('/hutom?q=tej')
    act(() => result.current.updateFilters({ status: 'expired' }))
    await waitFor(() => expect(search()).toBe('?q=tej&status=expired'))

    act(() => result.current.updateFilters({ sort: 'added' }))
    await waitFor(() => expect(search()).toBe('?q=tej&status=expired&sort=added'))
    expect(result.current.filters).toEqual({ query: 'tej', status: 'expired', sort: 'added' })
  })

  it('külső URL-változásnál (pl. vissza gomb) a keresőmező átveszi az értéket', async () => {
    const { result, navigate } = renderFilters('/hutom?q=tej')
    await act(() => navigate('/hutom?q=alma&status=ok'))

    expect(result.current.filters).toEqual({ query: 'alma', status: 'ok', sort: 'expiration' })
  })

  it('a szűrők törlése a keresést és az állapotot törli, a rendezést megtartja', async () => {
    const { result, search } = renderFilters('/hutom?q=tej&status=soon&sort=name')
    act(() => result.current.clearFilters())

    expect(result.current.filters).toEqual({ query: '', status: 'all', sort: 'name' })
    await waitFor(() => expect(search()).toBe('?sort=name'))
  })
})
