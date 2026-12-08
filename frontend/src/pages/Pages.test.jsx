/** Tests de composants : page de connexion et explorateur avec le serveur simulé. */

import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { FournisseurAuth } from '../context/AuthContext'
import { FournisseurToast } from '../context/ToastContext'
import { FournisseurTheme } from '../context/ThemeContext'
import { FournisseurLangue } from '../context/LangueContext'
import { reinitialiserDb } from '../api/mock/db'
import { connexionDemo } from '../test/helpers'
import { effacerAuth as deconnecter } from '../api/authStorage'
import Connexion from '../pages/public/Connexion'
import Explorateur from '../pages/etudiant/Explorateur'
import Parametres from '../pages/etudiant/Parametres'

function rendre(element, initialEntry = '/') {
  return render(
    <FournisseurAuth>
      <FournisseurToast>
        <MemoryRouter initialEntries={[initialEntry]}>{element}</MemoryRouter>
      </FournisseurToast>
    </FournisseurAuth>
  )
}

beforeEach(() => {
  reinitialiserDb()
  deconnecter()
})

describe('page Connexion', () => {
  it('affiche les comptes de démonstration et le basculement de visibilité', async () => {
    rendre(<Connexion />)
    expect(screen.getByText(/Comptes de démonstration/)).toBeInTheDocument()
    const champMdp = screen.getByLabelText(/^Mot de passe/)
    expect(champMdp).toHaveAttribute('type', 'password')
    const bascule = screen.getByRole('button', { name: /Afficher le mot de passe/ })
    await userEvent.click(bascule)
    expect(champMdp).toHaveAttribute('type', 'text')
  })

  it('connecte un compte de démonstration en un clic puis soumet', async () => {
    rendre(<Connexion />)
    await userEvent.click(screen.getByRole('button', { name: /ENSPD-2023-0154/ }))
    expect(screen.getByLabelText(/Matricule ou e-mail/)).toHaveValue('ENSPD-2023-0154')
    await userEvent.click(screen.getByRole('button', { name: /Se connecter/ }))
    await waitFor(
      () => {
        // après connexion, un toast de bienvenue s’affiche
        expect(screen.getByText(/Bienvenue/)).toBeInTheDocument()
      },
      { timeout: 5000 }
    )
  })

  it('affiche une erreur claire pour un mot de passe incorrect', async () => {
    rendre(<Connexion />)
    await userEvent.type(screen.getByLabelText(/Matricule ou e-mail/), 'ENSPD-2023-0154')
    await userEvent.type(screen.getByLabelText(/Mot de passe/), 'fauxmotdepasse')
    await userEvent.click(screen.getByRole('button', { name: /Se connecter/ }))
    await waitFor(
      () => {
        expect(screen.getByText(/Identifiant ou mot de passe incorrect/)).toBeInTheDocument()
      },
      { timeout: 5000 }
    )
  })
})

describe('page Explorateur', () => {
  it('affiche les départements avec compteurs pour un étudiant connecté', async () => {
    await connexionDemo('ENSPD-2023-0154')
    rendre(<Explorateur />, '/explorateur')
    await waitFor(
      () => {
        expect(screen.getByText('GIT')).toBeInTheDocument()
        expect(screen.getByText(/Génie Informatique et Télécommunications/)).toBeInTheDocument()
      },
      { timeout: 5000 }
    )
    expect(screen.getByText('Documents')).toBeInTheDocument()
  })

  it('propose les filtres rapides par type de document', async () => {
    await connexionDemo('ENSPD-2023-0154')
    rendre(<Explorateur />, '/explorateur')
    await waitFor(
      () => {
        expect(screen.getByText('Cours (polycopié)')).toBeInTheDocument()
        expect(screen.getByText('Annales et corrigés')).toBeInTheDocument()
      },
      { timeout: 5000 }
    )
  })
})

describe('page Paramètres', () => {
  let langueInitiale
  let themeInitial

  beforeEach(() => {
    langueInitiale = localStorage.getItem('ged_langue')
    themeInitial = localStorage.getItem('ged_theme')
    localStorage.removeItem('ged_langue')
    localStorage.removeItem('ged_theme')
  })

  afterEach(() => {
    if (langueInitiale == null) localStorage.removeItem('ged_langue')
    else localStorage.setItem('ged_langue', langueInitiale)
    if (themeInitial == null) localStorage.removeItem('ged_theme')
    else localStorage.setItem('ged_theme', themeInitial)
    document.documentElement.classList.remove('dark')
  })

  it('applique réellement le thème sombre puis revient au thème clair', async () => {
    await connexionDemo('ENSPD-2023-0154')
    rendre(
      <FournisseurTheme>
        <FournisseurLangue>
          <Parametres />
        </FournisseurLangue>
      </FournisseurTheme>
    )
    expect(screen.getByText('Apparence')).toBeInTheDocument()
    expect(screen.getByText('Langue')).toBeInTheDocument()
    // le choix « Sombre » pose la classe dark sur <html>
    await userEvent.click(screen.getByRole('radio', { name: /Sombre/ }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('ged_theme')).toBe('sombre')
    // retour au thème clair
    await userEvent.click(screen.getByRole('radio', { name: /Clair/ }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('bascule la langue de l\u2019interface vers l\u2019anglais', async () => {
    await connexionDemo('ENSPD-2023-0154')
    rendre(
      <FournisseurTheme>
        <FournisseurLangue>
          <Parametres />
        </FournisseurLangue>
      </FournisseurTheme>
    )
    await userEvent.click(screen.getByRole('radio', { name: /English/ }))
    expect(await screen.findByText('Appearance')).toBeInTheDocument()
    expect(localStorage.getItem('ged_langue')).toBe('en')
    expect(document.documentElement.lang).toBe('en')
  })
})
