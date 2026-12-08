/** Modales et dialogues de confirmation. */

import { useEffect } from 'react'
import { X, AlertTriangle } from 'lucide-react'
import { Bouton } from './ui'

export function Modale({ ouvert, surFermer, titre, children, taille = 'md' }) {
  useEffect(() => {
    if (!ouvert) return undefined
    const echap = (e) => {
      if (e.key === 'Escape') surFermer()
    }
    document.addEventListener('keydown', echap)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', echap)
      document.body.style.overflow = ''
    }
  }, [ouvert, surFermer])

  if (!ouvert) return null
  const tailles = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={titre}>
      <button type="button" className="animer-fondu absolute inset-0 cursor-default" aria-label="Fermer" onClick={surFermer} />
      <div
        className={`animer-modale relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-survol sm:rounded-2xl ${tailles[taille]}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Poignée de la feuille inférieure (mobile uniquement) */}
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300 sm:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-base font-semibold text-slate-900">{titre}</h2>
          <button type="button" onClick={surFermer} className="-m-1 rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600" aria-label="Fermer la fenêtre">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto defilement-discret px-5 py-4">{children}</div>
      </div>
    </div>
  )
}

export function DialogueConfirmation({ ouvert, surFermer, surConfirmer, titre, message, libelleConfirmation = 'Confirmer', libelleAnnulation = 'Annuler', variante = 'primaire', chargement = false }) {
  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre={titre} taille="sm">
      <div className="flex gap-3">
        <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${variante === 'danger' ? 'bg-red-50 text-red-600' : 'bg-brand-50 text-brand-700'}`}>
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="text-sm leading-relaxed text-slate-600">{message}</div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>
          {libelleAnnulation}
        </Bouton>
        <Bouton variante={variante === 'danger' ? 'danger' : 'primaire'} onClick={surConfirmer} chargement={chargement}>
          {libelleConfirmation}
        </Bouton>
      </div>
    </Modale>
  )
}
