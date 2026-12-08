/** Journal d’activités : traçabilité des dépôts, validations, suppressions,
 * connexions et autres actions — filtres par utilisateur, action et période. */

import { useState } from 'react'
import { ScrollText } from 'lucide-react'
import { apiAdmin } from '../../api/admin'
import { useApi } from '../../hooks/useApi'
import {
  Bouton, EnTetePage, Tableau, Badge, EtatVide, Chargement, EtatErreur, Entree, Liste,
} from '../../components/common/ui'
import { extraireErreur } from '../../api/client'
import { formatDateHeure } from '../../utils/formats'
import { LIBELLES_ROLES } from '../../utils/roles'

const LIBELLES_ACTIONS = {
  CONNEXION: 'Connexion',
  DEPOT_DOCUMENT: 'Dépôt',
  NOUVELLE_VERSION: 'Nouvelle version',
  MODIFICATION_METADONNEES: 'Modification de métadonnées',
  VALIDATION: 'Validation',
  REJET: 'Rejet',
  TELECHARGEMENT: 'Téléchargement',
  RESTAURATION_VERSION: 'Restauration de version',
  ARCHIVAGE: 'Archivage',
  DESARCHIVAGE: 'Désarchivage',
  SUPPRESSION_DOCUMENT: 'Suppression de document',
  RESTAURATION_DOCUMENT: 'Restauration de document',
  ANNONCE: 'Annonce',
  SUPPRESSION_ANNONCE: 'Suppression d\u2019annonce',
  AVERTISSEMENT: 'Avertissement',
  SUSPENSION: 'Suspension',
  REACTIVATION: 'Réactivation',
  SUPPRESSION_COMPTE: 'Suppression de compte',
  CREATION_COMPTE: 'Création de compte',
  MODIFICATION_ROLE: 'Changement de rôle',
  VALIDATION_ENSEIGNANT: 'Validation enseignant',
  DESIGNATION_MODERATEUR: 'Désignation modérateur',
  REVOCATION_MODERATEUR: 'Révocation modérateur',
  REQUETE_EMISE: 'Requête émise',
  REQUETE_TRAITEE: 'Requête traitée',
  COMMENTAIRE: 'Commentaire',
  SIGNALEMENT: 'Signalement',
  SIGNALEMENT_TRAITE: 'Signalement traité',
  MASQUAGE_COMMENTAIRE: 'Masquage de commentaire',
  DEMASQUAGE_COMMENTAIRE: 'Démasquage de commentaire',
  SUPPRESSION_COMMENTAIRE: 'Suppression de commentaire',
  CHANGEMENT_MOT_DE_PASSE: 'Changement de mot de passe',
  MODIFICATION_STRUCTURE: 'Modification de la structure',
}

export default function JournalActivites() {
  const [utilisateur, setUtilisateur] = useState('')
  const [action, setAction] = useState('')
  const [debut, setDebut] = useState('')
  const [fin, setFin] = useState('')

  const { data, chargement, erreur, recharger } = useApi(
    () =>
      apiAdmin.journal({
        utilisateur: utilisateur || undefined,
        action: action || undefined,
        debut: debut || undefined,
        fin: fin || undefined,
        pageSize: 50,
      }),
    [utilisateur, action, debut, fin]
  )

  const { data: comptes } = useApi(() => apiAdmin.comptes({ pageSize: 50 }), [])
  const entrees = data?.results || []
  const actions = data?.actions || Object.keys(LIBELLES_ACTIONS)

  const reinitialiser = () => {
    setUtilisateur('')
    setAction('')
    setDebut('')
    setFin('')
  }

  return (
    <div>
      <EnTetePage
        titre="Journal d’activités"
        description="Traçabilité complète : dépôts, validations, suppressions, connexions et actions d’administration."
        actions={
          <Bouton variante="secondaire" onClick={reinitialiser}>Réinitialiser les filtres</Bouton>
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Liste value={utilisateur} onChange={(e) => setUtilisateur(e.target.value)} aria-label="Filtre par utilisateur">
          <option value="">Tous les utilisateurs</option>
          {(comptes?.results || []).map((c) => (
            <option key={c.id} value={c.id}>{c.nomComplet} ({c.matricule})</option>
          ))}
          <option value="">Système / anonyme</option>
        </Liste>
        <Liste value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filtre par action">
          <option value="">Toutes les actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{LIBELLES_ACTIONS[a] || a}</option>
          ))}
        </Liste>
        <Entree type="date" value={debut} onChange={(e) => setDebut(e.target.value)} aria-label="Date de début" />
        <Entree type="date" value={fin} onChange={(e) => setFin(e.target.value)} aria-label="Date de fin" />
      </div>

      {chargement ? (
        <Chargement texte="Chargement du journal…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : entrees.length === 0 ? (
        <EtatVide icone={ScrollText} titre="Aucune entrée" description="Aucune activité ne correspond à ces filtres." />
      ) : (
        <Tableau entetes={['Date', 'Utilisateur', 'Action', 'Cible', 'Détails']}>
          {entrees.map((e) => (
            <tr key={e.id} className="hover:bg-slate-50">
              <td data-label="Date" className="whitespace-nowrap px-4 py-3 text-[13px] text-slate-500">{formatDateHeure(e.date)}</td>
              <td data-label="Utilisateur" className="px-4 py-3 text-[13px]">
                {e.utilisateur ? (
                  <span>
                    <span className="font-medium text-slate-800">{e.utilisateur.nomComplet}</span>
                    <span className="block text-xs text-slate-400">{LIBELLES_ROLES[e.utilisateur.role]}</span>
                  </span>
                ) : (
                  <span className="text-slate-400">Système</span>
                )}
              </td>
              <td data-label="Action" className="px-4 py-3">
                <Badge variante="neutre">{LIBELLES_ACTIONS[e.action] || e.action}</Badge>
              </td>
              <td data-label="Cible" className="px-4 py-3 text-[13px] text-slate-600">
                {e.cibleType ? `${e.cibleType}${e.cibleId ? ` n° ${e.cibleId}` : ''}` : '—'}
              </td>
              <td data-label="Détails" className="max-w-sm px-4 py-3 text-[13px] leading-relaxed text-slate-600">{e.details}</td>
            </tr>
          ))}
        </Tableau>
      )}
    </div>
  )
}
