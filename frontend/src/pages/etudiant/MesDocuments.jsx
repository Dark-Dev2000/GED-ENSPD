/** Mes documents : suivi des dépôts personnels avec statut, motif de rejet,
 * correction et renvoi (nouvelle version), modification des métadonnées —
 * selon les règles du cahier des charges (voir ModaleEditionDocument). */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Eye, RotateCcw, Pencil, AlertTriangle } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { useApi } from '../../hooks/useApi'
import {
  Bouton, Carte, EnTetePage, Puce, BadgeStatut, BadgeVisibilite, EtatVide, Chargement, EtatErreur,
} from '../../components/common/ui'
import { CouvertureDocument } from '../../components/documents/CouvertureDocument'
import { ModaleEditionDocument, ModaleNouvelleVersion } from '../../components/documents/ModaleEditionDocument'
import { extraireErreur } from '../../api/client'
import { formatDate, formatTaille, LIBELLES_STATUT } from '../../utils/formats'

const STATUTS = ['EN_ATTENTE', 'VALIDE', 'REJETE', 'ARCHIVE']

export default function MesDocuments() {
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
          icone={Plus}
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
        <ModaleEditionDocument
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
