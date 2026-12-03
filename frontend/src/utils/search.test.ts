import { describe, expect, it } from 'vitest'
import { matchesSearch, normalizeSearchText } from './search'

describe('normalizeSearchText', () => {
  it('kis- és nagybetűt, ékezetet és szélső szóközt figyelmen kívül hagy', () => {
    expect(normalizeSearchText('  Tojás ')).toBe('tojas')
    expect(normalizeSearchText('ŐSZIBARACK')).toBe('oszibarack')
    expect(normalizeSearchText('Pörkölt')).toBe('porkolt')
    expect(normalizeSearchText('Űrtartalom')).toBe('urtartalom')
  })
})

describe('matchesSearch', () => {
  it.each([
    ['Paprikás csirke', 'paprikas', true],
    ['Paprikás csirke', 'CSIRKE', true],
    ['Rakott krumpli', 'akott kr', true],
    ['Túrós csusza', 'turo', true],
    ['Bármi', '', true],
    ['Bármi', '   ', true],
    ['Palacsinta', 'rantotta', false],
  ])('„%s” ~ „%s”: %s', (text, query, expected) => {
    expect(matchesSearch(text, query)).toBe(expected)
  })
})
