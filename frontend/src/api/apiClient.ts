/**
 * Vékony `fetch`-burkoló a SmartFridge backendhez.
 *
 * - A bejelentkezés HttpOnly sütiben utazik, ezért minden kérés `credentials: 'include'`.
 * - Siker esetén a JSON választ adja vissza (204-nél és üres törzsnél `undefined`-ot).
 * - Hiba esetén `ApiError`-t dob a backend `{ message }` szövegével; 401-nél `unauthorized` kóddal.
 */
import { API_URL } from './config'
import { ApiError } from './errors'

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface RequestOptions {
  method?: HttpMethod
  /** JSON-ként küldött törzs. */
  body?: unknown
  signal?: AbortSignal
}

const STATUS_CODES: Record<number, string> = {
  400: 'validation',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
}

const STATUS_MESSAGES: Record<string, string> = {
  validation: 'Hibás vagy hiányos adatok.',
  unauthorized: 'Bejelentkezés szükséges.',
  forbidden: 'Nincs jogosultságod ehhez a művelethez.',
  not_found: 'A keresett elem nem található.',
  conflict: 'Az adat ütközik egy meglévővel.',
  server_error: 'Szerverhiba történt. Kérjük, próbáld újra később.',
}

/** A válasz törzse JSON-ként, vagy `undefined`, ha üres vagy nem JSON. */
async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined
  const text = await response.text()
  if (!text) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/**
 * A hibaüzenet kiolvasása: a backend saját `{ message }` formátuma, vagy az ASP.NET
 * automatikus validációs válasza (ProblemDetails: `errors` / `title`).
 */
function extractMessage(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined
  const data = body as { message?: unknown; errors?: unknown; title?: unknown }

  if (typeof data.message === 'string' && data.message) return data.message

  if (data.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors as Record<string, unknown>).flat()[0]
    if (typeof first === 'string') return first
  }
  return typeof data.title === 'string' ? data.title : undefined
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'include',
      signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(
      'Nem sikerült kapcsolódni a szerverhez. Ellenőrizd, hogy fut-e a backend.',
      'network',
    )
  }

  const data = await readBody(response)

  if (!response.ok) {
    const code = STATUS_CODES[response.status] ?? (response.status >= 500 ? 'server_error' : 'unknown')
    const message = extractMessage(data) ?? STATUS_MESSAGES[code] ?? STATUS_MESSAGES.server_error
    throw new ApiError(message, code, response.status)
  }

  return data as T
}

/** Rövidítések a gyakori HTTP-metódusokhoz. */
export const api = {
  get: <T>(path: string, signal?: AbortSignal) => apiRequest<T>(path, { signal }),
  post: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  delete: <T = void>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
}
