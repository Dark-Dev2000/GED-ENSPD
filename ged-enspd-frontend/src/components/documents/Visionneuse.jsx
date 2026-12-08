/** Visionneuse de documents : PDF via <iframe> (rendu natif du navigateur,
 * y compris sur iOS Safari où <object> ne s'affiche pas), images via <img>,
 * texte pour la création directe. Bouton « Plein écran » : API Fullscreen du
 * navigateur quand elle existe (Android, ordinateurs) avec repli sur un calque
 * fixe plein écran pour les navigateurs qui ne la supportent pas sur un bloc
 * (iOS Safari) — touche Échap ou bouton pour sortir. Aucune dépendance
 * externe ; le téléchargement passe toujours par l'endpoint contrôlé par les
 * droits (/versions/:id/fichier/). */

import { useCallback, useEffect, useRef, useState } from 'react'
import { FileWarning, Download, Loader2, Maximize2, Minimize2, X } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { Bouton } from '../common/ui'
import { formatTaille } from '../../utils/formats'

export function Visionneuse({ document, version, droitTelechargement }) {
  const [contenu, setContenu] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState(null)
  const [pleinEcran, setPleinEcran] = useState(false) // calque de repli (sans API Fullscreen)
  const [repliUtilise, setRepliUtilise] = useState(false) // vrai si le navigateur n'offre pas l'API Fullscreen sur un bloc
  const conteneurRef = useRef(null)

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

  // Synchronisation avec l'API Fullscreen : entrée par le navigateur (F11,
  // Échap) comme sortie sont répercutées sur l'état des boutons. NB : le prop
  // `document` (objet métier) masque le `document` DOM — on passe donc
  // explicitement par `window.document`.
  useEffect(() => {
    const docDom = window.document
    const synchroniser = () => {
      if (!docDom.fullscreenElement) setPleinEcran(false)
    }
    docDom.addEventListener('fullscreenchange', synchroniser)
    return () => docDom.removeEventListener('fullscreenchange', synchroniser)
  }, [])

  // Sortie au clavier pour le repli plein écran (sans API Fullscreen, Échap
  // n'est pas intercepté par le navigateur).
  useEffect(() => {
    if (!pleinEcran) return undefined
    const echap = (e) => {
      if (e.key === 'Escape') setPleinEcran(false)
    }
    window.document.addEventListener('keydown', echap)
    return () => window.document.removeEventListener('keydown', echap)
  }, [pleinEcran])

  /** Bascule plein écran : API native quand disponible (l'écouteur
   * fullscreenchange remet l'état à zéro à la sortie), sinon calque fixe. */
  const basculerPleinEcran = useCallback(async () => {
    const noeud = conteneurRef.current
    if (!noeud) return
    const docDom = window.document
    try {
      if (docDom.fullscreenElement) {
        await docDom.exitFullscreen()
        return
      }
      if (noeud.requestFullscreen) {
        await noeud.requestFullscreen()
        setPleinEcran(true) // calque désactivé dès le fullscreenchange
        return
      }
    } catch {
      /* refusé (ex. permissions) : on retombe sur le calque */
    }
    setRepliUtilise(true)
    setPleinEcran((v) => !v)
  }, [])

  const telecharger = (dataUrl, nom, texte) => {
    const docDom = window.document
    const lien = docDom.createElement('a')
    lien.href = texte ? URL.createObjectURL(new Blob([texte], { type: 'text/plain;charset=utf-8' })) : dataUrl
    lien.download = nom
    docDom.body.appendChild(lien)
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

  const racine = pleinEcran
    ? 'fixed inset-0 z-[95] flex flex-col bg-slate-900'
    : 'flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50'

  return (
    <div ref={conteneurRef} className={racine} aria-label={`Aperçu de ${document.titre}`}>
      {/* Barre d'outils : nom, taille, plein écran, téléchargement */}
      <div
        className={`flex shrink-0 items-center justify-between gap-3 border-b px-4 py-2 ${
          pleinEcran ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-white'
        }`}
      >
        <p className={`min-w-0 flex-1 truncate text-xs font-medium ${pleinEcran ? 'text-slate-200' : 'text-slate-600'}`}>
          {contenu.nom}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <span className={`hidden text-xs sm:block ${pleinEcran ? 'text-slate-400' : 'text-slate-400'}`}>{formatTaille(contenu.tailleOctets)}</span>
          <Bouton
            variante={pleinEcran ? 'secondaire' : 'secondaire'}
            taille="sm"
            onClick={basculerPleinEcran}
            aria-label={pleinEcran ? 'Quitter le plein écran' : 'Afficher en plein écran'}
            title={pleinEcran ? 'Quitter le plein écran (Échap)' : 'Afficher en plein écran'}
          >
            {pleinEcran ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{pleinEcran ? 'Quitter le plein écran' : 'Plein écran'}</span>
          </Bouton>
          <Bouton variante="secondaire" taille="sm" onClick={() => telecharger(contenu.dataUrl, contenu.nom, contenu.texte)}>
            <Download className="h-4 w-4" />
            <span className="hidden sm:inline">Télécharger</span>
            <span className="sr-only sm:hidden">Télécharger</span>
          </Bouton>
        </div>
      </div>

      {/* Zone de rendu : remplit l'espace restant, y compris en plein écran */}
      {estPdf && (
        <iframe
          src={contenu.dataUrl}
          title={`Aperçu PDF de ${document.titre}`}
          className={`w-full bg-white ${pleinEcran ? 'min-h-0 flex-1' : 'h-[28rem] sm:h-[32rem]'}`}
        />
      )}
      {estImage && (
        <div className={`flex justify-center overflow-auto p-4 ${pleinEcran ? 'min-h-0 flex-1' : ''}`}>
          <img
            src={contenu.dataUrl}
            alt={`Aperçu de ${document.titre}`}
            className={pleinEcran ? 'max-h-full max-w-full rounded-lg object-contain' : 'max-h-[30rem] rounded-lg border border-slate-200 bg-white object-contain'}
          />
        </div>
      )}
      {!estPdf && !estImage && contenu.texte != null && (
        <pre
          className={`defilement-discret whitespace-pre-wrap overflow-auto bg-white p-5 text-sm leading-relaxed text-slate-700 ${
            pleinEcran ? 'min-h-0 flex-1' : 'max-h-[28rem]'
          }`}
        >
          {contenu.texte}
        </pre>
      )}
      {!estPdf && !estImage && contenu.texte == null && (
        <div className="flex h-72 items-center justify-center px-6 text-center text-sm text-slate-600">
          Type de fichier non prévisualisable. Utilisez le bouton « Télécharger ».
        </div>
      )}

      {/* Repli plein écran : bouton de sortie flottant uniquement pour les
          navigateurs sans API Fullscreen (iOS Safari n'expose pas d'interface
          de sortie) — en natif, la barre d'outils et la touche Échap suffisent */}
      {pleinEcran && repliUtilise && (
        <button
          type="button"
          onClick={() => setPleinEcran(false)}
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-900/70 text-white transition-colors hover:bg-slate-900"
          aria-label="Quitter le plein écran"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
