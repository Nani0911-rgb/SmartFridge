import { useRef } from 'react'
import { Outlet } from 'react-router'
import { Logo } from '@/components/layout/Logo'
import { SkipLink } from '@/components/layout/SkipLink'
import { Card } from '@/components/ui/Card'
import { MAIN_CONTENT_ID, useFocusMainOnNavigate } from '@/hooks/useFocusMainOnNavigate'
import { usePageTitle } from '@/hooks/usePageTitle'

/** Bejelentkezés és regisztráció elrendezése, oldalsó navigáció nélkül. */
export function AuthLayout() {
  usePageTitle()
  const mainRef = useRef<HTMLElement>(null)
  useFocusMainOnNavigate(mainRef)

  return (
    <div className="flex min-h-svh flex-col items-center justify-center px-4 py-10">
      <SkipLink />
      <div className="mb-8">
        <Logo />
      </div>
      <main ref={mainRef} id={MAIN_CONTENT_ID} tabIndex={-1} className="w-full max-w-md focus:outline-none">
        <Card padding="lg">
          <Outlet />
        </Card>
      </main>
      <p className="mt-8 text-center text-sm text-ink-muted">
        Okos hűtő – kevesebb pazarlás, több főzés.
      </p>
    </div>
  )
}
