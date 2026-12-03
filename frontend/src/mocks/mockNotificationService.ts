/**
 * Az értesítések adatkezelése – MOCK, CSAK FEJLESZTÉSHEZ.
 *
 * A backend `NotificationsController` viselkedését követi:
 * - minden végponthoz bejelentkezés kell (401);
 * - lekérdezés (`ExpirationNotificationService`, #45): előbb létrehozza az értesítést minden 3 napon
 *   belül lejáró vagy már lejárt hűtőtételhez, amelynek az aktuális lejárati dátumára még nincs
 *   értesítés (az elvetett is számít; a „ma” a backendben UTC szerinti dátum). Ha a tétel lejárati
 *   dátumát módosították, az új dátumra új értesítés jön, a régi elavul;
 * - a lista az el nem vetett és aktuális értesítéseket adja (a tétel lejárati dátuma azonos az
 *   értesítésével, vagy a tétel már nem létezik), legújabb elöl (azonos időpontnál a nagyobb azonosító elöl);
 * - a szöveg a válasz előállításakor számolódik a tétel aktuális lejárati dátumából és a mai napból;
 *   törölt tételnél a létrehozáskori szöveg marad;
 * - törlés (DELETE): nem törli, hanem elvetettnek (`isDismissed`) és olvasottnak jelöli, így az rejtve
 *   marad, és ugyanarra a tételre és dátumra nem jön létre újra (#11);
 * - olvasottnak jelölés, törlés: nem létező vagy már elvetett értesítésnél 404, más felhasználóénál 403;
 * - a törölt hűtőtétel értesítése megmarad, de `foodItemId` és `foodItemName` nélkül
 *   (az adatbázisban `ON DELETE SET NULL`).
 * A hűtő tartalmát a `getMockFoodItems`-szel olvassa, ahogy a backend is az adatbázisból.
 *
 * Tárolás (localStorage, a `smartfridge:` előtagot a storage modul teszi hozzá):
 * - `smartfridge:notifications:<userId>` – a felhasználó értesítései
 * - `smartfridge:notifications:nextId` – a következő azonosító (az adatbázis automatikus id-ját utánozza)
 */
import { ApiError } from '@/api/errors'
import { readJson, removeKey, writeJson } from '@/services/storage'
import type { IsoDateString, IsoDateTimeString } from '@/types/common'
import type { FoodItem } from '@/types/food'
import type { AppNotification, NotificationService } from '@/types/notification'
import { getMockSessionUserId } from './mockAuthService'
import { getMockFoodItems } from './mockFoodService'

const NETWORK_DELAY_MS = 300
/** Ennyi napon belül lejáró tételhez készül értesítés (a backendben `today.AddDays(3)`). */
const WARNING_DAYS = 3
const DAY_MS = 24 * 60 * 60 * 1000

/** Egy tárolt értesítés (a backend `Notification` entitása). */
interface StoredNotification {
  id: number
  userId: number
  foodItemId: number
  /**
   * A lejárati dátum, amelyre szól (#45). A korábban tárolt (mező nélküli) értesítéseknél – mint a
   * backend migrációja – a tétel jelenlegi dátumát kapja, törölt tételnél null.
   */
  expirationDate?: IsoDateString | null
  /** A létrehozáskori szöveg; csak törölt tételnél jelenik meg. */
  message: string
  isRead: boolean
  /** Elvetett (#11): nem jelenik meg, és ugyanarra a tételre és dátumra nem jön létre újra. */
  isDismissed?: boolean
  createdAt: IsoDateTimeString
}

const KEY_PREFIX = 'notifications:'
const ITEMS_KEY = (userId: number) => `${KEY_PREFIX}${userId}`
const NEXT_ID_KEY = `${KEY_PREFIX}nextId`
/** A teljes localStorage-kulcs mintája (a storage modul előtagjával). */
const FULL_ITEMS_KEY_PATTERN = /^smartfridge:notifications:(\d+)$/

const delay = (ms = NETWORK_DELAY_MS) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function requireUserId(): number {
  const userId = getMockSessionUserId()
  if (userId === null) {
    throw new ApiError('Bejelentkezés szükséges.', 'unauthorized', 401)
  }
  return userId
}

function nextNotificationId(): number {
  const id = readJson<number>(NEXT_ID_KEY, 1)
  writeJson(NEXT_ID_KEY, id + 1)
  return id
}

function loadNotifications(userId: number): StoredNotification[] {
  return readJson<StoredNotification[]>(ITEMS_KEY(userId), [])
}

/**
 * A felhasználó értesítéseinek törlése (a demóadatok visszaállításához); a következő
 * lekérdezés a hűtő alapján újra létrehozza őket.
 */
export function resetMockNotifications(userId: number): void {
  removeKey(ITEMS_KEY(userId))
}

function saveNotifications(userId: number, notifications: StoredNotification[]): void {
  if (!writeJson(ITEMS_KEY(userId), notifications)) {
    throw new ApiError('Nem sikerült menteni a változásokat.', 'storage_error')
  }
}

/** A backend „mai napja”: `DateOnly.FromDateTime(DateTime.UtcNow)`. */
const todayUtc = (): IsoDateString => new Date().toISOString().slice(0, 10)

/** Két `ÉÉÉÉ-HH-NN` dátum különbsége napokban (`DayNumber` kivonás). */
const daysBetween = (from: IsoDateString, to: IsoDateString) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)

/** A backend üzenetei (`ExpirationNotificationService.BuildMessage`), a mai naphoz viszonyítva. */
function buildMessage(item: FoodItem, today: IsoDateString): string {
  const daysLeft = daysBetween(today, item.expirationDate)
  if (daysLeft < 0) return `A(z) ${item.name} lejárt!`
  if (daysLeft === 0) return `A(z) ${item.name} ma lejár!`
  return `A(z) ${item.name} ${daysLeft} nap múlva lejár.`
}

/** Egy tétel–dátum pár kulcsa (a backendben egy tételre és dátumra legfeljebb egy értesítés). */
const notificationKey = (foodItemId: number, expirationDate: IsoDateString | null | undefined) =>
  `${foodItemId}|${expirationDate ?? ''}`

const findFoodItem = (notification: StoredNotification, foodItems: FoodItem[]) =>
  foodItems.find((item) => item.id === notification.foodItemId)

/**
 * A korábban tárolt, `expirationDate` nélküli értesítések kiegészítése a tétel jelenlegi dátumával
 * (törölt tételnél null) – mint a backend `NotificationFreshness` migrációja.
 */
function withExpirationDates(notifications: StoredNotification[], foodItems: FoodItem[]) {
  let changed = false
  const migrated = notifications.map((notification) => {
    if (notification.expirationDate !== undefined) return notification
    changed = true
    return { ...notification, expirationDate: findFoodItem(notification, foodItems)?.expirationDate ?? null }
  })
  return { migrated, changed }
}

/**
 * Értesítés létrehozása minden 3 napon belül lejáró vagy lejárt tételhez, amelynek az aktuális
 * lejárati dátumára még nincs. Az elvetett értesítés is „van”, így az sem jön létre újra.
 */
function createMissingNotifications(userId: number, foodItems: FoodItem[]): void {
  const today = todayUtc()
  const { migrated: notifications, changed } = withExpirationDates(loadNotifications(userId), foodItems)
  const existing = new Set(notifications.map((n) => notificationKey(n.foodItemId, n.expirationDate)))

  const created: StoredNotification[] = []
  for (const item of foodItems) {
    const daysLeft = daysBetween(today, item.expirationDate)
    if (daysLeft > WARNING_DAYS || existing.has(notificationKey(item.id, item.expirationDate))) continue
    created.push({
      id: nextNotificationId(),
      userId,
      foodItemId: item.id,
      expirationDate: item.expirationDate,
      message: buildMessage(item, today),
      isRead: false,
      createdAt: new Date().toISOString(),
    })
  }

  if (changed || created.length > 0) saveNotifications(userId, [...notifications, ...created])
}

/** Aktuális-e: a tétel lejárati dátuma azonos az értesítésével, vagy a tétel már nem létezik. */
function isCurrent(notification: StoredNotification, foodItems: FoodItem[]): boolean {
  const foodItem = findFoodItem(notification, foodItems)
  return !foodItem || foodItem.expirationDate === notification.expirationDate
}

/**
 * A válasz alakja (`NotificationResponseDto`): a hűtőtétel aktuális nevével, és a tétel aktuális
 * dátumából számolt szöveggel, ha még létezik; különben a tárolt szöveggel.
 */
function toResponse(notification: StoredNotification, foodItems: FoodItem[]): AppNotification {
  const foodItem = findFoodItem(notification, foodItems)
  return {
    id: notification.id,
    foodItemId: foodItem?.id ?? null,
    foodItemName: foodItem?.name ?? null,
    expirationDate: notification.expirationDate ?? null,
    message: foodItem ? buildMessage(foodItem, todayUtc()) : notification.message,
    isRead: notification.isRead,
    createdAt: notification.createdAt,
  }
}

/** Az értesítés tulajdonosa, bármelyik felhasználónál keresve; null, ha nem létezik vagy elvetett. */
function findNotificationOwner(id: number): number | null {
  for (let index = 0; index < localStorage.length; index++) {
    const match = FULL_ITEMS_KEY_PATTERN.exec(localStorage.key(index) ?? '')
    if (!match) continue
    const userId = Number(match[1])
    if (loadNotifications(userId).some((notification) => notification.id === id && !notification.isDismissed)) {
      return userId
    }
  }
  return null
}

/** A saját értesítés indexe; nem létezőnél és elvetettnél 404, más felhasználóénál 403. */
function findOwnNotification(userId: number, id: number) {
  const owner = findNotificationOwner(id)
  if (owner === null) {
    throw new ApiError('A keresett értesítés nem található.', 'not_found', 404)
  }
  if (owner !== userId) {
    throw new ApiError('Nincs jogosultságod ehhez az értesítéshez.', 'forbidden', 403)
  }
  const notifications = loadNotifications(userId)
  return { notifications, index: notifications.findIndex((notification) => notification.id === id) }
}

export const mockNotificationService: NotificationService = {
  async getNotifications() {
    await delay()
    const userId = requireUserId()
    const foodItems = getMockFoodItems(userId)
    createMissingNotifications(userId, foodItems)

    return loadNotifications(userId)
      .filter((notification) => !notification.isDismissed && isCurrent(notification, foodItems))
      .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
      .map((notification) => toResponse(notification, foodItems))
  },

  async markAsRead(id: number) {
    await delay()
    const userId = requireUserId()
    const { notifications, index } = findOwnNotification(userId, id)
    const updated = { ...notifications[index], isRead: true }
    saveNotifications(userId, notifications.with(index, updated))
    return toResponse(updated, getMockFoodItems(userId))
  },

  async deleteNotification(id: number) {
    await delay()
    const userId = requireUserId()
    const { notifications, index } = findOwnNotification(userId, id)
    // A backend sem törli: elvetettnek és olvasottnak jelöli (a sor megmarad, így nem jön létre újra).
    saveNotifications(userId, notifications.with(index, { ...notifications[index], isRead: true, isDismissed: true }))
  },
}
