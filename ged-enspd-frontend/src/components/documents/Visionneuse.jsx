/** Visionneuse de documents : PDF via l’objet natif du navigateur, images via
 * <img>, texte pour la création directe. Aucune dépendance externe :
 * le rendu est assuré par le navigateur, le téléchargement passe toujours par
 * l’endpoint contrôlé par les droits (/versions/:id/fichier/). */

import { useEffect, useState } from 'react'
import { FileWarning, Download, Loader2 } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { Bouton } from '../common/ui'
import { formatTaille } from '../../utils/formats'

export function Visionneuse({ document, version, droitTelechargement }) {
  const [contenu, setContenu] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState(null)

  useEffect(() => {
    let vivant = true
    setChargement(true)
    setErreur(null)
    setContenu(null)
    if (!version) {
      setChargement(false)
      return undefined
    }
    if (!droitTelechargement) {
      setChargement(false)
      setErreur("Vous n’avez pas le droit de consulter le fichier de ce document.")
      return undefined
    }
    apiDocuments
      .fichierVersion(document.id, version.id)
      .then((reponse) => {
        if (!vivant) return
        if (reponse.indisponible || (!reponse.dataUrl && reponse.texte == null)) {
          setErreur('Aperçu indisponible pour ce fichier — utilisez le bouton de téléchargement.')
        } else {
          setContenu(reponse)
        }
      })
      .catch((e) => {
        if (vivant) setErreur(e?.response?.data?.detail || 'Impossible de charger le fichier.')
      })
      .finally(() => {
        if (vivant) setChargement(false)
      })
    return () => {
      vivant = false
    }
  }, [document.id, version?.id, droitTelechargement])

  const telecharger = (dataUrl, nom, texte) => {
    const lien = document.createElement('a')
    lien.href = texte ? URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' })) : dataUrl
    lien.download = nom
    document.body.appendChild(lien)
    lien.click()
    lien.remove()
  }

  if (chargement) {
    return (
      <div className="flex h-72 items-center justify-center rounded-xl border border-slate-200 bg-slate-50" role="status">
        <Loader2 className="h-6 w-6 animate-spin text-brand-700" />
      </div>
    )
  }

  if (erreur) {
    return (
      <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center">
        <FileWarning className="h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="text-sm text-slate-600">{erreur}</p>
        {contenu === null && droitTelechargement && version && (
          <Bouton variante="secondaire" taille="sm" onClick={() => apiDocuments.fichierVersion(document.id, version.id).then((r) => telecharger(r.dataUrl, r.nom, r.texte))}>
            <Download className="h-4 w-4" />
            Télécharger le fichier
          </Bouton>
        )}
      </div>
    )
  }

  const mime = contenu.dataUrl?.slice(5, contenu.dataUrl.indexOf(';')) || ''
  const estImage = mime.startsWith('image/')
  const estPdf = mime === 'application/pdf'

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-2">
        <p className="truncate text-xs font-medium text-slate-600">{contenu.nom}</p>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-xs text-slate-400">{formatTaille(contenu.tailleOctets)}</span>
          <Bouton variante="secondaire" taille="sm" onClick={() => telecharger(contenu.dataUrl, contenu.nom, contenu.texte)}>
            <Download className="h-4 w-4" />
            Télécharger
          </Bouton>
        </div>
      </div>
      {estPdf && (
        <object data={contenu.dataUrl} type="application/pdf" className="h-[28rem] w-full sm:h-[32rem]" aria-label={`Aperçu PDF de ${document.titre}`}>
          <div className="flex h-72 items-center justify-center px-6 text-center text-sm text-slate-600">
            L’aperçu PDF n’est pas pris en charge par ce navigateur. Utilisez le bouton « Télécharger ».
          </div>
        </object>
      )}
      {estImage && (
        <div className="flex justify-center p-4">
          <img src={contenu.dataUrl} alt={`Aperçu de ${document.titre}`} className="max-h-[30rem] rounded-lg border border-slate-200 bg-white object-contain" />
        </div>
      )}
      {!estPdf && !estImage && contenu.texte != null && (
        <pre className="max-h-[28rem] overflow-auto defilement-discret whitespace-pre-wrap bg-white p-5 text-sm leading-relaxed text-slate-700">{contenu.texte}</pre>
      )}
      {!estPdf && !estImage && contenu.texte == null && (
        <div className="flex h-72 items-center justify-center px-6 text-center text-sm text-slate-600">
          Type de fichier non prévisualisable. Utilisez le bouton « Télécharger ».
        </div>
      )}
    </div>
  )
}
