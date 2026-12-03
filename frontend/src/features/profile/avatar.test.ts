import { describe, expect, it } from 'vitest'
import { AVATAR_COLORS, getAvatarColor, getInitials } from './avatar'

describe('getInitials', () => {
  it.each([
    ['demo', 'D'],
    ['Kiss Anna', 'KA'],
    ['kiss.anna', 'KA'],
    ['nagy_bela-jr', 'NB'],
    ['ádám éva', 'ÁÉ'],
    ['  szabó   péter  pál ', 'SP'],
    ['', '?'],
    ['   ', '?'],
  ])('%j → %s', (name, expected) => {
    expect(getInitials(name)).toBe(expected)
  })
})

describe('getAvatarColor', () => {
  it('ugyanarra a névre mindig ugyanazt a színt adja (kis- és nagybetűtől függetlenül)', () => {
    expect(getAvatarColor('demo')).toBe(getAvatarColor('demo'))
    expect(getAvatarColor('Demo')).toBe(getAvatarColor('demo'))
  })

  it('a palettából választ, és különböző nevekhez több színt is használ', () => {
    const names = ['demo', 'anna', 'bela', 'csilla', 'dani', 'eszter', 'feri', 'gabi', 'hanna', 'ivan']
    const colors = new Set(names.map(getAvatarColor))
    for (const color of colors) expect(AVATAR_COLORS).toContain(color)
    expect(colors.size).toBeGreaterThan(1)
  })
})
