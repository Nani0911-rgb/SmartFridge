import { useState, type FormEvent } from 'react'
import { CalendarCheck, Refrigerator } from 'lucide-react'
import { getErrorMessage } from '@/api/errors'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { getDaysUntilExpiration } from '@/features/fridge/expiration'
import { formatQuantity, normalizeUnit } from '@/features/fridge/units'
import type { ShoppingListItem } from '@/types/shopping'
import { cn } from '@/utils/cn'
import { suggestExpirationDate } from '../expirationSuggestion'
import { moveToFridge, type MoveToFridgeResult } from '../moveToFridge'

interface Row {
  item: ShoppingListItem
  selected: boolean
  expirationDate: string
  /** Validációs hiba (pl. hiányzó dátum). */
  fieldError?: string
  /** Az előző próbálkozás hibája ennél a tételnél. */
  resultError?: string
  /** A hűtőbe került, de a listáról nem sikerült törölni: újra nem szabad áthelyezni. */
  isAlreadyInFridge?: boolean
}

interface MoveToFridgeDialogProps {
  /** A kipipált tételek (megnyitáskor). */
  items: ShoppingListItem[]
  onClose: () => void
  /** Minden futás után hívódik az eredménnyel (a lista frissítéséhez). */
  onMoved: (results: MoveToFridgeResult[]) => void
  /** Ha minden kijelölt tétel átkerült (a párbeszédablakot ilyenkor be kell zárni). */
  onCompleted: () => void
}

const dateInputId = (itemId: number) => `move-to-fridge-${itemId}-date`

const isPastDate = (date: string) => date !== '' && getDaysUntilExpiration(date) < 0

/**
 * Megvásárolt termékek áthelyezése a hűtőbe: tételenként kijelölés és lejárati dátum (javaslattal).
 * Mentés közben folyamatjelzést mutat, és nem zárható be. Részleges sikernél nyitva marad:
 * a sikeresek eltűnnek, a hibások mellett látszik a hiba, és újra lehet próbálni.
 */
export function MoveToFridgeDialog({ items, onClose, onMoved, onCompleted }: MoveToFridgeDialogProps) {
  const [rows, setRows] = useState<Row[]>(() =>
    items.map((item) => ({ item, selected: true, expirationDate: suggestExpirationDate(item.ingredientName) })),
  )
  const [commonDate, setCommonDate] = useState('')
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [partialSummary, setPartialSummary] = useState<string | null>(null)

  const isSaving = progress !== null
  const selectedRows = rows.filter((row) => row.selected)

  const updateRow = (itemId: number, changes: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.item.id === itemId ? { ...row, ...changes } : row)))

  const applyCommonDate = () =>
    setRows((current) =>
      current.map((row) => (row.selected ? { ...row, expirationDate: commonDate, fieldError: undefined } : row)),
    )

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSaving || selectedRows.length === 0) return

    const missingDate = selectedRows.filter((row) => row.expirationDate === '')
    if (missingDate.length > 0) {
      setRows((current) =>
        current.map((row) =>
          row.selected && row.expirationDate === '' ? { ...row, fieldError: 'Add meg a lejárati dátumot.' } : row,
        ),
      )
      document.getElementById(dateInputId(missingDate[0].item.id))?.focus()
      return
    }

    setError(null)
    setPartialSummary(null)
    setProgress({ done: 0, total: selectedRows.length })
    let results: MoveToFridgeResult[]
    try {
      results = await moveToFridge(
        selectedRows.map((row) => ({ item: row.item, expirationDate: row.expirationDate })),
        { onProgress: (done, total) => setProgress({ done, total }) },
      )
    } catch (caught) {
      // Az alapanyagok betöltése nem sikerült: semmi sem változott.
      setError(getErrorMessage(caught))
      setProgress(null)
      return
    }
    setProgress(null)
    onMoved(results)

    const movedCount = results.filter((result) => result.status === 'moved').length
    if (movedCount === results.length) {
      onCompleted()
      return
    }

    // Részleges siker: a sikeresek eltűnnek, a többinél megjelenik a hiba.
    const resultById = new Map(results.map((result) => [result.item.id, result]))
    setRows((current) =>
      current
        .filter((row) => resultById.get(row.item.id)?.status !== 'moved')
        .map((row) => {
          const result = resultById.get(row.item.id)
          if (!result) return row
          if (result.status === 'left-on-list') {
            return { ...row, selected: false, isAlreadyInFridge: true, resultError: result.error }
          }
          return { ...row, resultError: result.status === 'failed' ? result.error : undefined }
        }),
    )
    const failedCount = results.length - movedCount
    setPartialSummary(
      `${movedCount} termék a hűtőbe került, ${failedCount} tételnél hiba történt. A hibásak alább láthatók – javítás után újrapróbálhatod.`,
    )
  }

  return (
    <Modal open title="Áthelyezés a hűtőbe" onClose={onClose} dismissible={!isSaving}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {error && <Alert variant="error">{error}</Alert>}
        {partialSummary && <Alert variant="error">{partialSummary}</Alert>}
        <p className="text-sm text-ink-muted">
          Válaszd ki, mi kerüljön a hűtőbe, és ellenőrizd a lejárati dátumokat (a javaslat csak kiindulópont).
        </p>

        <ul className="flex flex-col gap-2">
          {rows.map((row) => {
            const { item } = row
            const checkboxId = `move-to-fridge-${item.id}`
            return (
              <li
                key={item.id}
                className={cn(
                  'flex flex-col gap-2 rounded-xl border border-line/70 p-3 sm:flex-row sm:items-start sm:justify-between',
                  (row.resultError || row.fieldError) && 'border-danger/40',
                  !row.selected && 'bg-canvas',
                )}
              >
                <label htmlFor={checkboxId} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    id={checkboxId}
                    type="checkbox"
                    checked={row.selected}
                    disabled={isSaving || row.isAlreadyInFridge}
                    onChange={(event) => updateRow(item.id, { selected: event.target.checked, fieldError: undefined })}
                    className="size-5 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed"
                  />
                  <span className="min-w-0">
                    <span className="block font-semibold wrap-break-word">{item.ingredientName}</span>
                    <span className="block text-sm text-ink-muted">
                      {formatQuantity(item.quantity, normalizeUnit(item.unit) ?? 'g')}
                    </span>
                    {row.resultError && (
                      <span className="mt-1 block text-sm text-danger">
                        {row.isAlreadyInFridge
                          ? `A hűtőbe került, de a bevásárlólistáról nem sikerült törölni: ${row.resultError}`
                          : row.resultError}
                      </span>
                    )}
                  </span>
                </label>

                {row.selected && (
                  <Input
                    id={dateInputId(item.id)}
                    label={`${item.ingredientName} lejárati dátuma`}
                    hideLabel
                    type="date"
                    value={row.expirationDate}
                    onChange={(event) =>
                      updateRow(item.id, { expirationDate: event.target.value, fieldError: undefined })
                    }
                    error={row.fieldError}
                    hint={isPastDate(row.expirationDate) ? 'Már elmúlt: lejártként kerül a hűtőbe.' : undefined}
                    disabled={isSaving}
                    className="sm:w-44"
                  />
                )}
              </li>
            )
          })}
        </ul>

        {selectedRows.length > 1 && (
          <div className="flex items-end gap-2 rounded-xl bg-canvas p-3">
            <Input
              label="Mindegyiknek ugyanaz a dátum"
              type="date"
              value={commonDate}
              onChange={(event) => setCommonDate(event.target.value)}
              disabled={isSaving}
              className="flex-1"
            />
            <Button
              variant="secondary"
              icon={CalendarCheck}
              onClick={applyCommonDate}
              disabled={isSaving || commonDate === ''}
            >
              Beállítás
            </Button>
          </div>
        )}

        {progress && (
          <p role="status" className="text-sm font-semibold text-primary">
            {progress.done}/{progress.total} áthelyezve
          </p>
        )}

        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          {selectedRows.length === 0 && (
            <p className="text-sm text-ink-muted sm:mr-auto">Jelölj ki legalább egy terméket.</p>
          )}
          <Button variant="ghost" onClick={onClose} disabled={isSaving}>
            {partialSummary ? 'Bezárás' : 'Mégse'}
          </Button>
          <Button type="submit" icon={Refrigerator} isLoading={isSaving} disabled={selectedRows.length === 0}>
            {progress
              ? `${progress.done}/${progress.total} áthelyezve`
              : partialSummary
                ? `Újrapróbálás (${selectedRows.length})`
                : `Áthelyezés (${selectedRows.length})`}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
