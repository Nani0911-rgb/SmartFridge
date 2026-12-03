/// <reference types="vite/client" />

/** A `.env` fájlban megadható környezeti változók (lásd `.env.example`). */
interface ImportMetaEnv {
  /** A backend címe, pl. `http://localhost:5216`. */
  readonly VITE_API_URL?: string
  /** `'true'`: mintaadatok, `'false'`: valódi backend. */
  readonly VITE_USE_MOCK?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
