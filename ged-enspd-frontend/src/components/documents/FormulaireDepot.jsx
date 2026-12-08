/** Formulaire de dépôt et d’indexation (import de fichier, création directe
 * ou scan via la caméra du téléphone), avec validation React Hook Form + Zod.
 * Les règles serveur (extensions autorisées par type, plafond de 20 Mo,
 * visibilité selon le type) sont reprises côté client pour un retour immédiat,
 * puis revérifiées par l’API. */

import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Upload, FileText, X, Camera, Info, ScanText, Eye } from 'lucide-react'
import { apiReferentiels } from '../../api/referentiels'
import { apiDocuments } from '../../api/documents'
import { Bouton, Champ, Entree, Liste, ZoneTexte } from '../common/ui'
import { ApercuFichier } from './ApercuFichier'
import { extraireErreur } from '../../api/client'
import { ANNEES_ACADEMIQUES, AIDES_VISIBILITE, formatTaille } from '../../utils/formats'
import { PLAFOND_TAILLE_OCTETS } from '../../utils/roles'
import { nettoyerTexteOcr, resumeTexteOcr, decrireVolumeTexte } from '../../utils/ocr'

const schema = z.object({
  typeId: z.string().min(1, 'Sélectionnez le type de document.'),
  titre: z.string().min(3, 'Le titre doit contenir au moins 3 caractères.').max(180, 'Titre trop long.'),
  description: z.string().min(1, 'La description est obligatoire : elle alimente la recherche.').max(1200, 'Description trop longue.'),
  filiereId: z.string().min(1, 'Sélectionnez la filière.'),
  promotionId: z.string().min(1, 'Sélectionnez la promotion.'),
  moduleId: z.string().optional(),
  anneeAcademique: z.string().min(1, 'Sélectionnez l’année académique.'),
  visibilite: z.string().min(1, 'Sélectionnez la visibilité.'),
  commentaire: z.string().max(300, 'Commentaire trop long.').optional(),
  contenu: z.string().optional(),
})

export function FormulaireDepot({ mode = 'fichier', fichierInitial = null, origine = 'IMPORT', texteOcrInitial = '', surSucces, surAnnuler }) {
  const [fichier, setFichier] = useState(fichierInitial)
  const [erreursFichier, setErreursFichier] = useState([])
  const [types, setTypes] = useState([])
  const [departements, setDepartements] = useState([])
  const [filieres, setFilieres] = useState([])
  const [promotions, setPromotions] = useState([])
  const [modules, setModules] = useState([])
  const [envoi, setEnvoi] = useState(false)

  // Texte reconnu par l'OCR du scanner (s'il arrive avec la capture)
  const texteOcr = useMemo(() => nettoyerTexteOcr(texteOcrInitial), [texteOcrInitial])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { anneeAcademique: '2026-2027' },
  })

  const typeId = watch('typeId')
  const filiereId = watch('filiereId')
  const visibilite = watch('visibilite')
  // Suivi du contenu rédigé (création directe) pour l'aperçu en temps réel
  const titreRendu = watch('titre')
  const descriptionRendu = watch('description')
  const contenuRendu = watch('contenu')

  const typeChoisi = useMemo(() => types.find((t) => String(t.id) === String(typeId)), [types, typeId])

  useEffect(() => {
    Promise.all([apiReferentiels.typesDocuments(), apiReferentiels.departements(), apiReferentiels.filieres()])
      .then(([t, d, f]) => {
        setTypes(t.results)
        setDepartements(d.results)
        setFilieres(f.results)
      })
      .catch(() => setErreursFichier(['Impossible de charger les référentiels. Rechargez la page.']))
  }, [])

  const changementsDepartement = (e) => {
    const v = e.target.value
    setValue('filiereId', '')
    setValue('promotionId', '')
    setValue('moduleId', '')
    apiReferentiels.filieres(v || null).then((r) => setFilieres(r.results)).catch(() => setFilieres([]))
  }

  useEffect(() => {
    setPromotions([])
    setModules([])
    if (!filiereId) return undefined
    apiReferentiels.promotions(filiereId).then((r) => setPromotions(r.results)).catch(() => {})
    apiReferentiels.modules(filiereId).then((r) => setModules(r.results)).catch(() => {})
    return undefined
  }, [filiereId])

  // Visibilité par défaut selon le type choisi
  useEffect(() => {
    if (typeChoisi) setValue('visibilite', typeChoisi.visibiliteDefaut)
  }, [typeChoisi, setValue])

  // Préremplissage à partir du texte OCR du scan : la description alimente la
  // recherche plein texte (le contenu des scans y entre donc dans l'index),
  // le commentaire de version garde la trace de la reconnaissance.
  useEffect(() => {
    if (!texteOcr) return undefined
    if (!getValues('description')) setValue('description', resumeTexteOcr(texteOcr, 1000))
    if (!getValues('commentaire')) {
      setValue('commentaire', `Scan de document — texte reconnu par OCR (${decrireVolumeTexte(texteOcr)})`.slice(0, 300))
    }
    return undefined
  }, [texteOcr, getValues, setValue])

  const accepterFichier = (fichierChoisi) => {
    setErreursFichier([])
    if (!fichierChoisi) return
    if (typeChoisi) {
      const m = /\.([a-z0-9]+)$/i.exec(fichierChoisi.name)
      const ext = m ? m[1].toLowerCase() : ''
      if (!typeChoisi.extensions.includes(ext)) {
        setErreursFichier([`Extension « .${ext} » non autorisée pour le type « ${typeChoisi.libelle} ». Extensions acceptées : ${typeChoisi.extensions.join(', ')}.`])
        return
      }
    }
    if (fichierChoisi.size > PLAFOND_TAILLE_OCTETS) {
      setErreursFichier(['Le fichier dépasse le plafond de 20 Mo.'])
      return
    }
    setFichier(fichierChoisi)
    // Pré-remplissage du titre à partir du nom de fichier
    if (!getValues('titre')) {
      setValue('titre', fichierChoisi.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').slice(0, 150))
    }
  }

  const soumettre = async (valeurs) => {
    if (mode === 'fichier' && !fichier) {
      setErreursFichier(['Joignez un fichier avant de soumettre le dépôt.'])
      return
    }
    if (mode === 'texte' && !valeurs.contenu?.trim()) {
      setErreursFichier(['Rédigez le contenu du document avant de soumettre.'])
      return
    }
    setEnvoi(true)
    try {
      const donnees = new FormData()
      donnees.append('titre', valeurs.titre)
      donnees.append('description', valeurs.description)
      donnees.append('typeId', valeurs.typeId)
      donnees.append('filiereId', valeurs.filiereId)
      donnees.append('promotionId', valeurs.promotionId)
      if (valeurs.moduleId) donnees.append('moduleId', valeurs.moduleId)
      donnees.append('anneeAcademique', valeurs.anneeAcademique)
      donnees.append('visibilite', valeurs.visibilite)
      if (valeurs.commentaire) donnees.append('commentaire', valeurs.commentaire)
      if (mode === 'fichier' && fichier) {
        donnees.append('fichier', fichier)
        if (origine === 'SCAN') donnees.append('origine', 'SCAN')
      }
      if (mode === 'texte') {
        donnees.append('contenuTexte', valeurs.contenu?.trim() || '')
      }
      const document = await apiDocuments.deposer(donnees)
      surSucces(document)
    } catch (e) {
      const erreur = extraireErreur(e)
      const messages = []
      if (erreur.general) messages.push(erreur.general)
      Object.entries(erreur).forEach(([champ, message]) => {
        if (['titre', 'description', 'typeId', 'filiereId', 'promotionId', 'moduleId', 'anneeAcademique', 'visibilite'].includes(champ)) {
          messages.push(`${message}`)
        }
      })
      setErreursFichier(messages.length ? messages : ['Le dépôt a été refusé. Corrigez les champs signalés et réessayez.'])
    } finally {
      setEnvoi(false)
    }
  }

  const visibiliteVerrouillee = typeChoisi?.visibiliteDefaut === 'RESTREINT'
  const optionsVisibilite = useMemo(() => {
    const base = [
      { valeur: 'PUBLIC', libelle: 'Public — toute l’école connectée' },
      { valeur: 'DEPARTEMENT', libelle: 'Département — membres du département' },
      { valeur: 'FILIERE', libelle: 'Filière — membres de la filière' },
      { valeur: 'PROMOTION', libelle: 'Promotion — membres de la promotion' },
    ]
    if (visibiliteVerrouillee) return [{ valeur: 'RESTREINT', libelle: 'Restreint — auteur et administration uniquement' }]
    return base
  }, [visibiliteVerrouillee])

  return (
    <form onSubmit={handleSubmit(soumettre)} className="space-y-6">
      {/* Fichier ou contenu */}
      {mode === 'fichier' && (
        <div>
          {!fichier ? (
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                accepterFichier(e.dataTransfer.files?.[0])
              }}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 bg-white px-6 py-10 text-center transition-colors hover:border-brand-400 hover:bg-brand-50/40"
            >
              <Upload className="h-7 w-7 text-slate-400" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-700">Glissez un fichier ici, ou cliquez pour parcourir</span>
              <span className="text-xs text-slate-500">
                {typeChoisi ? `Extensions acceptées : ${typeChoisi.extensions.join(', ')} — plafond : 20 Mo` : 'Choisissez d’abord le type de document pour connaître les extensions acceptées'}
              </span>
              <input
                type="file"
                className="sr-only"
                onChange={(e) => accepterFichier(e.target.files?.[0])}
                accept={typeChoisi?.extensions.map((e2) => `.${e2}`).join(',')}
                aria-label="Choisir un fichier"
              />
            </label>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800">{fichier.name}</p>
                  <p className="text-xs text-slate-500">{formatTaille(fichier.size)}</p>
                </div>
              </div>
              <Bouton variante="fantome" taille="sm" onClick={() => setFichier(null)}>
                <X className="h-4 w-4" />
                Retirer
              </Bouton>
            </div>
          )}
          {erreursFichier.length > 0 && (
            <div className="mt-2 space-y-1" role="alert">
              {erreursFichier.map((m) => (
                <p key={m} className="text-xs font-medium text-red-700">{m}</p>
              ))}
            </div>
          )}
          {/* Aperçu avant dépôt : contrôle du contenu (import ou capture du scanner) */}
          {fichier && (
            <div className="mt-3">
              <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-slate-700">
                <Eye className="h-4 w-4 text-brand-700" aria-hidden="true" />
                Aperçu du document — vérifiez le contenu avant de soumettre
              </p>
              <ApercuFichier fichier={fichier} />
            </div>
          )}
        </div>
      )}

      {mode === 'texte' && (
        <Champ label="Contenu du document" obligatoire erreur={erreursFichier[0]} aide="Le contenu est stocké tel quel et prévisualisé dans la plateforme.">
          <ZoneTexte
            {...register('contenu')}
            className="min-h-[10rem]"
            placeholder="Rédigez ici le contenu du document (annonce détaillée, note, résumé de cours…)…"
          />
        </Champ>
      )}

      {/* Aperçu du rendu pour la création directe : le texte apparaît tel qu'il sera lu sur la fiche */}
      {mode === 'texte' && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="mb-3 flex items-center gap-1.5 text-[13px] font-semibold text-slate-700">
            <Eye className="h-4 w-4 text-brand-700" aria-hidden="true" />
            Aperçu du rendu — tel qu'il apparaîtra sur la fiche du document
          </p>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
            <h4 className="text-base font-semibold text-slate-900">{titreRendu?.trim() || 'Titre du document'}</h4>
            {descriptionRendu?.trim() && <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{descriptionRendu}</p>}
            {contenuRendu?.trim() ? (
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700">{contenuRendu}</pre>
            ) : (
              <p className="mt-3 text-sm italic text-slate-400">Le contenu rédigé apparaîtra ici en temps réel.</p>
            )}
          </div>
        </div>
      )}

      {/* Texte reconnu par l’OCR du scanner (consultable, modifiable via le scanner) */}
        {texteOcr && mode === 'fichier' && (
        <details className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-900">
          <summary className="flex cursor-pointer items-center gap-2 font-medium">
            <ScanText className="h-4 w-4 shrink-0" aria-hidden="true" />
            Texte reconnu par l’OCR — {decrireVolumeTexte(texteOcr)} ; la description a été préremplie avec.
          </summary>
          <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-emerald-900/80">
            {texteOcr}
          </pre>
        </details>
      )}

      {/* Métadonnées d’indexation */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Champ label="Type de document" obligatoire erreur={errors.typeId?.message} pour="typeId">
          <Liste id="typeId" {...register('typeId')} erreur={Boolean(errors.typeId)}>
            <option value="">Choisir un type…</option>
            {types.map((t) => (
              <option key={t.id} value={t.id}>{t.libelle}</option>
            ))}
          </Liste>
        </Champ>

        <Champ
          label="Titre"
          obligatoire
          erreur={errors.titre?.message}
          pour="titre"
        >
          <Entree id="titre" {...register('titre')} placeholder="Ex. : Polycopié — Algorithmique avancée" erreur={Boolean(errors.titre)} />
        </Champ>

        <Champ label="Département" aide="Permet de filtrer la liste des filières">
          <Liste onChange={changementsDepartement} aria-label="Département">
            <option value="">Tous les départements / tronc commun</option>
            {departements.map((d) => (
              <option key={d.id} value={d.id}>{d.code} — {d.nom}</option>
            ))}
            <option value="TC">Classes préparatoires (tronc commun)</option>
          </Liste>
        </Champ>

        <Champ label="Filière" obligatoire erreur={errors.filiereId?.message}>
          <Liste
            {...register('filiereId', {
              onChange: () => {
                setValue('promotionId', '')
                setValue('moduleId', '')
              },
            })}
            erreur={Boolean(errors.filiereId)}
          >
            <option value="">Choisir une filière…</option>
            {filieres.map((f) => (
              <option key={f.id} value={f.id}>{f.nom}</option>
            ))}
          </Liste>
        </Champ>

        <Champ label="Promotion" obligatoire erreur={errors.promotionId?.message}>
          <Liste {...register('promotionId')} erreur={Boolean(errors.promotionId)} disabled={!filiereId}>
            <option value="">Choisir une promotion…</option>
            {promotions.map((p) => (
              <option key={p.id} value={p.id}>{p.code}</option>
            ))}
          </Liste>
        </Champ>

        <Champ label="Module" aide="Facultatif pour les documents généraux (emplois du temps, formulaires…)">
          <Liste {...register('moduleId')} disabled={!filiereId}>
            <option value="">Aucun module précis</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>{m.intitule}</option>
            ))}
          </Liste>
        </Champ>

        <Champ label="Année académique" obligatoire erreur={errors.anneeAcademique?.message}>
          <Liste {...register('anneeAcademique')} erreur={Boolean(errors.anneeAcademique)}>
            {ANNEES_ACADEMIQUES.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </Liste>
        </Champ>

        <Champ
          label="Visibilité et ciblage de la diffusion"
          obligatoire
          erreur={errors.visibilite?.message}
          aide={visibilite ? AIDES_VISIBILITE[visibilite] : undefined}
        >
          <Liste {...register('visibilite')} erreur={Boolean(errors.visibilite)} disabled={visibiliteVerrouillee}>
            {optionsVisibilite.map((o) => (
              <option key={o.valeur} value={o.valeur}>{o.libelle}</option>
            ))}
          </Liste>
        </Champ>

        <Champ
          label="Description"
          obligatoire
          className="sm:col-span-2"
          erreur={errors.description?.message}
          aide="Elle alimente la recherche plein texte : décrivez le contenu et l’usage du document."
          pour="description"
        >
          <ZoneTexte
            id="description"
            {...register('description')}
            erreur={Boolean(errors.description)}
            placeholder="Ex. : Support de cours du module Algorithmique : complexité, arbres équilibrés, graphes et programmation dynamique, avec exercices corrigés…"
          />
        </Champ>
      </div>

      {visibilite && (
        <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[13px] text-sky-800">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            À la publication, les utilisateurs couverts par cette visibilité recevront une notification.
            {mode === 'fichier' && " Tout dépôt étudiant passe d’abord par la validation d’un modérateur."}
          </p>
        </div>
      )}

      <Champ label="Commentaire de la première version" aide="Facultatif : précisez la source ou la nature du document (ex. : scan de la salle de cours).">
        <Entree {...register('commentaire')} placeholder="Ex. : version de l’enseignant, scan du polycopié papier…" />
      </Champ>

      <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
        <Bouton variante="secondaire" onClick={surAnnuler} disabled={envoi}>
          Annuler
        </Bouton>
        <Bouton type="submit" chargement={envoi}>
          Soumettre le dépôt
        </Bouton>
      </div>
    </form>
  )
}
