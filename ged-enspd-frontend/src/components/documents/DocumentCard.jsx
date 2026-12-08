/** Carte d’un document, utilisée par l’explorateur, la recherche, « Pour vous » et l’archive. */

import { Link } from 'react-router-dom'
import { FileText, Eye, Lock, Layers, MessageCircle } from 'lucide-react'
import { BadgeStatut, BadgeVisibilite, Carte } from '../common/ui'
import { formatDate, formatTaille } from '../../utils/formats'

function IcôneType({ typeCode }) {
  const Icone = {
    COURS: FileText,
    FICHE_TD: FileText,
    ANNALE: FileText,
    TP: FileText,
    RAPPORT: FileText,
    EDT: FileText,
    RELEVE: Lock,
    FORMULAIRE: FileText,
  }[typeCode] || FileText
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
      <Icone className="h-5 w-5" aria-hidden="true" />
    </span>
  )
}

export function DocumentCard({ document, surlignage = null }) {
  const segments = (texte) => {
    if (!surlignage) return [{ texte, surligne: false }]
    const normalise = String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    const terme = String(surlignage).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
    if (!terme) return [{ texte, surligne: false }]
    const segs = []
    let curseur = 0
    let i = normalise.indexOf(terme)
    while (i !== -1) {
      if (i > curseur) segs.push({ texte: texte.slice(curseur, i), surligne: false })
      segs.push({ texte: texte.slice(i, i + terme.length), surligne: true })
      curseur = i + terme.length
      i = normalise.indexOf(terme, curseur)
    }
    if (curseur < texte.length) segs.push({ texte: texte.slice(curseur), surligne: false })
    return segs
  }

  const titreSegs = segments(document.titre)

  return (
    <Link to={`/documents/${document.id}`} className="block">
      <Carte className="flex h-full flex-col gap-3 p-4 transition-shadow duration-150 hover:shadow-survol">
        <div className="flex items-start gap-3">
          <IcôneType typeCode={document.type?.code} />
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
              {titreSegs.map((s, i) =>
                s.surligne ? (
                  <mark key={i} className="rounded-sm bg-amber-100 px-0.5 text-slate-900">{s.texte}</mark>
                ) : (
                  <span key={i}>{s.texte}</span>
                )
              )}
            </h3>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {document.type?.libelle}
              {document.module && ` — ${document.module.intitule}`}
            </p>
          </div>
        </div>

        {document.description && <p className="line-clamp-2 text-[13px] leading-relaxed text-slate-600">{document.description}</p>}

        <div className="mt-auto flex flex-wrap items-center gap-1.5">
          <BadgeStatut statut={document.statut} />
          <BadgeVisibilite visibilite={document.visibilite} />
          {document.promotion && (
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-600">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {document.promotion.code}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
          <span className="truncate">{document.auteur?.nomComplet}</span>
          <span className="flex shrink-0 items-center gap-2.5">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3 w-3" aria-hidden="true" />
              v{document.versionActuelle?.numeroVersion || 1}
            </span>
            {document.nbCommentaires > 0 && (
              <span className="inline-flex items-center gap-1">
                <MessageCircle className="h-3 w-3" aria-hidden="true" />
                {document.nbCommentaires}
              </span>
            )}
            <span>{document.versionActuelle ? formatTaille(document.versionActuelle.tailleOctets) : ''}</span>
            <span>{formatDate(document.dateDepot)}</span>
          </span>
        </div>
      </Carte>
    </Link>
  )
}
