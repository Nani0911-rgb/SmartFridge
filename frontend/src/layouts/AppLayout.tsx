import { useCallback, useRef, useState } from 'react'
import { Outlet } from 'react-router'
import { Header } from '@/components/layout/Header'
import { MobileNav } from '@/components/layout/MobileNav'
import { Sidebar } from '@/components/layout/Sidebar'
import { SkipLink } from '@/components/layout/SkipLink'
import { NotificationsProvider } from '@/features/notifications/NotificationsProvider'
import { MAIN_CONTENT_ID, useFocusMainOnNavigate } from '@/hooks/useFocusMainOnNavigate'
import { usePageTitle } from '@/hooks/usePageTitle'

/**
 * Bejelentkezett felhasználó elrendezése: oldalsáv + fejléc + tartalom.
 * Az értesítések közös állapota (menüjelző, Értesítések oldal) is itt él, így csak bejelentkezve kérdez le.
 */
export function AppLayout() {
  const title = usePageTitle()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const closeMenu = useCallback(() => setIsMenuOpen(false), [])
  const mainRef = useRef<HTMLElement>(null)
  useFocusMainOnNavigate(mainRef)

  return (
    <NotificationsProvider>
      <SkipLink />
      <div className="flex min-h-svh">
        <Sidebar />
        <MobileNav open={isMenuOpen} onClose={closeMenu} />

        <div className="flex min-w-0 flex-1 flex-col">
          <Header title={title} isMenuOpen={isMenuOpen} onMenuClick={() => setIsMenuOpen(true)} />
          <main
            ref={mainRef}
            id={MAIN_CONTENT_ID}
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-[max(2rem,env(safe-area-inset-bottom))] focus:outline-none sm:px-6 lg:px-10 lg:pt-10 lg:pb-10"
          >
            <Outlet />
          </main>
        </div>
      </div>
    </NotificationsProvider>
  )
}
