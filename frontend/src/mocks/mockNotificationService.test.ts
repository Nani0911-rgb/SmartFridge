import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDateFromToday } from '@/features/fridge/expiration'
import type { FoodItem } from '@/types/food'
import { mockAuthService } from './mockAuthService'
import { mockFoodService } from './mockFoodService'
import { mockNotificationService as service } from './mockNotificationService'

/** A mock munkamenet kulcsa (lásd mockAuthService); a teszt ezzel „jelentkezteti be” a felhasználót. */
const SESSION_KEY = 'smartfridge:mock-session-user-id'
const loginAs = (userId: number) => sessionStorage.setItem(SESSION_KEY, String(userId))

/** Lefuttatja a mock hívást; a mesterséges késleltetést a hamis időzítők átugorják. */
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

const food = (id: number, name: string, expiresInDays: number): FoodItem => ({
  id,
  userId: 1,
  name,
  quantity: 1,
  unit: 'db',
  expirationDate: getDateFromToday(expiresInDays),
  caloriesPer100: 0,
  ingredientId: null,
})

/** A hűtő tartalma a mintaadatok helyett (a `mockFoodService` tárolója). */
const setFridge = (items: FoodItem[], userId = 1) =>
  localStorage.setItem(`smartfridge:foodItems:${userId}`, JSON.stringify(items))

const messages = async () => (await call(service.getNotifications())).map((notification) => notification.message)

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 2, 12)) // 2026. december 2., 12:00 (helyi idő; UTC szerint is ez a nap)
  loginAs(1)
})

describe('mockNotificationService', () => {
  it('bejelentkezés nélkül minden művelet 401-es hibát ad', async () => {
    sessionStorage.removeItem(SESSION_KEY)
    const unauthorized = { code: 'unauthorized', status: 401, message: 'Bejelentkezés szükséges.' }
    await expect(call(service.getNotifications())).rejects.toMatchObject(unauthorized)
    await expect(call(service.markAsRead(1))).rejects.toMatchObject(unauthorized)
    await expect(call(service.deleteNotification(1))).rejects.toMatchObject(unauthorized)
  })

  it('a 3 napon belül lejáró és a lejárt tételekhez létrehozza az értesítést, a backend szövegeivel', async () => {
    setFridge([
      food(1, 'Tej', -2),
      food(2, 'Kefir', 0),
      food(3, 'Tejföl', 1),
      food(4, 'Sajt', 3),
      food(5, 'Vaj', 4),
      food(6, 'Tojás', 30),
    ])

    const notifications = await call(service.getNotifications())

    // Egyszerre jöttek létre: azonos időpontnál a nagyobb azonosító van elöl.
    expect(notifications.map((notification) => notification.message)).toEqual([
      'A(z) Sajt 3 nap múlva lejár.',
      'A(z) Tejföl 1 nap múlva lejár.',
      'A(z) Kefir ma lejár!',
      'A(z) Tej lejárt!',
    ])
    expect(notifications[3]).toEqual({
      id: expect.any(Number),
      foodItemId: 1,
      foodItemName: 'Tej',
      expirationDate: '2026-11-30',
      message: 'A(z) Tej lejárt!',
      isRead: false,
      createdAt: '2026-12-02T11:00:00.300Z', // a mock 300 ms-os hálózati késleltetése után
    })
  })

  it('a mintahűtőhöz (első belépéskor) is létrejönnek az értesítések', async () => {
    const notifications = await call(service.getNotifications())
    expect(notifications.map((notification) => notification.foodItemName)).toEqual([
      'Trappista sajt',
      'Maradék pörkölt',
      'Darált sertéshús',
      'Tejföl (20%)',
      'Csirkemell',
      'Tej (2,8%)',
    ])
  })

  it('#45: nem duplikál, de a szöveg a mai naphoz igazodik (másnap frissül)', async () => {
    setFridge([food(1, 'Tej', 2)])
    const [first] = await call(service.getNotifications())
    expect(first.message).toBe('A(z) Tej 2 nap múlva lejár.')

    vi.setSystemTime(new Date(2026, 11, 3, 12)) // másnap már 1 nap van hátra
    const [nextDay] = await call(service.getNotifications())
    expect(nextDay).toEqual({ ...first, message: 'A(z) Tej 1 nap múlva lejár.' })

    vi.setSystemTime(new Date(2026, 11, 4, 12))
    expect(await messages()).toEqual(['A(z) Tej ma lejár!'])
    vi.setSystemTime(new Date(2026, 11, 5, 12))
    expect(await messages()).toEqual(['A(z) Tej lejárt!'])
  })

  it('#45: a lejárati dátum módosítása után új értesítés jön az új dátumra, a régi eltűnik', async () => {
    setFridge([food(1, 'Tej', 1)])
    const [original] = await call(service.getNotifications())

    setFridge([food(1, 'Tej', 3)])
    const [updated] = await call(service.getNotifications())
    expect(updated.id).not.toBe(original.id)
    expect(updated).toMatchObject({ foodItemId: 1, expirationDate: '2026-12-05', message: 'A(z) Tej 3 nap múlva lejár.' })
    expect(await call(service.getNotifications())).toHaveLength(1)

    // 3 napon túlra tolva: a régiek elavultak, új nem jár.
    setFridge([food(1, 'Tej', 10)])
    expect(await call(service.getNotifications())).toEqual([])
  })

  it('#45: az elvetett értesítés dátumváltás után sem jön vissza ugyanarra a dátumra, de az új dátumra igen', async () => {
    setFridge([food(1, 'Tej', 1)])
    const [milk] = await call(service.getNotifications())
    await call(service.deleteNotification(milk.id))

    setFridge([food(1, 'Tej', 2)])
    const [moved] = await call(service.getNotifications())
    expect(moved.expirationDate).toBe('2026-12-04')

    setFridge([food(1, 'Tej', 1)]) // vissza az elvetett dátumra: az elvetett marad elvetett
    expect(await call(service.getNotifications())).toEqual([])
  })

  it('a korábban (dátum nélkül) tárolt értesítések a tétel jelenlegi dátumát kapják, mint a backend migrációjában', async () => {
    setFridge([food(1, 'Tej', 1)])
    localStorage.setItem(
      'smartfridge:notifications:1',
      JSON.stringify([
        { id: 50, userId: 1, foodItemId: 1, message: 'régi szöveg', isRead: true, createdAt: '2026-12-01T10:00:00.000Z' },
      ]),
    )

    const notifications = await call(service.getNotifications())

    expect(notifications).toEqual([
      expect.objectContaining({ id: 50, expirationDate: '2026-12-03', message: 'A(z) Tej 1 nap múlva lejár.', isRead: true }),
    ])
  })

  it('legújabb elöl: a később létrejött értesítés kerül előre', async () => {
    setFridge([food(1, 'Tej', 1)])
    await call(service.getNotifications())

    vi.setSystemTime(new Date(2026, 11, 3, 9))
    localStorage.setItem('smartfridge:foodItems:nextId', '100') // ne ütközzön a kézzel megadott azonosítókkal
    await call(mockFoodService.addFoodItem({ name: 'Kefir', quantity: 1, unit: 'l', expirationDate: '2026-12-04', caloriesPer100: 0 }))

    // A Tej szövege a mai naphoz igazodik (#45): december 3-án már ma jár le.
    expect(await messages()).toEqual(['A(z) Kefir 1 nap múlva lejár.', 'A(z) Tej ma lejár!'])
  })

  it('a „ma” a backendhez hasonlóan UTC szerinti nap', async () => {
    // Helyi idő szerint december 2. 00:30, UTC szerint még december 1.
    vi.setSystemTime(new Date(2026, 11, 2, 0, 30))
    setFridge([{ ...food(1, 'Tej', 0), expirationDate: '2026-12-02' }])
    expect(await messages()).toEqual(['A(z) Tej 1 nap múlva lejár.'])
  })

  it('olvasottnak jelölés: a frissített értesítést adja, és megmarad', async () => {
    setFridge([food(1, 'Tej', 1), food(2, 'Kefir', 1)])
    const [kefir] = await call(service.getNotifications())

    const updated = await call(service.markAsRead(kefir.id))

    expect(updated).toEqual({ ...kefir, isRead: true })
    expect((await call(service.getNotifications())).map((notification) => notification.isRead)).toEqual([true, false])
  })

  it('elvetés: az értesítés eltűnik, a többi megmarad', async () => {
    setFridge([food(1, 'Tej', 1), food(2, 'Sajt', 2)])
    const [cheese, milk] = await call(service.getNotifications())

    await call(service.deleteNotification(milk.id))

    expect(await call(service.getNotifications())).toEqual([cheese])
  })

  it('#11: az elvetett értesítés nem jön létre újra, amíg a tétel lejáróban van (akkor sem, ha közben lejár)', async () => {
    setFridge([food(1, 'Tej', 1)])
    const [milk] = await call(service.getNotifications())

    await call(service.deleteNotification(milk.id))
    expect(await call(service.getNotifications())).toEqual([])

    vi.setSystemTime(new Date(2026, 11, 5, 12)) // a tej azóta lejárt
    expect(await call(service.getNotifications())).toEqual([])
  })

  it('az elvetett értesítés már nem olvasható és nem vethető el újra (404)', async () => {
    setFridge([food(1, 'Tej', 1)])
    const [milk] = await call(service.getNotifications())
    await call(service.deleteNotification(milk.id))

    const notFound = { code: 'not_found', status: 404, message: 'A keresett értesítés nem található.' }
    await expect(call(service.markAsRead(milk.id))).rejects.toMatchObject(notFound)
    await expect(call(service.deleteNotification(milk.id))).rejects.toMatchObject(notFound)
  })

  it('a törölt hűtőtétel értesítése megmarad, élelmiszer nélkül, a létrehozáskori szöveggel', async () => {
    setFridge([food(1, 'Tej', 1)])
    await call(service.getNotifications())

    setFridge([])
    vi.setSystemTime(new Date(2026, 11, 3, 12)) // másnap: a tárolt szöveg nem frissül, mert nincs tétel
    expect(await call(service.getNotifications())).toEqual([
      expect.objectContaining({ foodItemId: null, foodItemName: null, message: 'A(z) Tej 1 nap múlva lejár.' }),
    ])
  })

  it('nem létező értesítésnél 404, más felhasználóénál 403', async () => {
    const otherUser = await call(
      mockAuthService.register({ userName: 'ertesitett', email: 'ertesitett@pelda.hu', password: 'Jelszo123' }),
    )
    setFridge([{ ...food(1, 'Tej', 1), userId: otherUser.id }], otherUser.id)
    loginAs(otherUser.id)
    const [other] = await call(service.getNotifications())
    loginAs(1)

    const notFound = { code: 'not_found', status: 404, message: 'A keresett értesítés nem található.' }
    await expect(call(service.markAsRead(999))).rejects.toMatchObject(notFound)
    await expect(call(service.deleteNotification(999))).rejects.toMatchObject(notFound)

    const forbidden = { code: 'forbidden', status: 403, message: 'Nincs jogosultságod ehhez az értesítéshez.' }
    await expect(call(service.markAsRead(other.id))).rejects.toMatchObject(forbidden)
    await expect(call(service.deleteNotification(other.id))).rejects.toMatchObject(forbidden)
  })
})
