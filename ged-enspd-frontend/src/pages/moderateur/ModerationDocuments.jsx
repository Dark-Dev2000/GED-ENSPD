/** Bannette de validation du modérateur : dépôts de son périmètre, onglets
 * En attente / Validés / Rejetés, décision avec motif obligatoire pour un
 * rejet, et suggestion de suppression vers l’administration. */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck, Check, X, Flag, Eye } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { apiModeration } from '../../api/moderation'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, Carte, EnTetePage, Onglets, BadgeStatut, BadgeVisibilite, EtatVide, Chargement, EtatErreur,
  Champ, ZoneTexte,
} from '../../components/common/ui'
import { Modale } from '../../components/common/Modal'
import { CouvertureDocument } from '../../components/documents/CouvertureDocument'
import { extraireErreur } from '../../api/client'
import { dateRelative } from '../../utils/formats'

function ModaleMotif({ ouvert, surFermer, titre, libelleBouton, varianteBouton, obligatoire = true, surConfirmer, aide }) {
  const [motif, setMotif] = useState('')
  const [chargement, setChargement] = useState(false)

  const confirmer = async () => {
    if (obligatoire && motif.trim().length < 3) return
    setChargement(true)
    try {
      await surConfirmer(motif.trim())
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
        <Bouton
          variante={varianteBouton}
          onClick={confirmer}
          chargement={chargement}
          disabled={obligatoire && motif.trim().length < 3}
        >
          {libelleBouton}
        </Bouton>
      </div>
    </Modale>
  )
}

export default function ModerationDocuments() {
  const toast = useToast()
  const [statut, setStatut] = useState('EN_ATTENTE')
  const { data, chargement, erreur, recharger } = useApi(
    () => apiDocuments.liste({ scope: 'bannette', statut, pageSize: 50, tri: 'date' }),
    [statut]
  )
  const { data: enAttenteData, recharger: rechargerCompteurs } = useApi(
    () => apiDocuments.liste({ scope: 'bannette', statut: 'EN_ATTENTE', pageSize: 1 }),
    [statut]
  )
  const [decisionDoc, setDecisionDoc] = useState(null)

  const documents = data?.results || []

  const decider = async (decision, motif) => {
    try {
      await apiModeration.decision(decisionDoc.document.id, { decision, motif })
      toast.succes(decision === 'VALIDE' ? `« ${decisionDoc.document.titre} » a été validé et publié.` : `« ${decisionDoc.document.titre} » a été rejeté ; l’auteur est notifié du motif.`)
      setDecisionDoc(null)
      recharger()
      rechargerCompteurs()
    } catch (e) {
      toast.erreur(extraireErreur(e).motif || extraireErreur(e).general)
    }
  }

  const suggererSuppression = async (motif) => {
    try {
      await apiModeration.creerRequete({ type: 'SUPPRESSION_DOCUMENT', cibleId: decisionDoc.document.id, motif })
      toast.info('Suggestion de suppression envoyée à l’administration.')
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  return (
    <div>
      <EnTetePage
        titre="Bannette de validation"
        description="Documents de votre périmètre : validez ou rejetez les dépôts avec un motif explicite."
        actions={
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[13px] font-medium text-amber-800">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {enAttenteData?.count ?? '…'} dépôt(s) en attente
          </span>
        }
      />

      <Onglets
        onglets={[
          { valeur: 'EN_ATTENTE', libelle: 'En attente' },
          { valeur: 'VALIDE', libelle: 'Validés' },
          { valeur: 'REJETE', libelle: 'Rejetés' },
        ]}
        actif={statut}
        surChangement={setStatut}
        className="mb-5"
      />

      {chargement ? (
        <Chargement texte="Chargement de la bannette…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : documents.length === 0 ? (
        <EtatVide
          icone={ShieldCheck}
          titre={statut === 'EN_ATTENTE' ? 'Bannette vide — tout est traité' : 'Aucun document dans cet onglet'}
          description={
            statut === 'EN_ATTENTE'
              ? 'Les nouveaux dépôts de votre périmètre apparaîtront ici.'
              : 'Basculez d’onglet pour voir les autres statuts de votre périmètre.'
          }
        />
      ) : (
        <div className="space-y-3">
          {documents.map((d) => (
            <Carte key={d.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 gap-3">
                  <Link to={`/documents/${d.id}`} className="shrink-0" aria-label={`Ouvrir ${d.titre}`}>
                    <CouvertureDocument document={d} compacte className="w-12" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/documents/${d.id}`} className="text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline underline-offset-4">
                        {d.titre}
                      </Link>
                      <BadgeStatut statut={d.statut} />
                      <BadgeVisibilite visibilite={d.visibilite} />
                    </div>
                    <p className="mt-1 text-[13px] text-slate-500">
                      {d.type?.libelle} — {d.promotion?.code || d.filiere?.nom || '—'}
                      {d.module ? ` — ${d.module.intitule}` : ''} — déposé {dateRelative(d.dateDepot)} par {d.auteur?.nomComplet} ({d.auteur?.matricule})
                    </p>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">{d.description}</p>
                    {d.statut === 'REJETE' && d.motifRejet && (
                      <p className="mt-1.5 text-[13px] text-red-700">Motif du rejet : {d.motifRejet}</p>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <Link to={`/documents/${d.id}`}>
                    <Bouton variante="fantome" taille="sm">
                      <Eye className="h-4 w-4" />
                      Aperçu
                    </Bouton>
                  </Link>
                  {d.statut === 'EN_ATTENTE' && (
                    <>
                      <Bouton taille="sm" onClick={() => setDecisionDoc({ document: d, action: 'VALIDE' })}>
                        <Check className="h-4 w-4" />
                        Valider
                      </Bouton>
                      <Bouton variante="danger" taille="sm" onClick={() => setDecisionDoc({ document: d, action: 'REJETE' })}>
                        <X className="h-4 w-4" />
                        Rejeter
                      </Bouton>
                    </>
                  )}
                  {d.statut !== 'EN_ATTENTE' && (
                    <Bouton variante="secondaire" taille="sm" onClick={() => setDecisionDoc({ document: d, action: 'SUGGERER' })}>
                      <Flag className="h-4 w-4" />
                      Suggérer la suppression
                    </Bouton>
                  )}
                </div>
              </div>
            </Carte>
          ))}
        </div>
      )}

      {/* Validation : confirmation simple */}
      <Modale
        ouvert={Boolean(decisionDoc && decisionDoc.action === 'VALIDE')}
        surFermer={() => setDecisionDoc(null)}
        titre="Valider ce dépôt ?"
        taille="sm"
      >
        <p className="text-sm leading-relaxed text-slate-600">
          « {decisionDoc?.document?.titre} » sera publié selon sa visibilité ({decisionDoc?.document?.visibilite === 'PUBLIC' ? 'public' : decisionDoc?.document?.visibilite?.toLowerCase()})
          et les utilisateurs concernés seront notifiés.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={() => setDecisionDoc(null)}>Annuler</Bouton>
          <Bouton onClick={() => decider('VALIDE')}>Valider et publier</Bouton>
        </div>
      </Modale>

      {/* Rejet : motif obligatoire */}
      <ModaleMotif
        ouvert={Boolean(decisionDoc && decisionDoc.action === 'REJETE')}
        surFermer={() => setDecisionDoc(null)}
        titre={`Rejeter « ${decisionDoc?.document?.titre} »`}
        libelleBouton="Rejeter le dépôt"
        varianteBouton="danger"
        aide="Le motif est transmis à l’auteur : soyez précis et constructif (ex. : numérisation illisible, doublon officiel…)."
        surConfirmer={(motif) => decider('REJETE', motif)}
      />

      {/* Suggestion de suppression : motif obligatoire */}
      <ModaleMotif
        ouvert={Boolean(decisionDoc && decisionDoc.action === 'SUGGERER')}
        surFermer={() => setDecisionDoc(null)}
        titre="Suggérer la suppression du document"
        libelleBouton="Envoyer la suggestion"
        varianteBouton="primaire"
        aide="La requête est examinée par l’administration, qui décide seul de la suppression."
        surConfirmer={(motif) => suggererSuppression(motif)}
      />
    </div>
  )
}
