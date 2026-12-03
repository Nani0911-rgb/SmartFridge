import { MAIN_CONTENT_ID } from '@/hooks/useFocusMainOnNavigate'

/**
 * „Ugrás a tartalomra”: az oldal első fókuszálható eleme. Alapból rejtett, Tabbal előjön,
 * és a navigációt átugorva a fő tartalomra visz.
 */
export function SkipLink() {
  return (
    <a
      href={`#${MAIN_CONTENT_ID}`}
      className="sr-only rounded-xl bg-primary px-4 py-3 font-semibold text-white shadow-raised focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60]"
    >
      Ugrás a tartalomra
    </a>
  )
}
