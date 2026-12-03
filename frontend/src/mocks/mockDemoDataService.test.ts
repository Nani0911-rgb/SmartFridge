import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockAuthService } from './mockAuthService'
import { mockDemoDataService } from './mockDemoDataService'
import { mockFoodService } from './mockFoodService'
import { mockNotificationService } from './mockNotificationService'
import { mockShoppingListService } from './mockShoppingListService'

const SESSION_KEY = 'smartfridge:mock-session-user-id'
const loginAs = (userId: number) => sessionStorage.setItem(SESSION_KEY, String(userId))

async function call<T>(promise: Promise<T>): Promise<T> {
  const settled = promise.then(
    (value) => ({ ok: true as const, value }),
    (error: unknown) => ({ ok: false as const, error }),
  )
  await vi.runAllTimersAsync()
  const result = await settled
  if (!result.ok) throw result.error
  return result.value
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 2, 12))
  loginAs(1)
})

describe('mockDemoDataService', () => {
  it('bejelentkezés nélkül 401', async () => {
    sessionStorage.removeItem(SESSION_KEY)
    await expect(call(mockDemoDataService.reset())).rejects.toMatchObject({ code: 'unauthorized', status: 401 })
  })

  it('a hűtőt, a bevásárlólistát és az értesítéseket visszaállítja a mintaadatokra', async () => {
    const sampleFridge = await call(mockFoodService.getFoodItems())
    const sampleList = await call(mockShoppingListService.getItems())
    const [notification] = await call(mockNotificationService.getNotifications())

    // Saját módosítások
    for (const item of sampleFridge) await call(mockFoodService.deleteFoodItem(item.id))
    await call(mockShoppingListService.deleteItem(sampleList[0].id))
    await call(mockNotificationService.markAsRead(notification.id))

    await call(mockDemoDataService.reset())

    const fridge = await call(mockFoodService.getFoodItems())
    expect(fridge.map((item) => [item.name, item.quantity, item.unit, item.expirationDate])).toEqual(
      sampleFridge.map((item) => [item.name, item.quantity, item.unit, item.expirationDate]),
    )
    const list = await call(mockShoppingListService.getItems())
    expect(list.map((item) => [item.ingredientName, item.quantity, item.isChecked])).toEqual(
      sampleList.map((item) => [item.ingredientName, item.quantity, item.isChecked]),
    )
    // Az értesítések a mintahűtőből újra létrejönnek, mind olvasatlanul.
    const notifications = await call(mockNotificationService.getNotifications())
    expect(notifications).toHaveLength(6)
    expect(notifications.every((item) => !item.isRead)).toBe(true)
  })

  it('más felhasználó adataihoz nem nyúl', async () => {
    const other = await call(
      mockAuthService.register({ userName: 'masik', email: 'masik@pelda.hu', password: 'Jelszo123' }),
    )
    loginAs(other.id)
    localStorage.setItem(`smartfridge:foodItems:${other.id}`, '[]')

    loginAs(1)
    await call(mockDemoDataService.reset())

    loginAs(other.id)
    expect(await call(mockFoodService.getFoodItems())).toEqual([])
  })
})
