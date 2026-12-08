/** Gestion des utilisateurs du périmètre du modérateur : liste, historique
 * d’avertissements, avertir, suspendre (à partir de 2 avertissements) et
 * suggérer la suppression d’un compte à l’administration. */

import { useState, Fragment } from 'react'
import { AlertTriangle, ShieldOff, ShieldCheck, Flag, Ban, ChevronDown } from 'lucide-react'
import { apiModeration } from '../../api/moderation'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Badge, EtatVide, Chargement, EtatErreur, Avatar, Tableau, Champ, ZoneTexte,
} from '../../components/common/ui'
import { Modale } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { dateRelative, nomComplet } from '../../utils/formats'
import { LIBELLES_STATUT_COMPTE, LIBELLES_ROLES, SEUIL_AVERTISSEMENTS_SUSPENSION } from '../../utils/roles'

const BADGE_STATUT = {
  ACTIF: { variante: 'succes' },
  SUSPENDU: { variante: 'danger' },
  EN_ATTENTE_VALIDATION: { variante: 'attention' },
  SUPPRIME: { variante: 'neutre' },
}

function ModaleUtilisateur({ ouvert, surFermer, titre, libelleBouton, varianteBouton, aide, executer, obligatoire = true }) {
  const [motif, setMotif] = useState('')
  const [chargement, setChargement] = useState(false)

  const confirmer = async () => {
    if (obligatoire && motif.trim().length < 3) return
    setChargement(true)
    try {
      await executer(motif.trim())
      setMotif('')
      surFermer()
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre={titre} taille="sm">
      <Champ label="Motif" obligatoire={obligatoire} aide={aide}>
        <ZoneTexte value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Expliquez le motif avec précision…" />
      </Champ>
      <div className="mt-4 flex justify-end gap-2">
        <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
        <Bouton variante={varianteBouton} onClick={confirmer} chargement={chargement} disabled={obligatoire && motif.trim().length < 3}>
          {libelleBouton}
        </Bouton>
      </div>
    </Modale>
  )
}

export default function ModerationUtilisateurs() {
  const toast = useToast()
  const { data, chargement, erreur, recharger } = useApi(() => apiModeration.utilisateurs(), [])
  const [action, setAction] = useState(null) // { type, utilisateur }
  const [ligneOuverte, setLigneOuverte] = useState(null)

  const utilisateurs = data?.results || []

  const executerAction = async (motif) => {
    try {
      if (action.type === 'AVERTIR') {
        await apiModeration.avertir(action.utilisateur.id, motif)
        toast.succes(`Avertissement enregistré pour ${nomComplet(action.utilisateur)}.`)
      } else if (action.type === 'SUSPENDRE') {
        await apiModeration.suspendre(action.utilisateur.id, motif)
        toast.succes(`Compte de ${nomComplet(action.utilisateur)} suspendu.`)
      } else if (action.type === 'REACTIVER') {
        await apiModeration.reactiver(action.utilisateur.id)
        toast.succes(`Compte de ${nomComplet(action.utilisateur)} réactivé.`)
      } else if (action.type === 'SUGGERER_SUPPRESSION') {
        await apiModeration.creerRequete({ type: 'SUPPRESSION_COMPTE', cibleId: action.utilisateur.id, motif })
        toast.info('Suggestion de suppression envoyée à l’administration.')
      }
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).motif || extraireErreur(e).detail || extraireErreur(e).general)
    }
  }

  return (
    <div>
      <EnTetePage
        titre="Utilisateurs du périmètre"
        description={`Étudiants de votre périmètre de modération. La suspension est possible à partir de ${SEUIL_AVERTISSEMENTS_SUSPENSION} avertissements.`}
      />

      {chargement ? (
        <Chargement texte="Chargement des utilisateurs…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : utilisateurs.length === 0 ? (
        <EtatVide icone={AlertTriangle} titre="Aucun utilisateur dans votre périmètre" description="Vérifiez votre périmètre auprès de l’administration." />
      ) : (
        <Tableau entetes={['Utilisateur', 'Matricule', 'Filière', 'Statut', 'Avertissements', 'Actions']}>
          {utilisateurs.map((u) => {
            const badge = BADGE_STATUT[u.statutCompte] || BADGE_STATUT.neutre
            const actif = u.statutCompte === 'ACTIF'
            return (
              <Fragment key={u.id}>
                <tr className="align-middle transition-colors hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar initiales={(u.nomComplet || '?').split(' ').map((m) => m.charAt(0)).join('').slice(0, 2).toUpperCase()} className="h-8 w-8" />
                      <div className="leading-tight">
                        <p className="font-medium text-slate-800">{u.nomComplet}</p>
                        <p className="text-xs text-slate-400">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td data-label="Matricule" className="px-4 py-3 font-mono text-[13px] text-slate-600">{u.matricule}</td>
                  <td data-label="Filière" className="px-4 py-3 text-[13px] text-slate-600">{u.filiere?.code || 'TC'}</td>
                  <td data-label="Statut" className="px-4 py-3">
                    <Badge variante={badge.variante}>{LIBELLES_STATUT_COMPTE[u.statutCompte]}</Badge>
                  </td>
                  <td data-label="Avertissements" className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setLigneOuverte(ligneOuverte === u.id ? null : u.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] transition-colors hover:bg-slate-100"
                      title="Voir l’historique des avertissements"
                    >
                      <span className={`font-semibold ${u.nbAvertissements >= SEUIL_AVERTISSEMENTS_SUSPENSION ? 'text-red-700' : 'text-slate-700'}`}>
                        {u.nbAvertissements}
                      </span>
                      <ChevronDown className={`h-3.5 w-3.5 text-slate-400 transition-transform ${ligneOuverte === u.id ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </button>
                  </td>
                  <td data-label="Actions" className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <Bouton variante="secondaire" taille="sm" onClick={() => setAction({ type: 'AVERTIR', utilisateur: u })}>
                        Avertir
                      </Bouton>
                      {u.statutCompte === 'SUSPENDU' ? (
                        <Bouton taille="sm" onClick={() => setAction({ type: 'REACTIVER', utilisateur: u, sansMotif: true })}>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Réactiver
                        </Bouton>
                      ) : (
                        <Bouton variante="secondaire" taille="sm" onClick={() => setAction({ type: 'SUSPENDRE', utilisateur: u })} disabled={u.nbAvertissements < SEUIL_AVERTISSEMENTS_SUSPENSION}>
                          <ShieldOff className="h-3.5 w-3.5" />
                          Suspendre
                        </Bouton>
                      )}
                      <Bouton variante="dangerFantome" taille="sm" onClick={() => setAction({ type: 'SUGGERER_SUPPRESSION', utilisateur: u })}>
                        <Flag className="h-3.5 w-3.5" />
                      </Bouton>
                    </div>
                  </td>
                </tr>
                {ligneOuverte === u.id && (
                  <tr>
                    <td colSpan={6} className="bg-slate-50 px-4 py-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Historique des avertissements</p>
                      {u.avertissements?.length ? (
                        <ul className="space-y-1.5">
                          {u.avertissements.map((a) => (
                            <li key={a.id} className="flex items-start gap-2 text-[13px] text-slate-600">
                              <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                              <span>
                                {a.motif} <span className="text-slate-400">— {dateRelative(a.date)}</span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-[13px] text-slate-500">Aucun avertissement enregistré.</p>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </Tableau>
      )}

      <ModaleUtilisateur
        ouvert={Boolean(action && action.type === 'AVERTIR')}
        surFermer={() => setAction(null)}
        titre={`Avertir ${action ? nomComplet(action.utilisateur) : ''}`}
        libelleBouton="Enregistrer l’avertissement"
        varianteBouton="primaire"
        aide="L’utilisateur est notifié du motif ; l’administration en garde la trace."
        executer={executerAction}
      />
      <ModaleUtilisateur
        ouvert={Boolean(action && action.type === 'SUSPENDRE')}
        surFermer={() => setAction(null)}
        titre={`Suspendre le compte de ${action ? nomComplet(action.utilisateur) : ''}`}
        libelleBouton="Suspendre le compte"
        varianteBouton="danger"
        aide={`Le compte devient inutilisable immédiatement. La suspension exige ${SEUIL_AVERTISSEMENTS_SUSPENSION} avertissements.`}
        executer={executerAction}
      />
      <ModaleUtilisateur
        ouvert={Boolean(action && action.type === 'SUGGERER_SUPPRESSION')}
        surFermer={() => setAction(null)}
        titre={`Suggérer la suppression du compte de ${action ? nomComplet(action.utilisateur) : ''}`}
        libelleBouton="Envoyer la suggestion"
        varianteBouton="primaire"
        aide="La requête est examinée par l’administration, qui décide seul de la suppression."
        executer={executerAction}
      />

      {/* Réactivation : confirmation simple, sans motif obligatoire */}
      <Modale
        ouvert={Boolean(action && action.type === 'REACTIVER')}
        surFermer={() => setAction(null)}
        titre={`Réactiver le compte de ${action ? nomComplet(action.utilisateur) : ''}`}
        taille="sm"
      >
        <p className="text-sm text-slate-600">L’utilisateur retrouvera immédiatement l’accès à la plateforme.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={() => setAction(null)}>Annuler</Bouton>
          <Bouton onClick={() => executerAction('Réactivation par le modérateur')}>Réactiver</Bouton>
        </div>
      </Modale>
    </div>
  )
}
