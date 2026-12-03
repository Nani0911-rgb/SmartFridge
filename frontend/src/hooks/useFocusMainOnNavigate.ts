import { useEffect, useRef, type RefObject } from 'react'
import { useLocation } from 'react-router'

/** A fő tartalom (`<main>`) azonosítója: ide visz az „Ugrás a tartalomra” link. */
export const MAIN_CONTENT_ID = 'fo-tartalom'

/**
 * Oldalváltáskor (új útvonal) a fókusz a fő tartalomra kerül, így billentyűzettel és
 * képernyőolvasóval nem a menü elején folytatódik a bejárás. Az első megjelenéskor és ha csak
 * a query paraméterek változnak (pl. szűrés), nem mozdítja a fókuszt.
 */
export function useFocusMainOnNavigate(mainRef: RefObject<HTMLElement | null>): void {
  const { pathname } = useLocation()
  const previousPathname = useRef(pathname)

  useEffect(() => {
    if (previousPathname.current === pathname) return
    previousPathname.current = pathname
    mainRef.current?.focus()
  }, [pathname, mainRef])
}
