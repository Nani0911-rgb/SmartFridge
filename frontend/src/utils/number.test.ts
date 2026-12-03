import { describe, expect, it } from 'vitest'
import { formatNumber, parseDecimal, toDecimalInput } from './number'

describe('parseDecimal', () => {
  it.each([
    ['1,5', 1.5],
    ['1.5', 1.5],
    ['0,25', 0.25],
    [',5', 0.5],
    ['2', 2],
    ['  3 ', 3],
    ['1 000', 1000],
    ['1 000,5', 1000.5],
    ['-2', -2],
    ['0', 0],
  ])('„%s” → %d', (input, expected) => {
    expect(parseDecimal(input)).toBe(expected)
  })

  it.each(['', 'abc', '1,5,5', '1.5.5', '1e3', '--1', '2 kg'])('„%s” → null', (input) => {
    expect(parseDecimal(input)).toBeNull()
  })
})

describe('formatNumber és toDecimalInput', () => {
  it('magyar formátum', () => {
    expect(formatNumber(1.5)).toBe('1,5')
    expect(formatNumber(1 / 3)).toBe('0,33')
  })

  it('szerkeszthető szöveg tizedesvesszővel', () => {
    expect(toDecimalInput(1.5)).toBe('1,5')
    expect(toDecimalInput(250)).toBe('250')
  })
})
