/**
 * Közös tesztbeállítás (a vitest.config.ts `setupFiles` tölti be minden tesztfájl előtt).
 */
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  // A renderelt komponensek, a böngészőtárolók és a hamis idő ne szivárogjon át a következő tesztbe.
  cleanup()
  localStorage.clear()
  sessionStorage.clear()
  vi.useRealTimers()
})
