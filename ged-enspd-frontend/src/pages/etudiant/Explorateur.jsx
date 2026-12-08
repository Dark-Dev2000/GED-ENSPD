/** Explorateur — page d’accueil connectée : navigation département → filière →
 * promotion → module avec compteurs de documents, filtres rapides par type,
 * section « Pour vous » et chargement progressif de la liste. */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, Archive, Plus, LayoutGrid, Inbox, AlertCircle } from 'lucide-react'
import { apiReferentiels } from '../../api/referentiels'
import { apiDocuments } from '../../api/documents'
import { useAuth } from '../../context/AuthContext'
import { Carte, Bouton, EnTetePage, Puce, EtatVide, EtatErreur, Squelette, Chargement } from '../../components/common/ui'
import { DocumentCard } from '../../components/documents/DocumentCard'
import { peutDeposer } from '../../utils/roles'

const TAILLE_PAGE = 9

function CarteNiveau({ entite, surOuvrir, afficherChevron = true }) {
  return (
    <button
      type="button"
      onClick={() => surOuvrir(entite)}
      className="group flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-carte transition-all duration-150 hover:border-brand-300 hover:shadow-survol"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-xs font-bold text-brand-800">
        {entite.code}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-slate-800">{entite.nom}</span>
        <span className="mt-0.5 block text-xs text-slate-500">
          {entite.nbDocuments} document{entite.nbDocuments === 1 ? '' : 's'}
        </span>
      </span>
      {afficherChevron && (
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden="true" />
      )}
    </button>
  )
}

/** Documents récents correspondant à la filière et à la promotion de l’utilisateur. */
function SectionPourVous({ filiereCode, active }) {
  const [documents, setDocuments] = useState(null)
  const [charge, setCharge] = useState(false)

  useEffect(() => {
    if (!active) return undefined
    apiDocuments
      .liste({ scope: 'pourvous', pageSize: 4, tri: 'date' })
      .then((r) => setDocuments(r.results))
      .catch(() => setDocuments([]))
      .finally(() => setCharge(true))
    return undefined
  }, [active])

  if (!active) return null
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">
          Pour vous{filiereCode ? ` — ${filiereCode}` : ''}
        </h2>
        <Link to="/recherche" className="text-[13px] font-medium text-brand-700 underline-offset-4 hover:underline">
          Recherche avancée
        </Link>
      </div>
      {!charge ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <Squelette key={i} className="h-40" />)}
        </div>
      ) : documents?.length ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {documents.map((d) => <DocumentCard key={d.id} document={d} />)}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-5 text-sm text-slate-500">
          Aucun document récent pour votre filière pour le moment — les nouveautés apparaîtront ici.
        </p>
      )}
    </section>
  )
}

export default function Explorateur() {
  const { utilisateur } = useAuth()
  const [parametres, setParametres] = useSearchParams()
  const departement = parametres.get('departement')
  const filiere = parametres.get('filiere')
  const promotion = parametres.get('promotion')
  const filtreModule = parametres.get('module')
  const type = parametres.get('type')

  const [documents, setDocuments] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [chargementListe, setChargementListe] = useState(true)
  const [chargementSuite, setChargementSuite] = useState(false)
  const [erreurListe, setErreurListe] = useState(null)
  const [types, setTypes] = useState([])
  const [sousNiveau, setSousNiveau] = useState(null)
  const [entitesNiveau, setEntitesNiveau] = useState([])
  // Noms mémorisés pendant la navigation pour un fil d’Ariane précis
  const [chemin, setChemin] = useState({})
  const sentinelle = useRef(null)

  const filtresActifs = Boolean(departement || filiere || promotion || filtreModule || type)

  useEffect(() => {
    apiReferentiels.typesDocuments().then((r) => setTypes(r.results)).catch(() => {})
  }, [])

  // Compteurs du niveau courant
  useEffect(() => {
    apiReferentiels
      .compteursExplorateur({ departement, filiere, promotion })
      .then((r) => {
        setSousNiveau(r.niveau)
        setEntitesNiveau(r.entites)
      })
      .catch(() => {
        setSousNiveau(null)
        setEntitesNiveau([])
      })
  }, [departement, filiere, promotion])

  const charger = useCallback(
    (numPage, remplacer = false) => {
      const params = { page: numPage, pageSize: TAILLE_PAGE, tri: 'date' }
      if (departement) params.departement = departement
      if (filiere) params.filiere = filiere
      if (promotion) params.promotion = promotion
      if (filtreModule) params.module = filtreModule
      if (type) params.type = type
      if (remplacer) setChargementListe(true)
      else setChargementSuite(true)
      return apiDocuments
        .liste(params)
        .then((r) => {
          setDocuments((precedent) => {
            if (remplacer) return r.results
            // Scroll infini : on n'ajoute que ce qui n'est pas déjà affiché —
            // un dépôt intervenant entre deux pages fait glisser le tri par
            // date et peut sinon présenter deux fois le même document.
            const presents = new Set(precedent.map((d) => d.id))
            return [...precedent, ...r.results.filter((d) => !presents.has(d.id))]
          })
          setTotal(r.count)
          setPage(numPage)
          setErreurListe(null)
        })
        .catch((e) => setErreurListe(e?.response?.data?.detail || 'Impossible de charger les documents.'))
        .finally(() => {
          setChargementListe(false)
          setChargementSuite(false)
        })
    },
    [departement, filiere, promotion, filtreModule, type]
  )

  useEffect(() => {
    charger(1, true)
  }, [charger])

  // Chargement progressif : à l’approche du bas de page
  useEffect(() => {
    const noeud = sentinelle.current
    if (!noeud) return undefined
    const observateur = new IntersectionObserver(
      (entrees) => {
        if (entrees[0].isIntersecting && !chargementSuite && !chargementListe && !erreurListe) {
          const limite = Math.ceil(total / TAILLE_PAGE)
          if (page < limite) charger(page + 1)
        }
      },
      { rootMargin: '300px' }
    )
    observateur.observe(noeud)
    return () => observateur.disconnect()
  }, [chargementSuite, chargementListe, erreurListe, page, total, charger])

  const majParametre = (cle, valeur) => {
    const suivant = new URLSearchParams(parametres)
    if (valeur == null) suivant.delete(cle)
    else suivant.set(cle, valeur)
    const ordre = ['departement', 'filiere', 'promotion', 'module']
    if (ordre.includes(cle)) {
      const index = ordre.indexOf(cle)
      ordre.slice(index + 1).forEach((k) => suivant.delete(k))
    }
    setParametres(suivant)
  }

  const descendre = (niveau, entite) => {
    setChemin((c) => ({ ...c, [niveau]: { id: String(entite.id), nom: entite.nom } }))
    majParametre(niveau, String(entite.id))
  }

  const nomDe = (niveau, secours) => {
    if (niveau === 'departement' && departement === 'TC') return 'Tronc commun (CP)'
    const entre = chemin[niveau]
    if (entre && String(entre.id) === String(parametres.get(niveau === 'module' ? 'module' : niveau))) return entre.nom
    return secours
  }

  if (!utilisateur) {
    return <Chargement texte="Chargement de la session…" />
  }

  const miettes = [
    { libelle: 'ENSPD', niveau: null },
    departement && { libelle: nomDe('departement', `Département ${departement}`), niveau: 'departement' },
    filiere && { libelle: nomDe('filiere', 'Filière'), niveau: 'filiere' },
    promotion && { libelle: nomDe('promotion', 'Promotion'), niveau: 'promotion' },
    filtreModule && { libelle: nomDe('module', 'Module'), niveau: 'module' },
  ].filter(Boolean)

  return (
    <div>
      <EnTetePage
        titre="Explorateur"
        description="Tous les documents de l’école, classés par département, filière et promotion."
        actions={
          <>
            <Link to="/archive">
              <Bouton variante="secondaire">
                <Archive className="h-4 w-4" />
                Archive
              </Bouton>
            </Link>
            {peutDeposer(utilisateur.role) && (
              <Link to="/depot">
                <Bouton>
                  <Plus className="h-4 w-4" />
                  Déposer un document
                </Bouton>
              </Link>
            )}
          </>
        }
      />

      <SectionPourVous filiereCode={utilisateur.filiere?.code} active={!filtresActifs && Boolean(utilisateur.filiere)} />

      {/* Filtres rapides par type de document */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Puce actif={!type} onClick={() => majParametre('type', null)}>
          <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
          Tous les types
        </Puce>
        {types.map((t) => (
          <Puce
            key={t.id}
            actif={String(type) === String(t.id)}
            onClick={() => majParametre('type', String(type) === String(t.id) ? null : String(t.id))}
          >
            {t.libelle}
          </Puce>
        ))}
      </div>

      {/* Fil d’Ariane */}
      <nav className="mb-4 flex flex-wrap items-center gap-1 text-[13px] text-slate-500" aria-label="Fil d’Ariane">
        {miettes.map((m, i) => (
          <span key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />}
            {i === miettes.length - 1 ? (
              <span className="font-medium text-slate-800">{m.libelle}</span>
            ) : (
              <button
                type="button"
                onClick={() => majParametre(m.niveau, null)}
                className="cursor-pointer transition-colors hover:text-brand-700"
              >
                {m.libelle}
              </button>
            )}
          </span>
        ))}
      </nav>

      {/* Niveau courant de la hiérarchie */}
      {sousNiveau && sousNiveau !== 'modules' && entitesNiveau.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            {sousNiveau === 'departements' ? 'Départements' : sousNiveau === 'filieres' ? 'Filières' : 'Promotions'}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {entitesNiveau.map((e) => (
              <CarteNiveau
                key={e.id}
                entite={e}
                afficherChevron={sousNiveau !== 'promotions'}
                surOuvrir={(entite) => {
                  if (sousNiveau === 'departements') descendre('departement', entite)
                  else if (sousNiveau === 'filieres') descendre('filiere', entite)
                  else descendre('promotion', entite)
                }}
              />
            ))}
          </div>
        </section>
      )}
      {sousNiveau === 'modules' && entitesNiveau.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Modules de la filière</h2>
          <div className="flex flex-wrap gap-2">
            <Puce actif={!filtreModule} onClick={() => majParametre('module', null)}>
              Tous les modules
            </Puce>
            {entitesNiveau.map((e) => (
              <Puce
                key={e.id}
                actif={String(filtreModule) === String(e.id)}
                onClick={() => majParametre('module', String(filtreModule) === String(e.id) ? null : String(e.id))}
              >
                {e.nom} ({e.nbDocuments})
              </Puce>
            ))}
          </div>
        </section>
      )}

      {/* Liste des documents */}
      <section>
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Documents <span className="font-normal text-slate-400">({total})</span>
        </h2>

        {chargementListe ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => <Squelette key={i} className="h-44" />)}
          </div>
        ) : erreurListe ? (
          <EtatErreur message={erreurListe} surReessayer={() => charger(1, true)} />
        ) : documents.length === 0 ? (
          <EtatVide
            icone={Inbox}
            titre="Aucun document ne correspond"
            description={
              filtresActifs
                ? 'Essayez d’élargir la sélection : retirez un filtre ou remontez d’un niveau.'
                : 'Les documents publiés apparaîtront ici. Vous pouvez en déposer un.'
            }
            action={
              peutDeposer(utilisateur.role) ? (
                <Link to="/depot">
                  <Bouton variante="secondaire">
                    <Plus className="h-4 w-4" />
                    Déposer un document
                  </Bouton>
                </Link>
              ) : null
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {documents.map((d) => <DocumentCard key={`${d.id}-${d.versionActuelle?.id || 0}`} document={d} />)}
            </div>
            <div ref={sentinelle} aria-hidden="true" />
            {page < Math.ceil(total / TAILLE_PAGE) && (
              <div className="mt-5 flex justify-center">
                <Bouton variante="secondaire" chargement={chargementSuite} onClick={() => charger(page + 1)}>
                  Charger plus de documents
                </Bouton>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
