/** Notifications toast : retours d’actions (succès, erreur, information). */

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react'

const ContexteToast = createContext(null)
let compteur = 0

const STYLES = {
  succes: { icone: CheckCircle2, classe: 'border-emerald-200 text-emerald-800', iconeClasse: 'text-emerald-600' },
  erreur: { icone: AlertTriangle, classe: 'border-red-200 text-red-800', iconeClasse: 'text-red-600' },
  info: { icone: Info, classe: 'border-sky-200 text-sky-800', iconeClasse: 'text-sky-600' },
}

export function FournisseurToast({ children }) {
  const [toasts, setToasts] = useState([])

  const supprimer = useCallback((id) => {
    setToasts((liste) => liste.filter((t) => t.id !== id))
  }, [])

  const ajouter = useCallback(
    (type, message, titre) => {
      const id = ++compteur
      setToasts((liste) => [...liste, { id, type, message, titre }])
      window.setTimeout(() => {
        setToasts((liste) => liste.filter((t) => t.id !== id))
      }, 5000)
    },
    []
  )

  const valeur = useMemo(
    () => ({
      succes: (message, titre) => ajouter('succes', message, titre),
      erreur: (message, titre) => ajouter('erreur', message, titre),
      info: (message, titre) => ajouter('info', message, titre),
    }),
    [ajouter]
  )

  return (
    <ContexteToast.Provider value={valeur}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
        {toasts.map((t) => {
          const style = STYLES[t.type] || STYLES.info
          const Icone = style.icone
          return (
            <div key={t.id} className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-white p-3.5 shadow-carte ${style.classe}`}>
              <Icone className={`mt-0.5 h-5 w-5 shrink-0 ${style.iconeClasse}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                {t.titre && <p className="text-sm font-semibold">{t.titre}</p>}
                <p className="text-sm leading-snug text-slate-600">{t.message}</p>
              </div>
              <button
                type="button"
                onClick={() => supprimer(t.id)}
                className="rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                aria-label="Fermer la notification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ContexteToast.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ContexteToast)
  if (!ctx) throw new Error('useToast doit être utilisé à l’intérieur de FournisseurToast.')
  return ctx
}
