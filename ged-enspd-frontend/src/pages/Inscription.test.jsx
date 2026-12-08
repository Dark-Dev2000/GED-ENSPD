/** Tests de la page d'inscription : régression du bug « champs non enregistrés ».
 *
 * Historique : Entree/Liste (composants fonction sans forwardRef) perdaient la
 * ref de react-hook-form `register()` — les champs n'étaient jamais enregistrés,
 * la promotion restait désactivée et la soumission échouait avec « Required »
 * malgré un formulaire rempli. Ces tests verrouillent le comportement corrigé.
 */

import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { FournisseurToast } from '../context/ToastContext'
import { FournisseurLangue } from '../context/LangueContext'
import { reinitialiserDb } from '../api/mock/db'
import { effacerAuth } from '../api/authStorage'
import Inscription from '../pages/public/Inscription'

function rendreInscription() {
  return render(
    <FournisseurLangue>
      <FournisseurToast>
        <MemoryRouter initialEntries={['/inscription']}>
          <Inscription />
        </MemoryRouter>
      </FournisseurToast>
    </FournisseurLangue>
  )
}

const remplirFormulaire = async (donnees = {}) => {
  const valeurs = {
    prenom: 'Aïcha',
    nom: 'Kamga',
    matricule: 'ENSPD-2026-0455',
    email: 'a.kamga@enspd.cm',
    motDePasse: 'ged-demo-2026',
    ...donnees,
  }
  await userEvent.type(screen.getByLabelText(/^Prénom/), valeurs.prenom)
  await userEvent.type(screen.getByLabelText(/^Nom/), valeurs.nom)
  await userEvent.type(screen.getByLabelText(/^Matricule/), valeurs.matricule)
  await userEvent.type(screen.getByLabelText(/e-mail/i), valeurs.email)
  await userEvent.type(screen.getByLabelText(/^Mot de passe/), valeurs.motDePasse)
  await userEvent.type(screen.getByLabelText(/^Confirmation/), valeurs.confirmation ?? valeurs.motDePasse)
  return valeurs
}

beforeEach(() => {
  reinitialiserDb()
  effacerAuth()
})

/** Choisit la filière 1 puis attend le chargement des promotions (asynchrone). */
const choisirFiliereEtPromotion = async () => {
  // Les filières chargent de façon asynchrone : attendre l'option attendue.
  await waitFor(
    () => expect(screen.getByRole('option', { name: 'Génie Logiciel' })).toBeInTheDocument(),
    { timeout: 5000 }
  )
  await userEvent.selectOptions(screen.getByRole('combobox', { name: /Filière/ }), '1')
  await waitFor(
    () => expect(screen.getByRole('option', { name: 'GL-ING3-2026' })).toBeInTheDocument(),
    { timeout: 5000 }
  )
  await userEvent.selectOptions(screen.getByRole('combobox', { name: /Promotion/ }), screen.getByRole('option', { name: 'GL-ING3-2026' }).value)
}

describe('page Inscription', () => {
  it('active et charge les promotions après le choix de la filière', async () => {
    rendreInscription()
    // Les référentiels arrivent de façon asynchrone : la filière « Génie Logiciel »
    // doit finir par apparaître dans la liste déroulante.
    await waitFor(
      () => expect(screen.getByRole('option', { name: 'Génie Logiciel' })).toBeInTheDocument(),
      { timeout: 5000 }
    )
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Filière/ }), '1')

    const promotion = screen.getByRole('combobox', { name: /Promotion/ })
    await waitFor(() => expect(promotion).not.toBeDisabled())
    // Les promotions de la filière 1 sont chargées (y compris le cycle master)
    await waitFor(
      () => {
        expect(screen.getByRole('option', { name: 'GL-ING3-2026' })).toBeInTheDocument()
        expect(screen.getByRole('option', { name: 'GL-M2-2026' })).toBeInTheDocument()
      },
      { timeout: 5000 }
    )
  })

  it('crée un compte étudiant avec des champs remplis et confirme le succès', async () => {
    rendreInscription()
    await remplirFormulaire()
    await choisirFiliereEtPromotion()

    // Avant la correction, la validation zod voyait des valeurs `undefined`
    // et affichait « Required » sous des champs pourtant remplis.
    await userEvent.click(screen.getByRole('button', { name: /Créer mon compte/ }))

    await waitFor(
      () => {
        expect(screen.getByText('Compte créé avec succès')).toBeInTheDocument()
      },
      { timeout: 5000 }
    )
    expect(screen.queryByText(/Required/)).not.toBeInTheDocument()
  })

  it('affiche les messages de validation en français sur un formulaire vide', async () => {
    rendreInscription()
    await userEvent.click(screen.getByRole('button', { name: /Créer mon compte/ }))
    expect(screen.getByText('Prénom requis.')).toBeInTheDocument()
    expect(screen.getByText('Nom requis.')).toBeInTheDocument()
    expect(screen.getByText(/Matricule requis/)).toBeInTheDocument()
    expect(screen.getByText('Adresse e-mail invalide.')).toBeInTheDocument()
    expect(screen.getByText('Sélectionnez votre filière.')).toBeInTheDocument()
    expect(screen.getByText('Sélectionnez votre promotion.')).toBeInTheDocument()
    expect(screen.getByText('Au moins 8 caractères.')).toBeInTheDocument()
    expect(screen.getByText('Confirmez le mot de passe.')).toBeInTheDocument()
    // Aucun message zod par défaut ne doit fuiter à l'écran
    expect(screen.queryByText(/^Required$/)).not.toBeInTheDocument()
  })

  it('signale en ligne un matricule déjà utilisé', async () => {
    rendreInscription()
    // Matricule existant dans les données de démonstration (Nadège Tchoumi)
    await remplirFormulaire({ matricule: 'ENSPD-2023-0154', email: 'autre.inconnu@enspd.cm' })
    await choisirFiliereEtPromotion()

    await userEvent.click(screen.getByRole('button', { name: /Créer mon compte/ }))
    await waitFor(
      () => {
        expect(screen.getByText('Ce matricule est déjà utilisé.')).toBeInTheDocument()
      },
      { timeout: 5000 }
    )
    // L'erreur métier est rendue comme alerte du champ Matricule, en ligne.
    expect(screen.getAllByRole('alert').some((a) => a.textContent.includes('Ce matricule'))).toBe(true)
  })
})
