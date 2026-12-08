/** Modification d'un document selon les règles du cahier des charges :
 *
 *  - Les métadonnées (type, titre, description, filière, promotion, module,
 *    année académique, visibilité) sont modifiables par l'auteur — ou par
 *    l'administration — sans faire repasser le document en validation.
 *  - Une nouvelle version ne peut être ajoutée que par l'auteur ; elle porte un
 *    commentaire obligatoire (historique) ; pour un étudiant ou un modérateur
 *    elle remet le document en attente de validation (la version validée
 *    précédente reste consultable entre-temps), tandis qu'un enseignant publie
 *    directement sans modération.
 *  - Ces règles sont appliquées côté serveur (endpoint contrôlé) ; l'interface
 *    n'affiche les actions que lorsque les droits renvoyés le permettent.
 *
 * Deux modales partagées par « Mes documents » et la page « Détail d'un document ». */

import { useEffect, useMemo, useState } from 'react'
import { Info } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { apiReferentiels } from '../../api/referentiels'
import { useToast } from '../../context/ToastContext'
import { Bouton, Champ, Entree, Liste, ZoneTexte } from '../common/ui'
import { Modale } from '../common/Modal'
import { extraireErreur } from '../../api/client'
import { ANNEES_ACADEMIQUES } from '../../utils/formats'

// ------------------------------------------------------------------ règles affichées

export function ReglesModification({ role }) {
  const phraseVersion =
    role === 'ENSEIGNANT'
      ? 'Vos publications restent directement visibles après chaque nouvelle version, sans passage en modération.'
      : 'Une nouvelle version remet le document en attente de validation ; la version validée précédente reste consultable entre-temps.'
  return (
    <div className="flex items-start gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2.5 text-[13px] leading-relaxed text-brand-900">
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        Modifier les métadonnées ne change pas le statut du document. {phraseVersion}
      </p>
    </div>
  )
}

// ------------------------------------------------------------------ nouvelle version

export function ModaleNouvelleVersion({ document, ouvert, surFermer, surSucces }) {
  const [fichier, setFichier] = useState(null)
  const [commentaire, setCommentaire] = useState('')
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState(null)
  const toast = useToast()

  // Le détail n'expose pas les extensions du type : on les charge du référentiel
  // pour pré-valider au dépôt la règle type×extension (elle reste contrôlée côté serveur).
  const [extensions, setExtensions] = useState(null)
  useEffect(() => {
    if (!ouvert) return undefined
    apiReferentiels
      .typesDocuments()
      .then((r) => {
        const type = r.results.find((t) => String(t.id) === String(document.type?.id))
        setExtensions(type?.extensions || null)
      })
      .catch(() => setExtensions(null))
    return undefined
  }, [ouvert, document.type?.id])

  const choisirFichier = (fichierChoisi) => {
    setErreur(null)
    if (!fichierChoisi) return
    if (extensions) {
      const m = /\.([a-z0-9]+)$/i.exec(fichierChoisi.name)
      const ext = m ? m[1].toLowerCase() : ''
      if (!extensions.includes(ext)) {
        setErreur(`Extension « .${ext} » non autorisée pour le type « ${document.type.libelle} ». Extensions acceptées : ${extensions.join(', ')}.`)
        return
      }
    }
    setFichier(fichierChoisi)
  }

  const soumettre = async () => {
    if (!fichier) {
      setErreur('Choisissez le nouveau fichier.')
      return
    }
    if (!commentaire.trim()) {
      setErreur('Le commentaire de version est obligatoire : il documente l’historique.')
      return
    }
    setChargement(true)
    setErreur(null)
    try {
      const donnees = new FormData()
      donnees.append('fichier', fichier)
      donnees.append('commentaire', commentaire.trim())
      await apiDocuments.ajouterVersion(document.id, donnees)
      toast.succes(
        document.auteur?.role === 'ENSEIGNANT'
          ? 'Nouvelle version publiée directement.'
          : 'Nouvelle version envoyée. Le document repasse en validation.'
      )
      surSucces()
    } catch (e) {
      const err = extraireErreur(e)
      setErreur(err.fichier || err.commentaire || err.general)
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre={`Nouvelle version — ${document.titre}`}>
      <div className="space-y-4">
        <ReglesModification role={document.auteur?.role} />
        <Champ
          label="Nouveau fichier"
          obligatoire
          erreur={erreur?.includes('fichier') || erreur?.includes('Extension') ? erreur : null}
          aide={extensions ? `Extensions acceptées pour ce type : ${extensions.join(', ')}.` : 'Le fichier remplace la version actuelle après validation.'}
        >
          <Entree
            type="file"
            onChange={(e) => choisirFichier(e.target.files?.[0] || null)}
            accept={extensions ? extensions.map((x) => `.${x}`).join(',') : undefined}
            aria-label="Choisir le nouveau fichier"
          />
        </Champ>
        <Champ label="Commentaire de version" obligatoire aide="Ex. : correction du chapitre 3, ajout des corrigés…">
          <ZoneTexte value={commentaire} onChange={(e) => setCommentaire(e.target.value)} placeholder="Décrivez ce qui change dans cette version…" />
        </Champ>
        {erreur && !(erreur.includes('fichier') || erreur.includes('Extension')) && (
          <p className="text-xs font-medium text-red-700" role="alert">{erreur}</p>
        )}
        <div className="flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
          <Bouton onClick={soumettre} chargement={chargement}>Envoyer la version</Bouton>
        </div>
      </div>
    </Modale>
  )
}

// ------------------------------------------------------------------ métadonnées

export function ModaleEditionDocument({ document, ouvert, surFermer, surSucces }) {
  const toast = useToast()
  const [titre, setTitre] = useState(document.titre)
  const [description, setDescription] = useState(document.description || '')
  const [typeId, setTypeId] = useState(String(document.type?.id || ''))
  const [filiereId, setFiliereId] = useState(String(document.filiere?.id || ''))
  const [promotionId, setPromotionId] = useState(document.promotion?.id ? String(document.promotion.id) : '')
  const [moduleId, setModuleId] = useState(document.module?.id ? String(document.module.id) : '')
  const [annee, setAnnee] = useState(document.anneeAcademique)
  const [visibilite, setVisibilite] = useState(document.visibilite)
  const [chargement, setChargement] = useState(false)
  const [erreurs, setErreurs] = useState({})

  // Référentiels : types, filières, puis promotions/modules de la filière choisie
  const [types, setTypes] = useState([])
  const [filieres, setFilieres] = useState([])
  const [promotions, setPromotions] = useState([])
  const [modules, setModules] = useState([])

  useEffect(() => {
    if (!ouvert) return undefined
    Promise.all([apiReferentiels.typesDocuments(), apiReferentiels.filieres()])
      .then(([t, f]) => {
        setTypes(t.results)
        setFilieres(f.results)
      })
      .catch(() => {})
    return undefined
  }, [ouvert])

  useEffect(() => {
    setPromotions([])
    setModules([])
    if (!filiereId) return undefined
    apiReferentiels.promotions(filiereId).then((r) => setPromotions(r.results)).catch(() => {})
    apiReferentiels.modules(filiereId).then((r) => setModules(r.results)).catch(() => {})
    return undefined
  }, [filiereId, ouvert])

  const typeChoisi = useMemo(() => types.find((t) => String(t.id) === typeId), [types, typeId])
  const visibiliteVerrouillee = typeChoisi?.visibiliteDefaut === 'RESTREINT'
  const optionsVisibilite = useMemo(() => {
    if (visibiliteVerrouillee) return [{ valeur: 'RESTREINT', libelle: 'Restreint — auteur et administration uniquement' }]
    return [
      { valeur: 'PUBLIC', libelle: 'Public — toute l’école connectée' },
      { valeur: 'DEPARTEMENT', libelle: 'Département — membres du département' },
      { valeur: 'FILIERE', libelle: 'Filière — membres de la filière' },
      { valeur: 'PROMOTION', libelle: 'Promotion — membres de la promotion' },
    ]
  }, [visibiliteVerrouillee])

  // Si le type devient sensible, la visibilité bascule sur RESTREINT (règle serveur)
  useEffect(() => {
    if (visibiliteVerrouillee) setVisibilite('RESTREINT')
    else if (visibilite === 'RESTREINT') setVisibilite('PUBLIC')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibiliteVerrouillee])

  const changerFiliere = (valeur) => {
    setFiliereId(valeur)
    setPromotionId('')
    setModuleId('')
  }

  const soumettre = async () => {
    setChargement(true)
    setErreurs({})
    try {
      await apiDocuments.majMetadonnees(document.id, {
        titre: titre.trim(),
        description: description.trim(),
        typeId,
        filiereId,
        promotionId: promotionId || null,
        moduleId: moduleId || null,
        anneeAcademique: annee,
        visibilite,
      })
      toast.succes('Métadonnées mises à jour.')
      surSucces()
    } catch (e) {
      const err = extraireErreur(e)
      setErreurs(err)
      if (err.general) toast.erreur(err.general)
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre="Modifier les métadonnées" taille="lg">
      <div className="space-y-4">
        <ReglesModification role={document.auteur?.role} />

        <Champ label="Titre" obligatoire erreur={erreurs.titre}>
          <Entree value={titre} onChange={(e) => setTitre(e.target.value)} />
        </Champ>

        <Champ label="Description" obligatoire erreur={erreurs.description} aide="Elle alimente la recherche plein texte.">
          <ZoneTexte value={description} onChange={(e) => setDescription(e.target.value)} />
        </Champ>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Champ label="Type de document" obligatoire erreur={erreurs.typeId}>
            <Liste value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              <option value="">Choisir un type…</option>
              {types.map((t) => <option key={t.id} value={t.id}>{t.libelle}</option>)}
            </Liste>
          </Champ>

          <Champ label="Filière" obligatoire erreur={erreurs.filiereId}>
            <Liste value={filiereId} onChange={(e) => changerFiliere(e.target.value)}>
              <option value="">Choisir une filière…</option>
              {filieres.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </Liste>
          </Champ>

          <Champ label="Promotion" erreur={erreurs.promotionId} aide="Optionnelle pour les documents généraux.">
            <Liste value={promotionId} onChange={(e) => setPromotionId(e.target.value)} disabled={!filiereId}>
              <option value="">Aucune promotion précise</option>
              {promotions.map((p) => <option key={p.id} value={p.id}>{p.code}</option>)}
            </Liste>
          </Champ>

          <Champ label="Module" erreur={erreurs.moduleId} aide="Facultatif pour les documents généraux (emplois du temps, formulaires…).">
            <Liste value={moduleId} onChange={(e) => setModuleId(e.target.value)} disabled={!filiereId}>
              <option value="">Aucun module précis</option>
              {modules.map((m) => <option key={m.id} value={m.id}>{m.intitule}</option>)}
            </Liste>
          </Champ>

          <Champ label="Année académique" obligatoire erreur={erreurs.anneeAcademique}>
            <Liste value={annee} onChange={(e) => setAnnee(e.target.value)}>
              {ANNEES_ACADEMIQUES.map((a) => <option key={a} value={a}>{a}</option>)}
            </Liste>
          </Champ>

          <Champ label="Visibilité" obligatoire erreur={erreurs.visibilite} aide={visibiliteVerrouillee ? 'Type sensible : visibilité restreinte imposée.' : 'Définit qui peut consulter le document.'}>
            <Liste value={visibilite} onChange={(e) => setVisibilite(e.target.value)} disabled={visibiliteVerrouillee}>
              {optionsVisibilite.map((o) => <option key={o.valeur} value={o.valeur}>{o.libelle}</option>)}
            </Liste>
          </Champ>
        </div>

        {erreurs.general && <p className="text-xs font-medium text-red-700" role="alert">{erreurs.general}</p>}

        <div className="flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
          <Bouton onClick={soumettre} chargement={chargement}>Enregistrer les modifications</Bouton>
        </div>
      </div>
    </Modale>
  )
}
