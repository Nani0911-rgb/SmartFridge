import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

/** Ennyi gépelési szünet után kerül a keresett szöveg az URL-be. */
export const QUERY_URL_DELAY_MS = 300

/** Szűrők, amelyeknek van szabad szöveges keresése (`query`). */
export interface QueryFilters {
  query: string
}

interface UrlFiltersOptions<F extends QueryFilters> {
  /** URL query paraméterekből szűrők (ismeretlen értéknél alapértelmezéssel). Stabil (modulszintű) függvény legyen. */
  parse: (params: URLSearchParams) => F
  /** Szűrőkből URL query paraméterek. Stabil (modulszintű) függvény legyen. */
  serialize: (filters: F) => URLSearchParams
}

/**
 * Szűrők az URL query paraméterekben, így frissítés és vissza gomb után is megmaradnak.
 *
 * A keresőmező (`query`) saját állapotot kap, és az URL-be csak rövid szünet után íródik: a router
 * alacsony prioritással frissíti az URL-t, ezért ha a mező közvetlenül az URL-ből venné az
 * értékét, gyors gépelésnél betűk vesznének el. Ha az URL kívülről változik (pl. „Szűrők
 * törlése”, vissza gomb), a mező átveszi az új értéket. A többi szűrő azonnal az URL-be kerül.
 */
export function useUrlFilters<F extends QueryFilters>({ parse, serialize }: UrlFiltersOptions<F>) {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlFilters = useMemo(() => parse(searchParams), [parse, searchParams])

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
      setSearchParams((previous) => serialize({ ...parse(previous), query }), { replace: true })
    }, QUERY_URL_DELAY_MS)
    return () => clearTimeout(timer)
  }, [query, urlFilters.query, parse, serialize, setSearchParams])

  const filters: F = useMemo(() => ({ ...urlFilters, query }), [urlFilters, query])

  /** Szűrők módosítása; a keresés azonnal hat a listára, a többi szűrő azonnal az URL-be kerül. */
  const updateFilters = useCallback(
    (changes: Partial<F>) => {
      const nextQuery = changes.query ?? query
      setQuery(nextQuery)
      // Csak keresés változott: azt a késleltetett effekt írja az URL-be.
      if (Object.keys(changes).every((key) => key === 'query')) return

      setWrittenQuery(nextQuery)
      setSearchParams((previous) => serialize({ ...parse(previous), ...changes, query: nextQuery }), {
        replace: true,
      })
    },
    [query, parse, serialize, setSearchParams],
  )

  return { filters, updateFilters }
}
