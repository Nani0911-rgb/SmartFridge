/**
 * Az értesítések adattípusa (`backend/DTOs/NotificationDtos.cs`, camelCase JSON).
 * Az `AppNotification` név azért kell, mert a böngészőben már létezik beépített `Notification` típus.
 */
import type { IsoDateTimeString } from './common'

/** Lejárati értesítés (`NotificationResponseDto`). */
export interface AppNotification {
  id: number
  /** A kapcsolódó hűtőtétel; null, ha a tételt azóta törölték. */
  foodItemId: number | null
  /** A kapcsolódó hűtőtétel neve; null, ha a tételt azóta törölték. */
  foodItemName: string | null
  /** A backend által összeállított magyar üzenet, pl. „A(z) Tej 2 nap múlva lejár.” */
  message: string
  isRead: boolean
  createdAt: IsoDateTimeString
}
