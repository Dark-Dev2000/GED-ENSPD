/** Tests de l'aperçu avant dépôt : détection du type de fichier et rendu
 * (iframe PDF, image, texte brut, repli pour les formats non prévisualisables). */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ApercuFichier, typeApercu } from './ApercuFichier'

// jsdom n'implémente pas URL.createObjectURL : bouchon minimal pour les tests
beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:apercu-test')
  URL.revokeObjectURL = vi.fn()
})

describe('typeApercu', () => {
  it('reconnaît un PDF par son type MIME ou son extension', () => {
    expect(typeApercu(new File(['%PDF'], 'cours.pdf', { type: 'application/pdf' }))).toBe('pdf')
    expect(typeApercu(new File(['%PDF'], 'cours.pdf', { type: '' }))).toBe('pdf')
  })

  it('reconnaît les images courantes', () => {
    expect(typeApercu(new File(['x'], 'scan.png', { type: 'image/png' }))).toBe('image')
    expect(typeApercu(new File(['x'], 'scan.jpg', { type: '' }))).toBe('image')
    expect(typeApercu(new File(['x'], 'photo.webp', { type: '' }))).toBe('image')
  })

  it('reconnaît le texte brut (.txt, .md, .csv)', () => {
    expect(typeApercu(new File(['x'], 'notes.txt', { type: 'text/plain' }))).toBe('texte')
    expect(typeApercu(new File(['x'], 'liste.csv', { type: '' }))).toBe('texte')
  })

  it('classe les formats non prévisualisables et l absence de fichier', () => {
    expect(typeApercu(new File(['x'], 'rendu.docx'))).toBe('autre')
    expect(typeApercu(new File(['x'], 'archive.zip'))).toBe('autre')
    expect(typeApercu(null)).toBe('aucun')
  })
})

describe('<ApercuFichier>', () => {
  it('rend une iframe pour un PDF, avec une URL objet locale', () => {
    const fichier = new File(['%PDF-1.4'], 'cours.pdf', { type: 'application/pdf' })
    render(<ApercuFichier fichier={fichier} />)
    const cadre = screen.getByTitle('Aperçu du document avant dépôt')
    expect(cadre.tagName).toBe('IFRAME')
    expect(cadre.getAttribute('src')).toBe('blob:apercu-test')
    expect(URL.createObjectURL).toHaveBeenCalledWith(fichier)
  })

  it('rend une image avec son alternative de lecture', () => {
    const fichier = new File(['x'], 'scan-capture.jpg', { type: 'image/jpeg' })
    render(<ApercuFichier fichier={fichier} />)
    const image = screen.getByAltText('Aperçu du document avant dépôt')
    expect(image.tagName).toBe('IMG')
    expect(image.getAttribute('src')).toBe('blob:apercu-test')
  })

  it('affiche le repli explicite pour un format non prévisualisable', () => {
    render(<ApercuFichier fichier={new File(['x'], 'rendu.docx')} />)
    expect(screen.getByText(/Aperçu non disponible pour ce format \(\.DOCX\)/)).toBeInTheDocument()
  })

  it('affiche le contenu d un fichier texte brut', async () => {
    render(<ApercuFichier fichier={new File(['Note de cours : SQL avancé.'], 'notes.txt', { type: 'text/plain' })} />)
    // La lecture FileReader est asynchrone : le contenu apparaît après le chargement
    await vi.waitFor(() => expect(screen.getByText(/Note de cours : SQL avancé\./)).toBeInTheDocument())
  })

  it('ne rend rien sans fichier', () => {
    const { container } = render(<ApercuFichier fichier={null} />)
    expect(container).toBeEmptyDOMElement()
  })
})
