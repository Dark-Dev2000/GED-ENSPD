/** Détail d’un document : visionneuse, métadonnées, actions selon les droits,
 * historique des versions, commentaires et signalement. */

import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowLeft, Flag, Download, Archive, ArchiveRestore,
  Trash2, RotateCcw, Pencil,
} from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { useToast } from '../../context/ToastContext'
import { useApi } from '../../hooks/useApi'
import {
  Chargement, EtatErreur, Bouton, Carte, BadgeStatut, BadgeVisibilite, Avatar, Champ, ZoneTexte,
} from '../../components/common/ui'
import { Modale } from '../../components/common/Modal'
import { Visionneuse } from '../../components/documents/Visionneuse'
import { ListeVersions } from '../../components/documents/ListeVersions'
import { Commentaires } from '../../components/documents/Commentaires'
import { ModaleEditionDocument, ModaleNouvelleVersion } from '../../components/documents/ModaleEditionDocument'
import { formatDate, formatDateHeure, formatTaille, LIBELLES_VISIBILITE, LIBELLES_ORIGINE, nomComplet as _nc } from '../../utils/formats'
import { extraireErreur } from '../../api/client'

function LigneMeta({ libelle, valeur }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="shrink-0 text-[13px] text-slate-500">{libelle}</dt>
      <dd className="text-right text-[13px] font-medium text-slate-800">{valeur}</dd>
    </div>
  )
}

export default function DocumentDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [signalementOuvert, setSignalementOuvert] = useState(false)
  const [motifSignalement, setMotifSignalement] = useState('')
  const [envoiSignalement, setEnvoiSignalement] = useState(false)
  const [editionOuverte, setEditionOuverte] = useState(false)
  const [versionOuverte, setVersionOuverte] = useState(false)

  const { data: document, chargement, erreur, recharger } = useApi(() => apiDocuments.detail(id), [id])
  const { data: reponseCommentaires, recharger: rechargerCommentaires } = useApi(() => apiDocuments.commentaires(id), [id])

  const signaler = async () => {
    setEnvoiSignalement(true)
    try {
      await apiDocuments.signaler(id, motifSignalement.trim())
      toast.info('Signalement transmis à l’administration.')
      setSignalementOuvert(false)
      setMotifSignalement('')
    } catch (e) {
      toast.erreur(extraireErreur(e).motif || extraireErreur(e).general)
    } finally {
      setEnvoiSignalement(false)
    }
  }

  const archiver = async (desarchiver = false) => {
    try {
      if (desarchiver) await apiDocuments.desarchiver(id)
      else await apiDocuments.archiver(id)
      toast.succes(desarchiver ? 'Document désarchivé.' : 'Document archivé.')
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  if (chargement) return <Chargement texte="Chargement du document…" />
  if (erreur) {
    return (
      <div>
        <Bouton variante="fantome" onClick={() => navigate(-1)} className="mb-4">
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Bouton>
        <EtatErreur message={extraireErreur(erreur).general || "Ce document n’existe pas ou vous n’y avez pas accès."} />
      </div>
    )
  }

  const droits = document.droits
  const versionActive = document.versions?.find((v) => v.actif) || document.versions?.[0]

  return (
    <div>
      <Bouton variante="fantome" onClick={() => navigate(-1)} className="mb-4">
        <ArrowLeft className="h-4 w-4" />
        Retour
      </Bouton>

      <div className="mb-5">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{document.titre}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <BadgeStatut statut={document.statut} />
          <BadgeVisibilite visibilite={document.visibilite} />
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-600">
            {document.type?.libelle}
          </span>
          <span className="text-xs text-slate-400">
            {LIBELLES_ORIGINE[document.origine] || document.origine} • déposé le {formatDate(document.dateDepot)} par {document.auteur?.nomComplet}
          </span>
        </div>
      </div>

      {document.statut === 'REJETE' && document.motifRejet && (
        <div className="mb-5 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-start sm:justify-between" role="alert">
          <div className="flex items-start gap-3 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">Ce dépôt a été rejeté par un modérateur</p>
              <p className="mt-0.5">Motif : {document.motifRejet}</p>
            </div>
          </div>
          {droits.nouvelleVersion && (
            <Bouton variante="danger" taille="sm" className="shrink-0" onClick={() => setVersionOuverte(true)}>
              <RotateCcw className="h-4 w-4" />
              Corriger et renvoyer
            </Bouton>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* Colonne principale */}
        <div className="min-w-0 space-y-6">
          <Visionneuse document={document} version={versionActive} droitTelechargement={droits.telecharger} />

          <Carte className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Description</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
              {document.description || 'Aucune description fournie.'}
            </p>
          </Carte>

          <ListeVersions
            document={document}
            versions={document.versions || []}
            peutRestaurer={droits.restaurer}
            surRestaure={recharger}
          />

          <Commentaires
            documentId={document.id}
            commentaires={reponseCommentaires?.results || []}
            peutCommenter
            surAjout={rechargerCommentaires}
          />
        </div>

        {/* Colonne latérale : métadonnées et actions */}
        <div className="space-y-4">
          <Carte className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Métadonnées</h2>
            <dl className="mt-2 divide-y divide-slate-100">
              <LigneMeta libelle="Type" valeur={document.type?.libelle || '—'} />
              <LigneMeta libelle="Département" valeur={document.filiere?.departementId == null ? 'Tronc commun' : document.departementId || '—'} />
              <LigneMeta libelle="Filière" valeur={document.filiere?.nom || '—'} />
              <LigneMeta libelle="Promotion" valeur={document.promotion?.code || '—'} />
              <LigneMeta libelle="Module" valeur={document.module?.intitule || '—'} />
              <LigneMeta libelle="Année académique" valeur={document.anneeAcademique} />
              <LigneMeta libelle="Visibilité" valeur={LIBELLES_VISIBILITE[document.visibilite] || document.visibilite} />
              <LigneMeta libelle="Auteur" valeur={document.auteur?.nomComplet || '—'} />
              <LigneMeta libelle="Dépôt" valeur={formatDateHeure(document.dateDepot)} />
              <LigneMeta libelle="Publication" valeur={document.datePublication ? formatDate(document.datePublication) : '—'} />
              <LigneMeta libelle="Taille actuelle" valeur={document.versionActuelle ? formatTaille(document.versionActuelle.tailleOctets) : '—'} />
              <LigneMeta libelle="Versions" valeur={`${document.nbVersions}`} />
            </dl>
          </Carte>

          <Carte className="p-5">
            <h2 className="text-sm font-semibold text-slate-900">Actions</h2>
            <div className="mt-3 flex flex-col gap-2">
              {droits.modifier && (
                <Bouton variante="primaire" className="justify-start" onClick={() => setEditionOuverte(true)}>
                  <Pencil className="h-4 w-4" />
                  Modifier les métadonnées
                </Bouton>
              )}
              {droits.nouvelleVersion && (
                <Bouton variante="secondaire" className="justify-start" onClick={() => setVersionOuverte(true)}>
                  <RotateCcw className="h-4 w-4" />
                  Ajouter une nouvelle version
                </Bouton>
              )}
              {droits.signaler && (
                <Bouton variante="dangerFantome" className="justify-start" onClick={() => setSignalementOuvert(true)}>
                  <Flag className="h-4 w-4" />
                  Signaler ce document
                </Bouton>
              )}
              {droits.archiver && (
                <Bouton variante="secondaire" className="justify-start" onClick={() => archiver(false)}>
                  <Archive className="h-4 w-4" />
                  Archiver
                </Bouton>
              )}
              {droits.desarchiver && (
                <Bouton variante="secondaire" className="justify-start" onClick={() => archiver(true)}>
                  <ArchiveRestore className="h-4 w-4" />
                  Désarchiver
                </Bouton>
              )}
            </div>
            <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-400">
              Le téléchargement et la restauration sont contrôlés par les droits d’accès vérifiés côté serveur.
            </p>
          </Carte>

          {document.auteur && (
            <Carte className="flex items-center gap-3 p-4">
              <Avatar initiales={(document.auteur.nomComplet || '?').split(' ').map((m) => m.charAt(0)).join('').slice(0, 2).toUpperCase()} />
              <div className="min-w-0 leading-tight">
                <p className="truncate text-sm font-medium text-slate-800">{document.auteur.nomComplet}</p>
                <p className="truncate text-xs text-slate-500">{document.auteur.matricule}</p>
              </div>
            </Carte>
          )}
        </div>
      </div>

      <ModaleEditionDocument
        document={document}
        ouvert={editionOuverte}
        surFermer={() => setEditionOuverte(false)}
        surSucces={() => {
          setEditionOuverte(false)
          recharger()
        }}
      />
      {versionOuverte && (
        <ModaleNouvelleVersion
          document={document}
          ouvert
          surFermer={() => setVersionOuverte(false)}
          surSucces={() => {
            setVersionOuverte(false)
            recharger()
            toast.info('Version envoyée — consultez son statut dans Mes documents.')
          }}
        />
      )}

      <Modale ouvert={signalementOuvert} surFermer={() => setSignalementOuvert(false)} titre="Signaler ce document" taille="sm">
        <Champ label="Motif du signalement" obligatoire aide="L’administration recevra votre signalement.">
          <ZoneTexte
            value={motifSignalement}
            onChange={(e) => setMotifSignalement(e.target.value)}
            placeholder="Ex. : contenu illégal, doublon, mauvais classement volontaire…"
          />
        </Champ>
        <div className="mt-4 flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={() => setSignalementOuvert(false)}>Annuler</Bouton>
          <Bouton variante="danger" onClick={signaler} chargement={envoiSignalement} disabled={motifSignalement.trim().length < 3}>
            Signaler
          </Bouton>
        </div>
      </Modale>
    </div>
  )
}
