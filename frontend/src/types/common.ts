/** Csak dátum, ISO 8601 formátumban: `ÉÉÉÉ-HH-NN` (pl. „2026-12-10”). A backend `DateOnly` típusa. */
export type IsoDateString = string

/** Dátum és időpont ISO 8601 formátumban (pl. „2026-12-02T09:30:00Z”). A backend `DateTime` típusa. */
export type IsoDateTimeString = string
