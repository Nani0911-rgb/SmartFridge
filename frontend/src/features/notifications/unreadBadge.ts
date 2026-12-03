/** A jelzőn megjelenő szám: 9 felett „9+”. */
export const formatUnreadCount = (count: number): string => (count > 9 ? '9+' : String(count))

/** A jelző akadálymentes felirata, pl. „3 olvasatlan értesítés”. */
export const getUnreadLabel = (count: number): string => `${count} olvasatlan értesítés`
