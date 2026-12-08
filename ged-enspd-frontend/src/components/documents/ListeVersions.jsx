/** Historique des versions d’un document : horodatage, auteur, commentaire,
 * restauration et téléchargement par version. */

import { useState } from 'react'
import { Download, RotateCcw, GitBranch } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { useToast } from '../../context/ToastContext'
import { Bouton, Badge } from '../common/ui'
import { DialogueConfirmation } from '../common/Modal'
import { formatDate, formatTaille } from '../../utils/formats'
import { extraireErreur } from '../../api/client'

export function ListeVersions({ document, versions, peutRestaurer, surRestaure }) {
  const toast = useToast()
  const [restauration, setRestauration] = useState(null)
  const [chargement, setChargement] = useState(false)

  const confirmerRestauration = async () => {
    setChargement(true)
    try {
      await apiDocuments.restaurerVersion(document.id, restauration.id)
      toast.succes(`Version ${restauration.numeroVersion} restaurée comme version actuelle.`)
      setRestauration(null)
      surRestaure()
    } catch (e) {
      const erreur = extraireErreur(e)
      toast.erreur(erreur.general)
    } finally {
      setChargement(false)
    }
  }

  const telechargerVersion = async (v) => {
    try {
      const reponse = await apiDocuments.fichierVersion(document.id, v.id)
      if (reponse.indisponible) {
        toast.erreur('Fichier indisponible pour cette version.')
        return
      }
      // NB : le prop `document` masque le DOM global — on passe par window.document
      const docDom = window.document
      const lien = docDom.createElement('a')
      lien.href = reponse.texte ? URL.createObjectURL(new Blob([reponse.texte], { type: 'text/plain;charset=utf-8' })) : reponse.dataUrl
      lien.download = reponse.nom
      docDom.body.appendChild(lien)
      lien.click()
      lien.remove()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  return (
    <div>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
        <GitBranch className="h-4 w-4 text-slate-400" aria-hidden="true" />
        Historique des versions ({versions.length})
      </h2>
      <ol className="relative space-y-0 border-l border-slate-200 pl-5">
        {versions.map((v) => (
          <li key={v.id} className="relative pb-5 last:pb-0">
            <span
              className={`absolute -left-[27px] top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                v.actif ? 'border-brand-700 bg-brand-700' : 'border-slate-300 bg-white'
              }`}
              aria-hidden="true"
            />
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">Version {v.numeroVersion}</span>
                  {v.actif && <Badge variante="marque">Actuelle</Badge>}
                  {v.statut === 'REJETE' && <Badge variante="danger">Rejetée</Badge>}
                  {v.statut === 'EN_ATTENTE' && <Badge variante="attention">En attente</Badge>}
                </div>
                <div className="flex items-center gap-1.5">
                  <Bouton variante="fantome" taille="sm" onClick={() => telechargerVersion(v)}>
                    <Download className="h-3.5 w-3.5" />
                    Fichier
                  </Bouton>
                  {peutRestaurer && !v.actif && (
                    <Bouton variante="secondaire" taille="sm" onClick={() => setRestauration(v)}>
                      <RotateCcw className="h-3.5 w-3.5" />
                      Restaurer
                    </Bouton>
                  )}
                </div>
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{v.commentaire}</p>
              <p className="mt-1.5 text-xs text-slate-400">
                {v.auteur?.nomComplet} — {formatDate(v.dateDepot)} — {formatTaille(v.tailleOctets)}
              </p>
            </div>
          </li>
        ))}
      </ol>

      <DialogueConfirmation
        ouvert={Boolean(restauration)}
        surFermer={() => setRestauration(null)}
        surConfirmer={confirmerRestauration}
        titre="Restaurer cette version ?"
        message={`La version ${restauration?.numeroVersion} redeviendra la version actuelle du document. Les versions plus récentes restent conservées dans l’historique.`}
        libelleConfirmation="Restaurer"
        chargement={chargement}
      />
    </div>
  )
}
