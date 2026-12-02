const numberFormatter = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 })

/** Szám magyar formátumban: tizedesvessző, ezres tagolás (pl. „1,5”, „12 500”). */
export function formatNumber(value: number): string {
  return numberFormatter.format(value)
}

/**
 * Felhasználó által beírt szám értelmezése; tizedesvesszőt és -pontot is elfogad
 * („1,5”, „1.5”, „0,25”), az ezres tagoló szóközöket figyelmen kívül hagyja („1 000”).
 * @returns a szám, vagy `null`, ha a szöveg nem szám
 */
export function parseDecimal(value: string): number | null {
  // A \s a nem törhető (ezres tagoló) szóközöket is lefedi.
  const normalized = value.replace(/\s/g, '').replace(',', '.')
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(normalized)) return null
  return Number(normalized)
}

/** Szám szerkeszthető szövegként, tizedesvesszővel és tagolás nélkül (pl. 1.5 → „1,5”). */
export function toDecimalInput(value: number): string {
  return String(value).replace('.', ',')
}
