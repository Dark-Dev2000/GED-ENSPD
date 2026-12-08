/** Mes documents : suivi des dépôts personnels avec statut, motif de rejet,
 * correction et renvoi (nouvelle version), modification des métadonnées. */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, FileText, Eye, RotateCcw, Pencil, AlertTriangle } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { useAuth } from '../../context/AuthContext'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, Carte, EnTetePage, Puce, BadgeStatut, BadgeVisibilite, EtatVide, Chargement, EtatErreur, Champ, Entree, Liste, ZoneTexte,
} from '../../components/common/ui'
import { Modale } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { formatDate, formatTaille, ANNEES_ACADEMIQUES, AIDES_VISIBILITE, LIBELLES_STATUT } from '../../utils/formats'

const STATUTS = ['EN_ATTENTE', 'VALIDE', 'REJETE', 'ARCHIVE']

function ModaleNouvelleVersion({ document, ouvert, surFermer, surSucces }) {
  const [fichier, setFichier] = useState(null)
  const [commentaire, setCommentaire] = useState('')
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState(null)
  const toast = useToast()

  const soumettre = async () => {
    if (!fichier) {
      setErreur('Choisissez le nouveau fichier.')
      return
    }
    if (!commentaire.trim()) {
      setErreur('Le commentaire de version est obligatoire : il documente l’historique.')
      return
    }
    setChargement(true)
    setErreur(null)
    try {
      const donnees = new FormData()
      donnees.append('fichier', fichier)
      donnees.append('commentaire', commentaire.trim())
      await apiDocuments.ajouterVersion(document.id, donnees)
      toast.succes('Nouvelle version envoyée. Le document repasse en validation.')
      surSucces()
    } catch (e) {
      const err = extraireErreur(e)
      setErreur(err.fichier || err.commentaire || err.general)
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre={`Nouvelle version — ${document.titre}`}>
      <div className="space-y-4">
        <Champ label="Nouveau fichier" obligatoire erreur={erreur?.includes('fichier') ? erreur : null} aide="Le fichier remplace la version actuelle après validation.">
          <Entree
            type="file"
            onChange={(e) => setFichier(e.target.files?.[0] || null)}
            accept={document.type?.visibiliteDefaut ? undefined : undefined}
            aria-label="Choisir le nouveau fichier"
          />
        </Champ>
        <Champ label="Commentaire de version" obligatoire aide="Ex. : correction du chapitre 3, ajout des corrigés…">
          <ZoneTexte value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Décrivez ce qui change dans cette version…" />
        </Champ>
        {erreur && <p className="text-xs font-medium text-red-700" role="alert">{erreur}</p>}
        <div className="flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
          <Bouton onClick={soumettre} chargement={chargement}>Envoyer la version</Bouton>
        </div>
      </div>
    </Modale>
  )
}

function ModaleMetadonnees({ document, ouvert, surFermer, surSucces }) {
  const [titre, setTitre] = useState(document.titre)
  const [description, setDescription] = useState(document.description || '')
  const [annee, setAnnee] = useState(document.anneeAcademique)
  const [visibilite, setVisibilite] = useState(document.visibilite)
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState(null)
  const toast = useToast()

  const soumettre = async () => {
    setChargement(true)
    setErreur(null)
    try {
      await apiDocuments.majMetadonnees(document.id, { titre, description, anneeAcademique: annee, visibilite })
      toast.succes('Métadonnées mises à jour.')
      surSucces()
    } catch (e) {
      const err = extraireErreur(e)
      setErreur(err.general || Object.values(err).find(Boolean))
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre={`Modifier les métadonnées — ${document.titre}`}>
      <div className="space-y-4">
        <Champ label="Titre" obligatoire>
          <Entree value={titre} onChange={(e) => setTitre(e.target.value)} />
        </Champ>
        <Champ label="Description" obligatoire aide="Elle alimente la recherche plein texte.">
          <ZoneTexte value={description} onChange={(e) => setDescription(e.target.value)} />
        </Champ>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Champ label="Année académique">
            <Liste value={annee} onChange={(e) => setAnnee(e.target.value)}>
              {ANNEES_ACADEMIQUES.map((a) => <option key={a} value={a}>{a}</option>)}
            </Liste>
          </Champ>
          <Champ label="Visibilité" aide={AIDES_VISIBILITE[visibilite]}>
            <Liste value={visibilite} onChange={(e) => setVisibilite(e.target.value)}>
              {['PUBLIC', 'DEPARTEMENT', 'FILIERE', 'PROMOTION', 'RESTREINT'].map((v) => (
                <option key={v} value={v}>{AIDES_VISIBILITE[v] ? v : v}</option>
              ))}
            </Liste>
          </Champ>
        </div>
        {erreur && <p className="text-xs font-medium text-red-700" role="alert">{erreur}</p>}
        <div className="flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
          <Bouton onClick={soumettre} chargement={chargement}>Enregistrer</Bouton>
        </div>
      </div>
    </Modale>
  )
}

export default function MesDocuments() {
  const { utilisateur } = useAuth()
  const [statutFiltre, setStatutFiltre] = useState('')
  const { data, chargement, erreur, recharger } = useApi(
    () => apiDocuments.liste({ scope: 'mes', statut: statutFiltre || undefined, pageSize: 50, tri: 'date' }),
    [statutFiltre]
  )
  const [versionDoc, setVersionDoc] = useState(null)
  const [metaDoc, setMetaDoc] = useState(null)

  const documents = data?.results || []

  return (
    <div>
      <EnTetePage
        titre="Mes documents"
        description="Suivi de vos dépôts : statut de validation, motif de rejet, corrections et nouvelles versions."
        actions={
          <Link to="/depot">
            <Bouton>
              <Plus className="h-4 w-4" />
              Nouveau dépôt
            </Bouton>
          </Link>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        <Puce actif={!statutFiltre} onClick={() => setStatutFiltre('')}>Tous</Puce>
        {STATUTS.map((s) => (
          <Puce key={s} actif={statutFiltre === s} onClick={() => setStatutFiltre(statutFiltre === s ? '' : s)}>
            {LIBELLES_STATUT[s]}
          </Puce>
        ))}
      </div>

      {chargement ? (
        <Chargement texte="Chargement de vos dépôts…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : documents.length === 0 ? (
        <EtatVide
          icone={FileText}
          titre="Aucun dépôt pour le moment"
          description="Les documents que vous déposez apparaîtront ici avec leur statut de validation."
          action={
            <Link to="/depot">
              <Bouton variante="secondaire">
                <Plus className="h-4 w-4" />
                Déposer un document
              </Bouton>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {documents.map((d) => (
            <Carte key={d.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link to={`/documents/${d.id}`} className="text-sm font-semibold text-slate-900 hover:text-brand-700 hover:underline underline-offset-4">
                      {d.titre}
                    </Link>
                    <BadgeStatut statut={d.statut} />
                    <BadgeVisibilite visibilite={d.visibilite} />
                  </div>
                  <p className="mt-1 text-[13px] text-slate-500">
                    {d.type?.libelle} — {d.promotion?.code || d.filiere?.nom} — {d.nbVersions} version{d.nbVersions === 1 ? '' : 's'} — déposé le {formatDate(d.dateDepot)}
                    {d.versionActuelle ? ` — ${formatTaille(d.versionActuelle.tailleOctets)}` : ''}
                  </p>
                  {d.statut === 'REJETE' && d.motifRejet && (
                    <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        <strong>Motif du rejet :</strong> {d.motifRejet} — corrigez puis renvoyez une nouvelle version.
                      </span>
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <Link to={`/documents/${d.id}`}>
                    <Bouton variante="fantome" taille="sm">
                      <Eye className="h-4 w-4" />
                      Voir
                    </Bouton>
                  </Link>
                  {d.droits.modifier && (
                    <Bouton variante="secondaire" taille="sm" onClick={() => setMetaDoc(d)}>
                      <Pencil className="h-4 w-4" />
                      Métadonnées
                    </Bouton>
                  )}
                  {d.droits.nouvelleVersion && (
                    <Bouton taille="sm" onClick={() => setVersionDoc(d)}>
                      <RotateCcw className="h-4 w-4" />
                      Nouvelle version
                    </Bouton>
                  )}
                </div>
              </div>
            </Carte>
          ))}
        </div>
      )}

      {versionDoc && (
        <ModaleNouvelleVersion
          document={versionDoc}
          ouvert
          surFermer={() => setVersionDoc(null)}
          surSucces={() => {
            setVersionDoc(null)
            recharger()
          }}
        />
      )}
      {metaDoc && (
        <ModaleMetadonnees
          document={metaDoc}
          ouvert
          surFermer={() => setMetaDoc(null)}
          surSucces={() => {
            setMetaDoc(null)
            recharger()
          }}
        />
      )}
    </div>
  )
}
