import { describe, expect, it, vi } from 'vitest'
import { ApiError } from './errors'
import { onSessionExpired, withSessionExpiry } from './sessionExpiry'

const unauthorized = new ApiError('Bejelentkezés szükséges.', 'unauthorized', 401)

describe('withSessionExpiry', () => {
  it('401-es hibánál értesíti a feliratkozókat, és a hibát továbbdobja', async () => {
    const listener = vi.fn()
    const unsubscribe = onSessionExpired(listener)
    const service = withSessionExpiry({ load: () => Promise.reject(unauthorized) })

    await expect(service.load()).rejects.toBe(unauthorized)
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('más hibánál és sikeres hívásnál nem jelez; az eredmény és a paraméterek változatlanok', async () => {
    const listener = vi.fn()
    const unsubscribe = onSessionExpired(listener)
    const serverError = new ApiError('Szerverhiba történt.', 'server_error', 500)
    const service = withSessionExpiry({
      double: (value: number) => Promise.resolve(value * 2),
      fail: () => Promise.reject(serverError),
    })

    await expect(service.double(21)).resolves.toBe(42)
    await expect(service.fail()).rejects.toBe(serverError)
    expect(listener).not.toHaveBeenCalled()
    unsubscribe()
  })

  it('leiratkozás után nem hívja a figyelőt', async () => {
    const listener = vi.fn()
    onSessionExpired(listener)()
    const service = withSessionExpiry({ load: () => Promise.reject(unauthorized) })

    await expect(service.load()).rejects.toBe(unauthorized)
    expect(listener).not.toHaveBeenCalled()
  })
})
