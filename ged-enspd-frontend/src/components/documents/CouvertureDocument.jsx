/** Couverture d'un document : à la place de la simple icône, chaque document
 * est présenté par une miniature « page de couverture » — bandeau coloré par
 * type, titre réel, auteur, promotion et année académique, comme la première
 * page d'un polycopié. Purement décoratif (aria-hidden) : le titre complet
 * reste affiché à côté dans les listes. */

const COULEURS_TYPE = {
  COURS: 'bg-brand-800',
  FICHE_TD: 'bg-sky-700',
  ANNALE: 'bg-amber-600',
  TP: 'bg-violet-700',
  RAPPORT: 'bg-emerald-700',
  EDT: 'bg-rose-700',
  RELEVE: 'bg-red-800',
  FORMULAIRE: 'bg-slate-600',
}

export function CouvertureDocument({ document, compacte = false, className = '' }) {
  const bandeau = COULEURS_TYPE[document.type?.code] || 'bg-brand-800'
  // compacte : vignette des lignes de liste (48 px) ; sinon vignette des cartes (64 px)
  const tailles = compacte
    ? { institution: 'text-[4.5px]', titre: 'text-[6px]', meta: 'text-[4.5px]', corps: 'text-[4.5px]' }
    : { institution: 'text-[5.5px]', titre: 'text-[7.5px]', meta: 'text-[5.5px]', corps: 'text-[5px]' }

  return (
    <span
      className={`relative flex aspect-[3/4] shrink-0 select-none flex-col overflow-hidden rounded-[3px] border border-slate-200 bg-white shadow-carte ${className}`}
      aria-hidden="true"
    >
      <span className={`h-[6.5%] min-h-[3px] w-full ${bandeau}`} />
      <span className="flex min-h-0 flex-1 flex-col px-[9%] pt-[7%]">
        <span className={`font-semibold uppercase tracking-[0.14em] text-slate-400 ${tailles.institution}`}>ENSPD · LA RUCHE</span>
        <span className={`mt-[5%] line-clamp-3 font-serif font-semibold leading-[1.3] text-slate-800 ${tailles.titre}`}>
          {document.titre}
        </span>
        {document.description && (
          <span className={`mt-[5%] line-clamp-2 leading-[1.35] text-slate-400 ${tailles.corps}`}>{document.description}</span>
        )}
        <span className="mt-auto pb-[8%]">
          <span className={`block truncate font-medium text-slate-600 ${tailles.meta}`}>{document.auteur?.nomComplet || '—'}</span>
          <span className={`block truncate text-slate-400 ${tailles.meta}`}>
            {document.promotion?.code || document.filiere?.code || '—'} · {document.anneeAcademique}
          </span>
        </span>
      </span>
    </span>
  )
}
