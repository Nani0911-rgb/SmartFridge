/**
 * Az értesítések adattípusa (`backend/DTOs/NotificationDtos.cs`, camelCase JSON).
 * Az `AppNotification` név azért kell, mert a böngészőben már létezik beépített `Notification` típus.
 */
import type { IsoDateString, IsoDateTimeString } from './common'

/** Lejárati értesítés (`NotificationResponseDto`). */
export interface AppNotification {
  id: number
  /** A kapcsolódó hűtőtétel; null, ha a tételt azóta törölték. */
  foodItemId: number | null
  /** A kapcsolódó hűtőtétel neve; null, ha a tételt azóta törölték. */
  foodItemName: string | null
  /** A lejárati dátum, amelyre az értesítés szól (#45); null a migráció előtti, törölt tételű értesítésnél. */
  expirationDate: IsoDateString | null
  /**
   * A backend által összeállított magyar üzenet, pl. „A(z) Tej 2 nap múlva lejár.” – a tétel aktuális
   * lejárati dátumából és a mai napból számolva; törölt tételnél a létrehozáskori szöveg (#45).
   */
  message: string
  isRead: boolean
  createdAt: IsoDateTimeString
}

/** Az értesítések adatelérése (`NotificationsController`). */
export interface NotificationService {
  /**
   * Az értesítések, legújabb elöl (GET /api/notifications). A backend a lekérdezéskor hozza létre
   * az értesítést minden 3 napon belül lejáró vagy lejárt hűtőtételhez, amelyhez még nincs.
   */
  getNotifications(): Promise<AppNotification[]>
  /** Olvasottnak jelölés (PATCH /api/notifications/{id}/read). */
  markAsRead(id: number): Promise<AppNotification>
  /** Elvetés (DELETE /api/notifications/{id}). */
  deleteNotification(id: number): Promise<void>
}
