/** Recherche multicritère : plein texte insensible aux accents et à la casse,
 * filtres combinables (type, département, filière, promotion, module, année,
 * auteur) et tri par pertinence ou par date. L’état est porté par l’URL. */

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, Inbox, X } from 'lucide-react'
import { apiReferentiels } from '../../api/referentiels'
import { apiDocuments } from '../../api/documents'
import { Bouton, EnTetePage, Puce, EtatVide, EtatErreur, Squelette, Champ, Entree, Liste } from '../../components/common/ui'
import { DocumentCard } from '../../components/documents/DocumentCard'
import { useDebounce } from '../../hooks/useDebounce'
import { ANNEES_ACADEMIQUES } from '../../utils/formats'

const TAILLE_PAGE = 9

export default function Recherche() {
  const [parametres, setParametres] = useSearchParams()
  const q = parametres.get('q') || ''
  const type = parametres.get('type') || ''
  const departement = parametres.get('departement') || ''
  const filiere = parametres.get('filiere') || ''
  const promotion = parametres.get('promotion') || ''
  const moduleRecherche = parametres.get('module') || ''
  const annee = parametres.get('annee') || ''
  const auteur = parametres.get('auteur') || ''
  const tri = parametres.get('tri') || ''

  const [saisie, setSaisie] = useState(q)
  const saisieDifferee = useDebounce(saisie, 300)
  const [types, setTypes] = useState([])
  const [departements, setDepartements] = useState([])
  const [filieres, setFilieres] = useState([])
  const [promotions, setPromotions] = useState([])
  const [modules, setModules] = useState([])
  const [panneauOuvert, setPanneauOuvert] = useState(false)
  const [documents, setDocuments] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [chargementListe, setChargementListe] = useState(true)
  const [chargementSuite, setChargementSuite] = useState(false)
  const [erreurListe, setErreurListe] = useState(null)

  // Synchronisation de la saisie vers l’URL (avec temporisation)
  useEffect(() => {
    const suivant = new URLSearchParams(parametres)
    if (saisieDifferee.trim()) suivant.set('q', saisieDifferee.trim())
    else suivant.delete('q')
    if (suivant.toString() !== parametres.toString()) setParametres(suivant, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saisieDifferee])

  // La saisie suit l’URL si elle est modifiée de l’extérieur (ex. recherche globale)
  useEffect(() => {
    setSaisie(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    apiReferentiels.typesDocuments().then((r) => setTypes(r.results)).catch(() => {})
    apiReferentiels.departements().then((r) => setDepartements(r.results)).catch(() => {})
    apiReferentiels.filieres().then((r) => setFilieres(r.results)).catch(() => {})
  }, [])

  useEffect(() => {
    if (!departement) {
      setFilieres((f) => f)
      return undefined
    }
    apiReferentiels.filieres(departement).then((r) => setFilieres(r.results)).catch(() => {})
    return undefined
  }, [departement])

  useEffect(() => {
    setPromotions([])
    if (!filiere) return undefined
    apiReferentiels.promotions(filiere).then((r) => setPromotions(r.results)).catch(() => {})
    apiReferentiels.modules(filiere).then((r) => setModules(r.results)).catch(() => {})
    return undefined
  }, [filiere])

  const majParametre = (cle, valeur) => {
    const suivant = new URLSearchParams(parametres)
    if (valeur) suivant.set(cle, valeur)
    else suivant.delete(cle)
    if (['departement', 'filiere', 'promotion', 'module'].includes(cle)) {
      const ordre = ['departement', 'filiere', 'promotion', 'module']
      const index = ordre.indexOf(cle)
      ordre.slice(index + 1).forEach((k) => suivant.delete(k))
    }
    setParametres(suivant)
  }

  const criteresActifs = useMemo(
    () => [type, departement, filiere, promotion, moduleRecherche, annee, auteur].filter(Boolean).length,
    [type, departement, filiere, promotion, moduleRecherche, annee, auteur]
  )

  const charger = useCallback(
    (numPage, remplacer = false) => {
      const params = { page: numPage, pageSize: TAILLE_PAGE }
      if (q) params.q = q
      if (type) params.type = type
      if (departement) params.departement = departement
      if (filiere) params.filiere = filiere
      if (promotion) params.promotion = promotion
      if (moduleRecherche) params.module = moduleRecherche
      if (annee) params.annee = annee
      if (auteur) params.auteur = auteur
      if (tri) params.tri = tri
      if (remplacer) setChargementListe(true)
      else setChargementSuite(true)
      return apiDocuments
        .liste(params)
        .then((r) => {
          setDocuments((precedent) => (remplacer ? r.results : [...precedent, ...r.results]))
          setTotal(r.count)
          setPage(numPage)
          setErreurListe(null)
        })
        .catch((e) => setErreurListe(e?.response?.data?.detail || 'La recherche a échoué.'))
        .finally(() => {
          setChargementListe(false)
          setChargementSuite(false)
        })
    },
    [q, type, departement, filiere, promotion, moduleRecherche, annee, auteur, tri]
  )

  useEffect(() => {
    charger(1, true)
  }, [charger])

  const reinitialiser = () => {
    setParametres(new URLSearchParams())
    setSaisie('')
  }

  return (
    <div>
      <EnTetePage
        titre="Recherche"
        description="Recherche plein texte insensible aux accents et à la casse, combinable avec des filtres précis."
        actions={
          <Bouton variante="secondaire" onClick={() => setPanneauOuvert((o) => !o)} className="lg:hidden">
            <SlidersHorizontal className="h-4 w-4" />
            Filtres{criteresActifs > 0 ? ` (${criteresActifs})` : ''}
          </Bouton>
        }
      />

      {/* Barre de recherche principale */}
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          autoFocus
          value={saisie}
          onChange={(e) => setSaisie(e.target.value)}
          placeholder="Rechercher : titre, description, module, type, auteur…"
          className="w-full rounded-xl border border-slate-300 bg-white py-3.5 pl-12 pr-12 text-base text-slate-800 placeholder:text-slate-400 shadow-carte transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          aria-label="Recherche plein texte"
        />
        {saisie && (
          <button
            type="button"
            onClick={() => setSaisie('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
            aria-label="Effacer la recherche"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Panneau de filtres */}
      <div className={`${panneauOuvert ? 'block' : 'hidden'} mb-4 rounded-xl border border-slate-200 bg-white p-4 shadow-carte lg:block`}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Champ label="Type de document">
            <Liste value={type} onChange={(e) => majParametre('type', e.target.value)} aria-label="Filtre par type">
              <option value="">Tous les types</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}
            </Liste>
          </Champ>
          <Champ label="Département">
            <Liste value={departement} onChange={(e) => majParametre('departement', e.target.value)} aria-label="Filtre par département">
              <option value="">Tous les départements</option>
              <option value="TC">Tronc commun (CP)</option>
              {departements.map((d) => (
                <option key={d.id} value={d.id}>{d.code}</option>
              ))}
            </Liste>
          </Champ>
          <Champ label="Filière">
            <Liste value={filiere} onChange={(e) => majParametre('filiere', e.target.value)} aria-label="Filtre par filière">
              <option value="">Toutes les filières</option>
              {filieres.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </Liste>
          </Champ>
          <Champ label="Promotion">
            <Liste value={promotion} onChange={(e) => majParametre('promotion', e.target.value)} aria-label="Filtre par promotion" disabled={!filiere}>
              <option value="">{filiere ? 'Toutes les promotions' : 'Choisissez une filière'}</option>
              {promotions.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
            </Liste>
          </Champ>
          <Champ label="Module">
            <Liste value={moduleRecherche} onChange={(e) => majParametre('module', e.target.value)} aria-label="Filtre par module" disabled={!filiere}>
              <option value="">{filiere ? 'Tous les modules' : 'Choisissez une filière'}</option>
              {modules.map((m) => <option key={m.id} value={m.id}>{m.intitule}</option>)}
            </Liste>
          </Champ>
          <Champ label="Année académique">
            <Liste value={annee} onChange={(e) => majParametre('annee', e.target.value)} aria-label="Filtre par année académique">
              <option value="">Toutes les années</option>
              {ANNEES_ACADEMIQUES.map((a) => <option key={a} value={a}>{a}</option>)}
            </Liste>
          </Champ>
          <Champ label="Auteur (matricule)" aide="Ex. : ENS-0042">
            <Entree value={auteur} onChange={(e) => majParametre('auteur', e.target.value || null)} placeholder="Matricule exact" aria-label="Filtre par auteur" />
          </Champ>
          <Champ label="Trier par">
            <Liste value={tri} onChange={(e) => majParametre('tri', e.target.value)} aria-label="Ordre des résultats">
              <option value="">Pertinence (ou date si sans mots-clés)</option>
              <option value="date">Plus récents d’abord</option>
              <option value="date_asc">Plus anciens d’abord</option>
              <option value="titre">Titre (A → Z)</option>
            </Liste>
          </Champ>
        </div>
        {criteresActifs > 0 && (
          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <p className="text-[13px] text-slate-500">{criteresActifs} critère{criteresActifs === 1 ? '' : 's'} actif{criteresActifs === 1 ? '' : 's'}</p>
            <Puce onClick={reinitialiser}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Réinitialiser les filtres
            </Puce>
          </div>
        )}
      </div>

      <p className="mb-4 text-sm text-slate-500" role="status">
        {chargementListe ? 'Recherche en cours…' : `${total} résultat${total === 1 ? '' : 's'}${q ? ` pour « ${q} »` : ''}`}
      </p>

      {chargementListe ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <Squelette key={i} className="h-44" />)}
        </div>
      ) : erreurListe ? (
        <EtatErreur message={erreurListe} surReessayer={() => charger(1, true)} />
      ) : documents.length === 0 ? (
        <EtatVide
          icone={Inbox}
          titre="Aucun résultat"
          description="Aucun document accessible ne correspond à ces critères. Vérifiez l’orthographe (les accents sont ignorés), retirez un filtre ou élargissez la recherche."
          action={
            criteresActifs > 0 || q ? (
              <Bouton variante="secondaire" onClick={reinitialiser}>Réinitialiser la recherche</Bouton>
            ) : null
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {documents.map((d) => <DocumentCard key={d.id} document={d} surlignage={q} />)}
          </div>
          {page < Math.ceil(total / TAILLE_PAGE) && (
            <div className="mt-5 flex justify-center">
              <Bouton variante="secondaire" chargement={chargementSuite} onClick={() => charger(page + 1)}>
                Charger plus de résultats
              </Bouton>
            </div>
          )}
        </>
      )}
    </div>
  )
}
