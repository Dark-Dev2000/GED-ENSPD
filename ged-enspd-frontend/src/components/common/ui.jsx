/**
 * Bibliothèque de composants d’interface partagés.
 * Palette : bleu institutionnel #00355F + neutres slate. Aucun dégradé,
 * aucune ombre lumineuse : surfaces blanches, bordures fines, ombre discrète.
 */

import { Loader2 } from 'lucide-react'
import { forwardRef, useEffect, useRef, useState } from 'react'
import { LIBELLES_STATUT } from '../../utils/formats'
import { useLangue } from '../../context/LangueContext'

// ------------------------------------------------------------------ boutons

const STYLES_BOUTON = {
  primaire: 'bg-brand-800 text-white hover:bg-brand-900 active:bg-brand-950 disabled:bg-slate-200 disabled:text-slate-400',
  secondaire: 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-400 disabled:opacity-50',
  fantome: 'text-brand-700 hover:bg-brand-50 disabled:opacity-40',
  danger: 'bg-red-700 text-white hover:bg-red-800 disabled:bg-slate-200 disabled:text-slate-400',
  dangerFantome: 'text-red-700 hover:bg-red-50 disabled:opacity-40',
}
const TAILLES_BOUTON = {
  sm: 'h-8 gap-1.5 px-3 text-[13px]',
  md: 'h-10 gap-2 px-4 text-sm',
  lg: 'h-11 gap-2 px-5 text-sm',
}

export function Bouton({ variante = 'primaire', taille = 'md', chargement = false, className = '', children, ...props }) {
  return (
    <button
      type="button"
      disabled={chargement || props.disabled}
      className={`inline-flex cursor-pointer items-center justify-center rounded-lg font-medium transition-colors duration-150 disabled:cursor-not-allowed ${STYLES_BOUTON[variante]} ${TAILLES_BOUTON[taille]} ${className}`}
      {...props}
    >
      {chargement && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}

export function BoutonIcone({ className = '', children, label, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

// ------------------------------------------------------------------- badges

const STYLES_BADGE = {
  neutre: 'bg-slate-100 text-slate-700 border-slate-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
  succes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  attention: 'bg-amber-50 text-amber-800 border-amber-200',
  danger: 'bg-red-50 text-red-800 border-red-200',
  marque: 'bg-brand-50 text-brand-800 border-brand-200',
}

export function Badge({ variante = 'neutre', className = '', children }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STYLES_BADGE[variante]} ${className}`}>
      {children}
    </span>
  )
}

const STATUT_VERS_BADGE = {
  EN_ATTENTE: { variante: 'attention', couleurPoint: 'bg-amber-500' },
  VALIDE: { variante: 'succes', couleurPoint: 'bg-emerald-500' },
  REJETE: { variante: 'danger', couleurPoint: 'bg-red-500' },
  ARCHIVE: { variante: 'neutre', couleurPoint: 'bg-slate-400' },
  SUPPRIME: { variante: 'neutre', couleurPoint: 'bg-slate-300' },
}

export function BadgeStatut({ statut, className = '' }) {
  const conf = STATUT_VERS_BADGE[statut] || { variante: 'neutre', couleurPoint: 'bg-slate-400' }
  return (
    <Badge variante={conf.variante} className={className}>
      <span className={`h-1.5 w-1.5 rounded-full ${conf.couleurPoint}`} aria-hidden="true" />
      {LIBELLES_STATUT[statut] || statut}
    </Badge>
  )
}

export function BadgeVisibilite({ visibilite, className = '' }) {
  const conf = {
    PUBLIC: { variante: 'info', icone: null, libelle: 'Public' },
    FILIERE: { variante: 'marque', libelle: 'Filière' },
    PROMOTION: { variante: 'marque', libelle: 'Promotion' },
    DEPARTEMENT: { variante: 'marque', libelle: 'Département' },
    RESTREINT: { variante: 'danger', libelle: 'Restreint' },
  }[visibilite] || { variante: 'neutre', libelle: visibilite }
  return (
    <Badge variante={conf.variante} className={className}>
      {conf.libelle}
    </Badge>
  )
}

// -------------------------------------------------------------------- cartes

export function Carte({ className = '', children, ...props }) {
  return (
    <div className={`rounded-xl border border-slate-200 bg-white shadow-carte ${className}`} {...props}>
      {children}
    </div>
  )
}

// ------------------------------------------------------------------ avatars

const COULEURS_AVATAR = ['bg-brand-100 text-brand-800', 'bg-sky-100 text-sky-800', 'bg-emerald-100 text-emerald-800', 'bg-amber-100 text-amber-800', 'bg-violet-100 text-violet-800']

export function Avatar({ initiales = '?', className = '' }) {
  const couleur = COULEURS_AVATAR[(initiales.charCodeAt(0) + (initiales.charCodeAt(1) || 0)) % COULEURS_AVATAR.length]
  return (
    <span className={`inline-flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full text-xs font-semibold ${couleur} ${className}`} aria-hidden="true">
      {initiales}
    </span>
  )
}

// ------------------------------------------------------------------- champs

export function Champ({ label, erreur, aide, obligatoire = false, className = '', children, pour }) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <label htmlFor={pour} className="text-sm font-medium text-slate-700">
          {label} {obligatoire && <span className="text-red-600" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {aide && !erreur && <p className="text-xs text-slate-500">{aide}</p>}
      {erreur && <p className="text-xs font-medium text-red-700" role="alert">{erreur}</p>}
    </div>
  )
}

const CLASSE_SAISIE =
  // text-base sur mobile : iOS Safari zoome automatiquement sur un champ de
  // moins de 16 px — source principale d'une interface « qui bouge » sur
  // téléphone. Au-delà de sm, retour à la densité desktop.
  'w-full rounded-lg border bg-white px-3 py-2 text-base text-slate-800 placeholder:text-slate-400 transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:bg-slate-50 disabled:text-slate-400 sm:text-sm'

// NB : ces composants de saisie acceptent une ref (React.forwardRef) —
// react-hook-form `register()` attache une ref à l'élément DOM sous-jacent ;
// sans cela, les champs ne sont jamais enregistrés et le formulaire est cassé
// (valeurs toujours `undefined`, promotion jamais activée).

export const Entree = forwardRef(function Entree({ erreur = false, className = '', ...props }, ref) {
  return <input ref={ref} className={`${CLASSE_SAISIE} ${erreur ? 'border-red-300 focus:ring-red-500/30' : 'border-slate-300'} ${className}`} {...props} />
})

export const ZoneTexte = forwardRef(function ZoneTexte({ erreur = false, className = '', ...props }, ref) {
  return <textarea ref={ref} className={`${CLASSE_SAISIE} min-h-[6rem] resize-y ${erreur ? 'border-red-300' : 'border-slate-300'} ${className}`} {...props} />
})

export const Liste = forwardRef(function Liste({ erreur = false, className = '', children, ...props }, ref) {
  return (
    <select ref={ref} className={`${CLASSE_SAISIE} ${erreur ? 'border-red-300' : 'border-slate-300'} ${className}`} {...props}>
      {children}
    </select>
  )
})

export const CaseACocher = forwardRef(function CaseACocher({ label, className = '', ...props }, ref) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 ${className}`}>
      <input ref={ref} type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-500/30" {...props} />
      {label}
    </label>
  )
})

// ------------------------------------------------------------------ onglets

export function Onglets({ onglets, actif, surChangement, className = '' }) {
  return (
    <div className={`flex gap-1 overflow-x-auto border-b border-slate-200 ${className}`} role="tablist">
      {onglets.map((o) => {
        const selectionne = o.valeur === actif
        return (
          <button
            key={o.valeur}
            type="button"
            role="tab"
            aria-selected={selectionne}
            onClick={() => surChangement(o.valeur)}
            className={`-mb-px flex cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
              selectionne ? 'border-brand-700 text-brand-800' : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700'
            }`}
          >
            {o.libelle}
            {o.compteur != null && (
              <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${selectionne ? 'bg-brand-100 text-brand-800' : 'bg-slate-100 text-slate-500'}`}>
                {o.compteur}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

// --------------------------------------------------------- puces de filtre

export function Puce({ actif = false, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
        actif ? 'border-brand-700 bg-brand-800 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50'
      } ${className}`}
    >
      {children}
    </button>
  )
}

// ------------------------------------------------------------- états divers

export function Chargement({ className = 'h-64', texte }) {
  const { t } = useLangue()
  const libelle = texte || t('commun.chargement')
  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`} role="status" aria-label={libelle}>
      <Loader2 className="h-7 w-7 animate-spin text-brand-700" />
      <p className="text-sm text-slate-500">{libelle}</p>
    </div>
  )
}

export function Squelette({ className = '' }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200/70 ${className}`} aria-hidden="true" />
}

export function EtatVide({ icone: Icone, titre, description, action = null, className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center ${className}`}>
      {Icone && (
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <Icone className="h-6 w-6" aria-hidden="true" />
        </span>
      )}
      <div>
        <p className="text-sm font-semibold text-slate-700">{titre}</p>
        {description && <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function EtatErreur({ message, surReessayer }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center" role="alert">
      <AlerteIcone />
      <p className="max-w-md text-sm text-red-800">{message}</p>
      {surReessayer && (
        <Bouton variante="secondaire" onClick={surReessayer}>
          Réessayer
        </Bouton>
      )}
    </div>
  )
}

function AlerteIcone() {
  return (
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-red-600">
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M5 19h14a2 2 0 001.84-2.75L13.74 4a2 2 0 00-3.48 0L3.16 16.25A2 2 0 005 19z" />
      </svg>
    </span>
  )
}

export function EnTetePage({ titre, description, actions = null }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{titre}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

// ------------------------------------------------------------- menu déroulant

export function MenuDeroulant({ declencheur, children, aligne = 'droite', className = '' }) {
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!ouvert) return undefined
    const fermer = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOuvert(false)
    }
    const echap = (e) => {
      if (e.key === 'Escape') setOuvert(false)
    }
    document.addEventListener('mousedown', fermer)
    document.addEventListener('keydown', echap)
    return () => {
      document.removeEventListener('mousedown', fermer)
      document.removeEventListener('keydown', echap)
    }
  }, [ouvert])

  return (
    <div className={`relative ${className}`} ref={ref}>
      <div onClick={() => setOuvert((o) => !o)}>{declencheur}</div>
      {ouvert && (
        <div
          className={`absolute z-50 mt-2 min-w-52 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-survol ${
            aligne === 'droite' ? 'right-0' : 'left-0'
          }`}
          onClick={() => setOuvert(false)}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function ElementMenu({ className = '', children, ...props }) {
  return (
    <button
      type="button"
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}

// ------------------------------------------------------------------ tableaux

export function Tableau({ entetes, children, className = '' }) {
  // Sous 1024 px le tableau devient une liste de cartes empilées : chaque
  // cellule porte un intitulé via l'attribut data-label (voir index.css —
  // bloc « TABLEAUX SUR MOBILE »). Au-dessus, tableau classique.
  return (
    <div className={`rounded-xl defilement-discret lg:border lg:border-slate-200 lg:bg-white lg:shadow-carte lg:overflow-x-auto ${className}`}>
      <table className="tableau-reactif w-full min-w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50">
            {entetes.map((e) => (
              <th key={e} scope="col" className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {e}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="lg:divide-y lg:divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}
