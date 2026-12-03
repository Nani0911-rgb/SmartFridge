import { mockNotificationService } from '@/mocks/mockNotificationService'
import type { NotificationService } from '@/types/notification'
import { USE_MOCK } from './config'
import { withSessionExpiry } from './sessionExpiry'
import { httpNotificationService } from './httpNotificationService'

/**
 * Az értesítések adatelérése.
 * `VITE_USE_MOCK=true` esetén a fejlesztői mock, egyébként a valódi backend.
 * A komponensek mindig ezt importálják, sosem közvetlenül a mockot vagy a http változatot.
 */
export const notificationService: NotificationService = withSessionExpiry(USE_MOCK ? mockNotificationService : httpNotificationService)
