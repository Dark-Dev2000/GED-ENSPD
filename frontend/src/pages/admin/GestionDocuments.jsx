/** Gestion des documents (administration) : recherche globale, archivage et
 * désarchivage, suppression (corbeille) et restauration. */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Archive, ArchiveRestore, Trash2, RotateCcw, FileText } from 'lucide-react'
import { apiAdmin } from '../../api/admin'
import { apiReferentiels } from '../../api/referentiels'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Onglets, BadgeStatut, BadgeVisibilite, EtatVide, Chargement, EtatErreur,
  Carte, Entree, Liste,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { CouvertureDocument } from '../../components/documents/CouvertureDocument'
import { extraireErreur } from '../../api/client'
import { dateRelative, LIBELLES_STATUT } from '../../utils/formats'
import { useDebounce } from '../../hooks/useDebounce'

const ONGLETS = [
  { valeur: 'actifs', libelle: 'Documents actifs' },
  { valeur: 'archives', libelle: 'Archivés' },
  { valeur: 'supprimes', libelle: 'Corbeille' },
]

export default function GestionDocuments() {
  const toast = useToast()
  const [onglet, setOnglet] = useState('actifs')
  const [q, setQ] = useState('')
  const [statutFiltre, setStatutFiltre] = useState('')
  const [typeFiltre, setTypeFiltre] = useState('')
  const qDifferee = useDebounce(q, 300)
  const [confirmation, setConfirmation] = useState(null) // { action, document }

  const { data: types } = useApi(() => apiReferentiels.typesDocuments(), [])
  const { data, chargement, erreur, recharger } = useApi(() => {
    const params = { scope: 'admin', pageSize: 50 }
    if (qDifferee) params.q = qDifferee
    if (typeFiltre) params.type = typeFiltre
    if (onglet === 'archives') params.statut = 'ARCHIVE'
    if (onglet === 'supprimes') params.supprimes = '1'
    if (onglet === 'actifs' && statutFiltre) params.statut = statutFiltre
    return apiAdmin.documents(params)
  }, [onglet, qDifferee, statutFiltre, typeFiltre])

  // Le paramètre supprimes est filtré par le serveur simulé : si absent, filtrer localement
  let documents = data?.results || []
  if (onglet === 'supprimes') documents = documents.filter((d) => d.supprime)
  else documents = documents.filter((d) => !d.supprime)

  const confirmer = async () => {
    const { action, document } = confirmation
    setConfirmation(null)
    try {
      if (action === 'archiver') {
        const { apiDocuments } = await import('../../api/documents')
        await apiDocuments.archiver(document.id)
        toast.succes(`« ${document.titre} » a été archivé.`)
      } else if (action === 'desarchiver') {
        const { apiDocuments } = await import('../../api/documents')
        await apiDocuments.desarchiver(document.id)
        toast.succes(`« ${document.titre} » a été désarchivé et redevient actif.`)
      } else if (action === 'supprimer') {
        await apiAdmin.supprimerDocument(document.id)
        toast.succes(`« ${document.titre} » a été déplacé dans la corbeille.`)
      } else if (action === 'restaurer') {
        await apiAdmin.restaurerDocument(document.id)
        toast.succes(`« ${document.titre} » a été restauré.`)
      }
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  return (
    <div>
      <EnTetePage
        titre="Documents"
        description="Supervision de toute la documentation : recherche globale, archivage, corbeille et restauration."
      />

      <Onglets onglets={ONGLETS} actif={onglet} surChangement={(v) => setOnglet(v)} className="mb-4" />

      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-56 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Entree value={q} onChange={(e) => setQ(e.target.value)} placeholder="Titre, description, module…" className="pl-9" aria-label="Rechercher un document" />
        </div>
        <div className="w-full sm:w-48">
          <Liste value={typeFiltre} onChange={(e) => setTypeFiltre(e.target.value)} aria-label="Filtre par type">
            <option value="">Tous les types</option>
            {(types?.results || []).map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}
          </Liste>
        </div>
        {onglet === 'actifs' && (
          <div className="w-full sm:w-48">
            <Liste value={statutFiltre} onChange={(e) => setStatutFiltre(e.target.value)} aria-label="Filtre par statut">
              <option value="">Tous les statuts</option>
              {['EN_ATTENTE', 'VALIDE', 'REJETE'].map((s) => <option key={s} value={s}>{LIBELLES_STATUT[s]}</option>)}
            </Liste>
          </div>
        )}
      </div>

      {chargement ? (
        <Chargement texte="Chargement des documents…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : documents.length === 0 ? (
        <EtatVide icone={FileText} titre="Aucun document" description="Aucun document ne correspond à ces critères." />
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
                        {d.supprime && <span className="ml-2 text-xs font-medium text-red-600">(corbeille)</span>}
                      </Link>
                      <BadgeStatut statut={d.statut} />
                      <BadgeVisibilite visibilite={d.visibilite} />
                    </div>
                    <p className="mt-1 text-[13px] text-slate-500">
                      {d.type?.libelle} — {d.promotion?.code || d.filiere?.nom || '—'} — {d.auteur?.nomComplet} — déposé {dateRelative(d.dateDepot)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  {!d.supprime && d.statut === 'VALIDE' && (
                    <Bouton variante="secondaire" taille="sm" onClick={() => setConfirmation({ action: 'archiver', document: d })}>
                      <Archive className="h-3.5 w-3.5" />
                      Archiver
                    </Bouton>
                  )}
                  {!d.supprime && d.statut === 'ARCHIVE' && (
                    <Bouton variante="secondaire" taille="sm" onClick={() => setConfirmation({ action: 'desarchiver', document: d })}>
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      Désarchiver
                    </Bouton>
                  )}
                  {!d.supprime && (
                    <Bouton variante="dangerFantome" taille="sm" onClick={() => setConfirmation({ action: 'supprimer', document: d })}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Supprimer
                    </Bouton>
                  )}
                  {d.supprime && (
                    <Bouton taille="sm" onClick={() => setConfirmation({ action: 'restaurer', document: d })}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurer
                    </Bouton>
                  )}
                </div>
              </div>
            </Carte>
          ))}
        </div>
      )}

      <DialogueConfirmation
        ouvert={Boolean(confirmation)}
        surFermer={() => setConfirmation(null)}
        surConfirmer={confirmer}
        titre={{
          archiver: 'Archiver ce document ?',
          desarchiver: 'Désarchiver ce document ?',
          supprimer: 'Supprimer ce document ?',
          restaurer: 'Restaurer ce document ?',
        }[confirmation?.action]}
        message={{
          archiver: `« ${confirmation?.document?.titre} » sera déplacé vers l’espace d’archive : consultable, mais retiré de la documentation courante.`,
          desarchiver: `« ${confirmation?.document?.titre} » redeviendra un document actif.`,
          supprimer: `« ${confirmation?.document?.titre} » sera retiré de la plateforme et placé dans la corbeille. La restauration reste possible.`,
          restaurer: `« ${confirmation?.document?.titre} » retrouvera sa place sur la plateforme.`,
        }[confirmation?.action]}
        libelleConfirmation={{ archiver: 'Archiver', desarchiver: 'Désarchiver', supprimer: 'Supprimer', restaurer: 'Restaurer' }[confirmation?.action]}
        variante={confirmation?.action === 'supprimer' ? 'danger' : 'primaire'}
      />
    </div>
  )
}
