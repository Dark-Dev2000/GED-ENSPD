/** Gestion des commentaires : consultation, masquage/démasquage, suppression
 * et traitement des signalements (commentaires et documents). */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageSquare, EyeOff, Eye, Trash2, Flag, Check } from 'lucide-react'
import { apiAdmin } from '../../api/admin'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Onglets, Badge, EtatVide, Chargement, EtatErreur, Tableau,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { dateRelative } from '../../utils/formats'

const BADGE_MODERATION = {
  VALIDE: { variante: 'succes', libelle: 'Visible' },
  REJETE: { variante: 'danger', libelle: 'Masqué' },
}

export default function GestionCommentaires() {
  const toast = useToast()
  const [onglet, setOnglet] = useState('tous')
  const [suppression, setSuppression] = useState(null)

  const { data, chargement, erreur, recharger } = useApi(
    () => apiAdmin.commentaires({ statut: onglet === 'tous' ? undefined : onglet, pageSize: 50 }),
    [onglet]
  )
  const { data: signalements, recharger: rechargerSignalements } = useApi(() => apiAdmin.signalements({ statut: 'EN_ATTENTE', pageSize: 20 }), [])

  const agir = async (action, id, message) => {
    try {
      if (action === 'masquer') await apiAdmin.masquerCommentaire(id)
      else if (action === 'demasquer') await apiAdmin.demasquerCommentaire(id)
      else if (action === 'supprimer') await apiAdmin.supprimerCommentaire(id)
      toast.succes(message)
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  const traiterSignalement = async (signalement, action) => {
    try {
      await apiAdmin.traiterSignalement(signalement.id, { action })
      toast.succes(action === 'MASQUER_COMMENTAIRE' ? 'Commentaire masqué et signalement traité.' : 'Signalement classé sans suite.')
      rechargerSignalements()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  const commentaires = data?.results || []
  const listeSignalements = signalements?.results || []

  return (
    <div>
      <EnTetePage
        titre="Commentaires et signalements"
        description="Modération des commentaires : masquage, suppression et traitement des signalements des utilisateurs."
      />

      {/* Signalements en attente */}
      <section className="mb-6">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Flag className="h-4 w-4 text-red-500" aria-hidden="true" />
          Signalements en attente ({listeSignalements.length})
        </h2>
        {listeSignalements.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-5 text-sm text-slate-500">
            Aucun signalement en attente — tout est traité.
          </p>
        ) : (
          <div className="space-y-3">
            {listeSignalements.map((s) => (
              <CarteSignalement key={s.id} signalement={s} surTraiter={traiterSignalement} />
            ))}
          </div>
        )}
      </section>

      <Onglets
        onglets={[
          { valeur: 'tous', libelle: 'Tous' },
          { valeur: 'VALIDE', libelle: 'Visibles' },
          { valeur: 'REJETE', libelle: 'Masqués' },
        ]}
        actif={onglet}
        surChangement={setOnglet}
        className="mb-4"
      />

      {chargement ? (
        <Chargement texte="Chargement des commentaires…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : commentaires.length === 0 ? (
        <EtatVide icone={MessageSquare} titre="Aucun commentaire" description="Aucun commentaire ne correspond à cet onglet." />
      ) : (
        <Tableau entetes={['Document', 'Auteur', 'Contenu', 'Statut', 'Signalements', 'Actions']}>
          {commentaires.map((c) => {
            const badge = BADGE_MODERATION[c.statutModeration] || BADGE_MODERATION.VALIDE
            return (
              <tr key={c.id} className="transition-colors hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to={`/documents/${c.documentId}`} className="text-[13px] font-medium text-brand-700 hover:underline underline-offset-4">
                    {c.documentTitre}
                  </Link>
                </td>
                <td data-label="Auteur" className="px-4 py-3 text-[13px] text-slate-600">{c.auteur?.nomComplet || '—'}</td>
                <td data-label="Contenu" className="max-w-xs px-4 py-3">
                  <p className={`text-[13px] leading-relaxed ${c.statutModeration === 'REJETE' ? 'italic text-slate-400' : 'text-slate-600'}`}>
                    {c.contenu.length > 120 ? `${c.contenu.slice(0, 120)}…` : c.contenu}
                  </p>
                </td>
                <td data-label="Statut" className="px-4 py-3">
                  <Badge variante={badge.variante}>{badge.libelle}</Badge>
                </td>
                <td data-label="Signalements" className="px-4 py-3 text-[13px]">
                  {c.nbSignalements > 0 ? (
                    <span className="font-semibold text-red-700">{c.nbSignalements}</span>
                  ) : (
                    <span className="text-slate-400">0</span>
                  )}
                </td>
                <td data-label="Actions" className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {c.statutModeration === 'VALIDE' ? (
                      <Bouton variante="secondaire" taille="sm" onClick={() => agir('masquer', c.id, 'Commentaire masqué.')}>
                        <EyeOff className="h-3.5 w-3.5" />
                        Masquer
                      </Bouton>
                    ) : (
                      <Bouton variante="secondaire" taille="sm" onClick={() => agir('demasquer', c.id, 'Commentaire de nouveau visible.')}>
                        <Eye className="h-3.5 w-3.5" />
                        Démasquer
                      </Bouton>
                    )}
                    <Bouton variante="dangerFantome" taille="sm" onClick={() => setSuppression(c)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Bouton>
                  </div>
                </td>
              </tr>
            )
          })}
        </Tableau>
      )}

      <DialogueConfirmation
        ouvert={Boolean(suppression)}
        surFermer={() => setSuppression(null)}
        surConfirmer={() => agir('supprimer', suppression.id, 'Commentaire supprimé définitivement.')}
        titre="Supprimer ce commentaire ?"
        message="Le commentaire disparaît de la discussion et ne peut pas être restauré."
        variante="danger"
        libelleConfirmation="Supprimer"
      />
    </div>
  )
}

function CarteSignalement({ signalement, surTraiter }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/50 p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variante="danger">{signalement.cibleType === 'DOCUMENT' ? 'Document' : 'Commentaire'}</Badge>
          <span className="text-[13px] text-slate-500">signalé par {signalement.signaleur?.nomComplet} — {dateRelative(signalement.date)}</span>
        </div>
        <p className="mt-1.5 text-[13px] text-slate-700">
          <strong>Motif :</strong> {signalement.motif}
        </p>
        <p className="mt-1 truncate text-[13px] text-slate-500">
          Contenu signalé : « {signalement.cibleLabel} »
        </p>
      </div>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:shrink-0">
        {signalement.cibleType === 'COMMENTAIRE' ? (
          <>
            <Bouton taille="sm" onClick={() => surTraiter(signalement, 'MASQUER_COMMENTAIRE')}>
              <Check className="h-4 w-4" />
              Masquer le contenu
            </Bouton>
            <Bouton variante="secondaire" taille="sm" onClick={() => surTraiter(signalement, 'CLASSER_SANS_SUITE')}>
              Classer sans suite
            </Bouton>
          </>
        ) : (
          <Bouton variante="secondaire" taille="sm" onClick={() => surTraiter(signalement, 'CLASSER_SANS_SUITE')}>
            <Check className="h-4 w-4" />
            Classer sans suite (le document est géré dans « Documents »)
          </Bouton>
        )}
      </div>
    </div>
  )
}
