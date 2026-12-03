import { RotateCw } from 'lucide-react'
import { Alert } from './Alert'
import { Button } from './Button'

interface LoadErrorProps {
  /** Mi nem töltődött be, pl. „Nem sikerült betölteni a recepteket”. */
  title: string
  /** A hiba magyar üzenete (`getErrorMessage`). */
  message: string
  onRetry: () => void
  /** Újrapróbálás közben a gomb tiltva, pörgő ikonnal. */
  isRetrying?: boolean
  className?: string
}

/**
 * Egységes betöltési hiba: cím, üzenet és „Újrapróbálás” gomb. Minden adatbetöltésnél ezt
 * használd (teljes oldal, blokk vagy kártya), hogy a hibák mindenhol ugyanúgy nézzenek ki.
 */
export function LoadError({ title, message, onRetry, isRetrying = false, className }: LoadErrorProps) {
  return (
    <Alert variant="error" title={title} className={className}>
      <p>{message}</p>
      <Button variant="secondary" size="sm" icon={RotateCw} onClick={onRetry} isLoading={isRetrying} className="mt-3">
        Újrapróbálás
      </Button>
    </Alert>
  )
}
