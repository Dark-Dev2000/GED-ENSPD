/** Aperçu avant dépôt : affiche le contenu du fichier joint (import de
 * fichier ou capture du scanner) directement dans le formulaire, pour
 * contrôle avant soumission. Mêmes conventions que la Visionneuse de la
 * fiche document : PDF via <iframe> (rendu natif du navigateur), images via
 * <img>, texte brut lu localement, repli explicite pour les formats non
 * prévisualisables (docx, xlsx… : consultables sur la fiche après
 * publication). Le fichier ne quitte jamais le navigateur : l'aperçu utilise
 * une URL objet locale, révoquée au remplacement ou au démontage. */

import { useEffect, useState } from 'react'
import { FileWarning } from 'lucide-react'

const LIMITE_TEXTE_OCTETS = 200 * 1024 // au-delà : repli plutôt qu'une lecture locale inutile

/** Sorte d'aperçu exploitable pour un fichier : 'pdf', 'image', 'texte',
 * 'autre' (format non rendu localement) ou 'aucun'. Exporté pour les tests. */
export function typeApercu(fichier) {
  if (!fichier) return 'aucun'
  const nom = String(fichier.name || '')
  const type = String(fichier.type || '')
  if (type === 'application/pdf' || /\.pdf$/i.test(nom)) return 'pdf'
  if (type.startsWith('image/') || /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(nom)) return 'image'
  if (type.startsWith('text/') || /\.(txt|md|csv)$/i.test(nom)) return 'texte'
  return 'autre'
}

export function ApercuFichier({ fichier, hauteur = 'h-[24rem]' }) {
  const [urlObjet, setUrlObjet] = useState(null)
  const [texteLocal, setTexteLocal] = useState(null)
  const sorte = typeApercu(fichier)

  // URL objet locale : une par fichier, révoquée au remplacement / démontage
  useEffect(() => {
    if (!fichier || sorte === 'autre') return undefined
    const url = URL.createObjectURL(fichier)
    setUrlObjet(url)
    return () => {
      URL.revokeObjectURL(url)
      setUrlObjet(null)
    }
  }, [fichier, sorte])

  // Lecture locale du texte brut (.txt/.md/.csv), dans la limite raisonnable
  useEffect(() => {
    if (sorte !== 'texte' || !fichier || fichier.size > LIMITE_TEXTE_OCTETS) {
      setTexteLocal(null)
      return undefined
    }
    let vivant = true
    const lecteur = new FileReader()
    lecteur.onload = () => {
      if (vivant) setTexteLocal(String(lecteur.result || ''))
    }
    lecteur.readAsText(fichier)
    return () => {
      vivant = false
    }
  }, [fichier, sorte])

  if (!fichier) return null

  if (sorte === 'autre') {
    const m = /\.([a-z0-9]+)$/i.exec(fichier.name)
    const extension = m ? m[1].toUpperCase() : 'de ce format'
    return (
      <div className={`flex ${hauteur} flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center`}>
        <FileWarning className="h-8 w-8 text-slate-400" aria-hidden="true" />
        <p className="text-sm text-slate-600">
          Aperçu non disponible pour ce format (.{extension}) — le fichier sera consultable sur la fiche du document après
          publication. Vérifiez son nom et sa taille avant de soumettre.
        </p>
      </div>
    )
  }

  if (sorte === 'pdf') {
    return (
      <iframe
        src={urlObjet}
        title="Aperçu du document avant dépôt"
        className={`w-full ${hauteur} rounded-xl border border-slate-200 bg-white`}
      />
    )
  }

  if (sorte === 'image') {
    return (
      <div className={`flex ${hauteur} items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2`}>
        <img src={urlObjet} alt="Aperçu du document avant dépôt" className="max-h-full max-w-full rounded-lg object-contain" />
      </div>
    )
  }

  // Texte brut : affiché tel quel, comme sur la fiche document
  return (
    <pre className={`${hauteur} defilement-discret overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-4 text-sm leading-relaxed text-slate-700`}>
      {texteLocal == null ? 'Lecture du fichier…' : texteLocal}
    </pre>
  )
}
