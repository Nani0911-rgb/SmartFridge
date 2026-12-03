import { Link, useLocation } from 'react-router'
import { Alert } from '@/components/ui/Alert'
import { ROUTES } from '@/constants/routes'
import { LoginForm } from '@/features/auth/components/LoginForm'
import { isSessionExpiredRedirect } from '@/features/auth/redirect'

export function LoginPage() {
  const location = useLocation()

  return (
    <>
      <h1 className="text-2xl font-extrabold tracking-tight">Bejelentkezés</h1>
      <p className="mt-2 mb-6 text-sm text-ink-muted">Jó újra látni! Lépj be a fiókodba.</p>

      {isSessionExpiredRedirect(location.state) && (
        <Alert variant="info" className="mb-5">
          A munkameneted lejárt, jelentkezz be újra.
        </Alert>
      )}

      <LoginForm />

      <p className="mt-6 text-center text-sm text-ink-muted">
        Még nincs fiókod?{' '}
        <Link to={ROUTES.register} className="font-semibold text-primary hover:underline">
          Regisztrálj
        </Link>
      </p>
    </>
  )
}
