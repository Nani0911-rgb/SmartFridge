/**
 * Avatar a felhasználónév kezdőbetűivel; a háttérszín a névből determinisztikusan jön
 * (ugyanaz a név mindig ugyanazt a pasztellszínt kapja).
 */

/** A paletta: csak a dizájnrendszer pasztell tokenjei, mindegyik jól olvasható szöveggel. */
export const AVATAR_COLORS = [
  'bg-sage-soft text-primary',
  'bg-peach-soft text-ink',
  'bg-sage/50 text-ink',
  'bg-peach/50 text-ink',
] as const

export type AvatarColor = (typeof AVATAR_COLORS)[number]

/**
 * Legfeljebb két kezdőbetű, nagybetűvel: a név szavaiból (szóköz, pont, kötőjel, aláhúzás
 * mentén), pl. „kiss.anna” → „KA”, „Ádám” → „Á”. Üres névnél „?”.
 */
export function getInitials(userName: string): string {
  const words = userName.trim().split(/[\s._-]+/).filter(Boolean)
  const initials = words
    .slice(0, 2)
    .map((word) => Array.from(word)[0])
    .join('')
  return initials ? initials.toLocaleUpperCase('hu') : '?'
}

/** A név egyszerű hasítása (stabil, böngészőfüggetlen). */
function hashName(name: string): number {
  let hash = 0
  for (const char of name.trim().toLocaleLowerCase('hu')) {
    hash = (hash * 31 + char.codePointAt(0)!) >>> 0
  }
  return hash
}

/** A név avatarszíne (kis- és nagybetűtől független). */
export function getAvatarColor(userName: string): AvatarColor {
  return AVATAR_COLORS[hashName(userName) % AVATAR_COLORS.length]
}
