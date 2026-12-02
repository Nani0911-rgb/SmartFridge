import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { DEFAULT_FILTERS, filtersToSearchParams, parseFilters, type FridgeFilters } from './filterFoodItems'

/** Ennyi gépelési szünet után kerül a keresett szöveg az URL-be. */
export const QUERY_URL_DELAY_MS = 300

/**
 * A Hűtőm szűrői az URL query paraméterekben (`?q=…&status=…&sort=…`), így frissítés és
 * vissza gomb után is megmaradnak.
 *
 * A keresőmező saját állapotot kap, és az URL-be csak rövid szünet után íródik: a router
 * alacsony prioritással frissíti az URL-t, ezért ha a mező közvetlenül az URL-ből venné az
 * értékét, gyors gépelésnél betűk vesznének el. Ha az URL kívülről változik (pl. „Szűrők
 * törlése”, vissza gomb), a mező átveszi az új értéket.
 */
export function useFridgeFilters() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlFilters = useMemo(() => parseFilters(searchParams), [searchParams])

  const [query, setQuery] = useState(urlFilters.query)
  /** Az utoljára általunk az URL-be írt keresés. */
  const [writtenQuery, setWrittenQuery] = useState(urlFilters.query)
  /** Az URL keresésének legutóbb látott értéke (a külső változás észleléséhez). */
  const [seenUrlQuery, setSeenUrlQuery] = useState(urlFilters.query)

  // Külső URL-változás: renderelés közbeni állapotigazítás (a React ajánlott mintája effekt helyett).
  if (urlFilters.query !== seenUrlQuery) {
    setSeenUrlQuery(urlFilters.query)
    if (urlFilters.query !== writtenQuery) {
      setQuery(urlFilters.query)
      setWrittenQuery(urlFilters.query)
    }
  }

  // A keresés késleltetett beírása az URL-be (a többi paraméter megtartásával).
  useEffect(() => {
    if (query === urlFilters.query) return
    const timer = setTimeout(() => {
      setWrittenQuery(query)
      setSearchParams((previous) => filtersToSearchParams({ ...parseFilters(previous), query }), { replace: true })
    }, QUERY_URL_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query, urlFilters.query, setSearchParams])

  const filters: FridgeFilters = useMemo(() => ({ ...urlFilters, query }), [urlFilters, query])

  /** Szűrők módosítása; a keresés azonnal hat a listára, az állapot és a rendezés azonnal az URL-be kerül. */
  const updateFilters = useCallback(
    (changes: Partial<FridgeFilters>) => {
      const nextQuery = changes.query ?? query
      setQuery(nextQuery)
      // Csak keresés változott: azt a késleltetett effekt írja az URL-be.
      if (changes.status === undefined && changes.sort === undefined) return

      setWrittenQuery(nextQuery)
      setSearchParams(
        (previous) => filtersToSearchParams({ ...parseFilters(previous), ...changes, query: nextQuery }),
        { replace: true },
      )
    },
    [query, setSearchParams],
  )

  /** Keresés és állapotszűrő törlése (a rendezés megmarad). */
  const clearFilters = useCallback(
    () => updateFilters({ query: DEFAULT_FILTERS.query, status: DEFAULT_FILTERS.status }),
    [updateFilters],
  )

  return { filters, updateFilters, clearFilters }
}
