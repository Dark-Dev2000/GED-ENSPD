/** Tests des utilitaires OCR (nettoyage, résumé, seuil d'exploitabilité). */
import { describe, expect, it } from 'vitest'
import { nettoyerTexteOcr, resumeTexteOcr, estTexteUtilisable, decrireVolumeTexte } from './ocr'

describe('nettoyerTexteOcr', () => {
  it('supprime les retours chariot Windows et les espaces traînants', () => {
    expect(nettoyerTexteOcr('Ligne un \r\nLigne deux  \r')).toBe('Ligne un\nLigne deux')
  })

  it('compresse les lignes vides multiples en un seul séparateur', () => {
    expect(nettoyerTexteOcr('A\n\n\n\n\nB')).toBe('A\n\nB')
  })

  it('réduit les espaces multiples au sein d une ligne (bruit OCR classique)', () => {
    expect(nettoyerTexteOcr('Chapitre    I    :   Introduction')).toBe('Chapitre I : Introduction')
  })

  it('gère les espaces insécables et les entrées nulles', () => {
    expect(nettoyerTexteOcr('mot1\u00a0mot2')).toBe('mot1 mot2')
    expect(nettoyerTexteOcr(null)).toBe('')
    expect(nettoyerTexteOcr('')).toBe('')
  })
})

describe('resumeTexteOcr', () => {
  it('renvoie le texte inchangé quand il tient dans la limite', () => {
    const t = 'Un court résumé de cours.'
    expect(resumeTexteOcr(t, 1000)).toBe(t)
  })

  it('coupe au dernier mot et ajoute une ellipse sans dépasser la limite utile', () => {
    const t = Array.from({ length: 200 }, (_, i) => `mot${i}`).join(' ')
    const r = resumeTexteOcr(t, 1000)
    expect(r.endsWith('…')).toBe(true)
    expect(r.length).toBeLessThanOrEqual(1003)
    expect(r.startsWith('mot0')).toBe(true)
    expect(r.endsWith(' …')).toBe(true) // espace unique avant l ellipse
    expect(r.endsWith('  …')).toBe(false) // jamais deux espaces
  })

  it('nettoie au passage (lignes vides, espaces)', () => {
    expect(resumeTexteOcr('  A\n\n\n\n\n\n  B  ', 1000)).toBe('A\n\nB')
  })
})

describe('estTexteUtilisable', () => {
  it('refuse le bruit (photo vide ou illisible)', () => {
    expect(estTexteUtilisable('')).toBe(false)
    expect(estTexteUtilisable('a b')).toBe(false)
    expect(estTexteUtilisable('., ;: «»')).toBe(false)
  })

  it('accepte un texte réel dès le seuil', () => {
    expect(estTexteUtilisable('Polycopié Algorithmique')).toBe(true)
    expect(estTexteUtilisable('12 caractères', 20)).toBe(false)
  })
})

describe('decrireVolumeTexte', () => {
  it('compte mots et caractères significatifs', () => {
    expect(decrireVolumeTexte('deux mots ici')).toBe('3 mots · 11 caractères')
    expect(decrireVolumeTexte('un mot')).toBe('2 mots · 5 caractères')
  })
})
