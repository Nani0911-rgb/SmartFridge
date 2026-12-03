/**
 * Közös szöveges keresés: kis- és nagybetűtől, valamint ékezettől független
 * (a Hűtőm és a Receptek oldal keresője is ezt használja).
 */

/** Összehasonlításhoz normalizált szöveg: „ Tojás ” → „tojas”. */
export function normalizeSearchText(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('hu').trim()
}

/** Igaz, ha a szöveg tartalmazza a keresett szöveget (üres keresésnél mindig igaz). */
export function matchesSearch(text: string, query: string): boolean {
  const normalizedQuery = normalizeSearchText(query)
  return normalizedQuery === '' || normalizeSearchText(text).includes(normalizedQuery)
}
