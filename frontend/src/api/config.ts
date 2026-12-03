/** A backend címe záró perjel nélkül (`VITE_API_URL`). */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:5216').replace(/\/+$/, '')

/**
 * Mintaadatokkal fut-e az alkalmazás (`VITE_USE_MOCK`).
 * Csak a kifejezett `false` kapcsolja be a valódi backendet, így beállítás nélkül
 * az alkalmazás backend nélkül is elindul.
 */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
