import { describe, it, expect } from 'vitest'
import {
  supprimerAccents,
  normaliser,
  formatTaille,
  initiales,
  formatDate,
  segmentsSurlignes,
} from './formats'

describe('supprimerAccents', () => {
  it('retire les accents diacritiques', () => {
    expect(supprimerAccents('Théorie des graphes équivalents')).toBe('Theorie des graphes equivalents')
  })
  it('gère les valeurs vides et non-chaînes', () => {
    expect(supprimerAccents('')).toBe('')
    expect(supprimerAccents(null)).toBe('')
    expect(supprimerAccents(42)).toBe('42')
  })
})

describe('normaliser', () => {
  it('est insensible à la casse, aux accents et aux espaces multiples', () => {
    expect(normaliser('  ALGOrithmique   Avancée ')).toBe('algorithmique avancee')
  })
})

describe('formatTaille', () => {
  it('formate les octets, Ko et Mo', () => {
    expect(formatTaille(500)).toBe('500 o')
    expect(formatTaille(2048)).toBe('2 Ko')
    expect(formatTaille(1_500_000)).toBe('1,4 Mo')
  })
  it('gère les valeurs invalides', () => {
    expect(formatTaille(null)).toBe('—')
    expect(formatTaille('abc')).toBe('—')
  })
})

describe('initiales', () => {
  it('prend la première lettre du prénom et du nom', () => {
    expect(initiales('Nadège', 'Tchoumi')).toBe('NT')
  })
  it('retourne ? sans données', () => {
    expect(initiales('', '')).toBe('?')
  })
})

describe('formatDate', () => {
  it('formate une date ISO en français', () => {
    const d = formatDate(new Date('2026-11-12T10:00:00').toISOString())
    expect(d).toContain('nov')
    expect(d).toContain('2026')
  })
})

describe('segmentsSurlignes', () => {
  it('surligne le terme indépendamment des accents et de la casse', () => {
    const segments = segmentsSurlignes('Théorie des Graphes', 'graphes')
    expect(segments.length).toBe(2)
    const surligne = segments.filter((s) => s.surligne).map((s) => s.texte).join('')
    expect(surligne).toBe('Graphes')
  })
  it('retourne un segment unique sans terme', () => {
    const segments = segmentsSurlignes('Document complet', '')
    expect(segments).toHaveLength(1)
    expect(segments[0].surligne).toBe(false)
  })
})
