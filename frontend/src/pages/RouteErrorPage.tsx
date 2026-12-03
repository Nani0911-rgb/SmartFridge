import { useEffect } from 'react'
import { Link, useRouteError } from 'react-router'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { buttonStyles } from '@/components/ui/buttonStyles'
import { EmptyState } from '@/components/ui/EmptyState'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'

interface RouteErrorPageProps {
  /**
   * Teljes oldalas változat: ha már az elrendezés sem jeleníthető meg (gyökérszintű hiba).
   * Alapesetben az elrendezésen belül jelenik meg, így a navigáció használható marad.
   */
  fullPage?: boolean
}

/**
 * Barátságos hibaoldal a router hibahatárához (`errorElement`): ha egy oldal megjelenítése
 * közben váratlan hiba történik, ez látszik a fehér képernyő helyett.
 */
export function RouteErrorPage({ fullPage = false }: RouteErrorPageProps) {
  const error = useRouteError()

  useEffect(() => {
    // A fejlesztőnek a konzolban megmarad a részlet; a felhasználó csak a barátságos szöveget látja.
    console.error('Váratlan hiba az oldal megjelenítésekor:', error)
  }, [error])

  return (
    <div className={cn(fullPage && 'mx-auto flex min-h-svh max-w-xl items-center px-4 py-10')}>
      <EmptyState
        icon={TriangleAlert}
        headingLevel="h1"
        title="Valami hiba történt"
        description="Az oldalt nem sikerült megjeleníteni. Próbáld újratölteni; ha a hiba megmarad, térj vissza a kezdőlapra."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button icon={RotateCw} onClick={() => window.location.reload()}>
              Újratöltés
            </Button>
            {/* Teljes oldalas hibánál a router sem biztos, hogy működik: sima link teljes újratöltéssel. */}
            {fullPage ? (
              <a href={ROUTES.home} className={buttonStyles({ variant: 'secondary' })}>
                Vissza a kezdőlapra
              </a>
            ) : (
              <Link to={ROUTES.home} className={buttonStyles({ variant: 'secondary' })}>
                Vissza a kezdőlapra
              </Link>
            )}
          </div>
        }
      />
    </div>
  )
}
