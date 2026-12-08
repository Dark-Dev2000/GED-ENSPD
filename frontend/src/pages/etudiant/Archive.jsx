/** Archive : consultation des documents devenus obsolètes, consultables et
 * téléchargeables selon les droits habituels (visibilité vérifiée côté serveur). */

import { useState, useEffect } from 'react'
import { Archive as ArchiveIcone, Info } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { useApi } from '../../hooks/useApi'
import { EnTetePage, EtatVide, Chargement, EtatErreur, Bouton } from '../../components/common/ui'
import { DocumentCard } from '../../components/documents/DocumentCard'
import { extraireErreur } from '../../api/client'

const TAILLE_PAGE = 12

export default function Archive() {
  const [page, setPage] = useState(1)
  const [documents, setDocuments] = useState([])
  const [chargement, setChargement] = useState(true)
  const [chargementSuite, setChargementSuite] = useState(false)
  const [erreur, setErreur] = useState(null)
  const [total, setTotal] = useState(0)

  const charger = (numPage, remplacer = false) => {
    if (remplacer) setChargement(true)
    else setChargementSuite(true)
    return apiDocuments
      .liste({ statut: 'ARCHIVE', page: numPage, pageSize: TAILLE_PAGE, tri: 'date' })
      .then((r) => {
        setDocuments((precedent) => (remplacer ? r.results : [...precedent, ...r.results]))
        setTotal(r.count)
        setPage(numPage)
        setErreur(null)
      })
      .catch((e) => setErreur(extraireErreur(e).general))
      .finally(() => {
        setChargement(false)
        setChargementSuite(false)
      })
  }

  // Chargement initial
  useEffect(() => {
    charger(1, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const rechargerTout = () => {
    setDocuments([])
    charger(1, true)
  }

  return (
    <div>
      <EnTetePage
        titre="Archive"
        description="Documents devenus obsolètes mais conservés pour consultation : anciennes éditions, emplois du temps d’années passées…"
      />

      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <p>
          Les documents archivés restent soumis aux mêmes règles de visibilité que le reste de la plateforme :
          seuls les documents qui vous sont accessibles apparaissent ici.
        </p>
      </div>

      {chargement ? (
        <Chargement texte="Chargement de l’archive…" />
      ) : erreur ? (
        <EtatErreur message={erreur} surReessayer={rechargerTout} />
      ) : documents.length === 0 ? (
        <EtatVide icone={ArchiveIcone} titre="Archive vide" description="Aucun document archivé ne vous est actuellement accessible." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {documents.map((d) => <DocumentCard key={d.id} document={d} />)}
          </div>
          {page < Math.ceil(total / TAILLE_PAGE) && (
            <div className="mt-5 flex justify-center">
              <Bouton variante="secondaire" chargement={chargementSuite} onClick={() => charger(page + 1)}>
                Charger plus
              </Bouton>
            </div>
          )}
        </>
      )}
    </div>
  )
}
