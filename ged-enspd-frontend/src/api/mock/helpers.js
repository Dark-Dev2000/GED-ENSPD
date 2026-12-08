/**
 * Outils partagés du serveur simulé : réponses HTTP, erreurs à la Django REST
 * Framework, sérialiseurs et règles de droits d’accès.
 */

import { AxiosError } from 'axios'
import { verifierJeton } from './jetons'
import {
  PLAFOND_TAILLE_OCTETS,
  PLAFOND_TAILLE_MOCK_OCTETS,
} from '../../utils/roles'
import { normaliser, supprimerAccents, ANNEES_ACADEMIQUES } from '../../utils/formats'

// ------------------------------------------------------------------ réponses

export const maintenant = () => new Date().toISOString()
export const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function succes(config, data, statut = 200) {
  return { data, status: statut, statusText: statut === 204 ? 'No Content' : 'OK', headers: {} }
}

/** Erreur à la Django REST Framework : {detail} ou {champ: [messages]}. */
export function echec(config, statut, data) {
  const message = typeof data === 'string' ? data : data?.detail || 'Requête invalide.'
  throw new AxiosError(message, String(statut), config, null, {
    status: statut,
    data,
    headers: {},
    config,
  })
}

export function lireCorps(config) {
  const brut = config.data
  if (!brut) return {}
  if (brut instanceof FormData) {
    const corps = { __fichiers: {} }
    for (const [cle, valeur] of brut.entries()) {
      if (typeof valeur === 'object' && valeur !== null && typeof valeur.size === 'number') {
        corps.__fichiers[cle] = valeur
      } else {
        corps[cle] = valeur
      }
    }
    return corps
  }
  if (typeof brut === 'string') {
    try {
      return JSON.parse(brut)
    } catch {
      return {}
    }
  }
  return brut
}

export function lireJeton(config) {
  const brut = config.headers?.Authorization ?? config.headers?.get?.('Authorization') ?? null
  return brut ? String(brut).replace(/^Bearer\s+/i, '') : null
}

export function utilisateurRequis(db, config) {
  const charge = verifierCharge(config)
  if (!charge) echec(config, 401, { detail: 'Authentification requise ou session expirée.' })
  const u = db.utilisateurs.find((x) => x.id === charge.sous)
  if (!u || u.statutCompte === 'SUPPRIME') echec(config, 401, { detail: 'Session invalide. Reconnectez-vous.' })
  if (u.statutCompte === 'SUSPENDU') echec(config, 403, { detail: 'Votre compte est suspendu. Contactez l’administration de l’école.' })
  if (u.statutCompte === 'EN_ATTENTE_VALIDATION') echec(config, 403, { detail: 'Votre compte est en attente de validation par l’administration.' })
  return u
}

function verifierCharge(config) {
  return verifierJeton(lireJeton(config))
}

export function paginer(params, liste) {
  const page = Math.max(1, Number.parseInt(params.page || '1', 10) || 1)
  const taille = Math.min(50, Math.max(1, Number.parseInt(params.pageSize || params.page_size || '12', 10) || 12))
  const debut = (page - 1) * taille
  return {
    count: liste.length,
    next: debut + taille < liste.length ? page + 1 : null,
    previous: page > 1 ? page - 1 : null,
    results: liste.slice(debut, debut + taille),
  }
}

export function journaliser(db, utilisateurId, action, cibleType, cibleId, details) {
  db.journal.unshift({ id: ++db.compteur.journal, utilisateurId, action, cibleType, cibleId, details, date: maintenant() })
}

export function notifier(db, utilisateurId, type, titre, contenu, lien) {
  db.notifications.unshift({
    id: ++db.compteur.notifications,
    utilisateurId,
    type,
    titre,
    contenu: extrait(contenu, 200),
    lien: lien || '/notifications',
    lu: false,
    date: maintenant(),
  })
}

export const extrait = (texte, longueur = 120) => {
  const t = String(texte || '').replace(/\s+/g, ' ').trim()
  return t.length > longueur ? `${t.slice(0, longueur - 1)}…` : t
}

/** Pseudo-empreinte déterministe (démo) ; en production : SHA-256 côté Django. */
export function empreinteDeDemo(chaine) {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < chaine.length; i += 1) {
    h1 = ((h1 ^ chaine.charCodeAt(i)) * 0x01000193) >>> 0
    h2 = (h2 + chaine.charCodeAt(i) * (i + 7)) >>> 0
  }
  const hex = (n) => n.toString(16).padStart(8, '0')
  return `${hex(h1)}${hex(h2)}${hex(h1 ^ h2)}${hex((h1 * 3) >>> 0)}${hex(h2 ^ h1)}${hex((h2 * 7) >>> 0)}${hex(h1 + h2 >>> 0)}${hex((h2 * 11) >>> 0)}`.slice(0, 64)
}

export function slugifier(texte) {
  return (
    supprimerAccents(String(texte || ''))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'document'
  )
}

const MIME_VERS_EXT = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'text/plain': 'txt',
}

export function fichierVersDataUrl(fichier) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader()
    lecteur.onload = () => resolve(lecteur.result)
    lecteur.onerror = () => reject(new Error('lecture impossible'))
    lecteur.readAsDataURL(fichier)
  })
}

export function blobVersDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader()
    lecteur.onload = () => resolve(lecteur.result)
    lecteur.onerror = () => reject(new Error('lecture impossible'))
    lecteur.readAsDataURL(blob)
  })
}

/** Validation de la taille d’un fichier téléversé (plafond 20 Mo du cahier des charges). */
export function validerTaille(config, fichier) {
  if (fichier.size > PLAFOND_TAILLE_OCTETS) {
    echec(config, 400, { fichier: ['Le fichier dépasse le plafond de 20 Mo.'] })
  }
  if (fichier.size > PLAFOND_TAILLE_MOCK_OCTETS) {
    echec(config, 400, {
      fichier: ['En mode démonstration, la persistance locale est limitée à 8 Mo par fichier. Utilisez un fichier plus léger ; en production, ce plafond sera de 20 Mo.'],
    })
  }
}

// ------------------------------------------------------------- référentiels

export function filiereParId(db, id) {
  return db.filieres.find((f) => f.id === Number(id)) || null
}

export function departementDuDoc(db, doc) {
  if (!doc.filiereId) return null
  const f = filiereParId(db, doc.filiereId)
  return f ? f.departementId : null
}

export function departementUtilisateur(db, u) {
  if (u.departementId != null) return u.departementId
  const f = filiereParId(db, u.filiereId)
  return f ? f.departementId : null
}

export function nbDocumentsValides(db, predicat) {
  return db.documents.filter((d) => !d.supprime && d.statut === 'VALIDE' && predicat(d)).length
}

export function ordreNiveau(niveau) {
  return ['CP1', 'CP2', 'ING1', 'ING2', 'ING3', 'M1', 'M2'].indexOf(niveau)
}

export function libellePerimetre(db, p) {
  if (p.typePerimetre === 'DEPARTEMENT') {
    const d = db.departements.find((x) => x.id === p.idCible)
    return `Département ${d ? d.code : p.idCible}`
  }
  if (p.typePerimetre === 'FILIERE') {
    const f = db.filieres.find((x) => x.id === p.idCible)
    return `Filière ${f ? f.nom : p.idCible}`
  }
  return 'Tronc commun'
}

export function perimetresDe(db, utilisateurId) {
  return db.perimetres.filter((p) => p.utilisateurId === utilisateurId)
}

export function perimetreContient(db, perimetres, doc) {
  return perimetres.some((p) => {
    if (p.typePerimetre === 'DEPARTEMENT') return departementDuDoc(db, doc) === p.idCible
    if (p.typePerimetre === 'FILIERE') return doc.filiereId === p.idCible
    if (p.typePerimetre === 'TRONC_COMMUN') return departementDuDoc(db, doc) == null
    return false
  })
}

/** Utilisateurs destinataires d’une cible de diffusion (annonce / publication). */
export function destinatairesCible(db, typeCible, idCible, exclusionId = null) {
  return db.utilisateurs.filter((u) => {
    if (u.statutCompte !== 'ACTIF' || u.id === exclusionId) return false
    if (typeCible === 'ECOLE') return true
    if (typeCible === 'DEPARTEMENT') return departementUtilisateur(db, u) === Number(idCible)
    if (typeCible === 'FILIERE') return u.filiereId === Number(idCible)
    if (typeCible === 'PROMOTION') return u.promotionId === Number(idCible)
    return false
  })
}

// --------------------------------------------------- sérialiseurs et droits

export function serialiserUtilisateur(db, u, detail = false) {
  const filiere = filiereParId(db, u.filiereId)
  const promotion = db.promotions.find((p) => p.id === u.promotionId)
  const departement = u.departementId != null ? db.departements.find((d) => d.id === u.departementId) : null
  const base = {
    id: u.id,
    prenom: u.prenom,
    nom: u.nom,
    nomComplet: [u.prenom, u.nom].filter(Boolean).join(' '),
    matricule: u.matricule,
    email: u.email,
    role: u.role,
    statutCompte: u.statutCompte,
    filiere: filiere ? { id: filiere.id, code: filiere.code, nom: filiere.nom, departementId: filiere.departementId } : null,
    promotion: promotion ? { id: promotion.id, code: promotion.code, niveau: promotion.niveau, anneeAcademique: promotion.anneeAcademique } : null,
    departement: departement ? { id: departement.id, code: departement.code, nom: departement.nom } : null,
  }
  if (detail) {
    base.nbAvertissements = db.avertissements.filter((a) => a.utilisateurId === u.id).length
    base.dateInscription = u.dateInscription
    base.avertissements = db.avertissements
      .filter((a) => a.utilisateurId === u.id)
      .slice(0, 5)
      .map((a) => ({ id: a.id, motif: a.motif, date: a.date }))
    base.perimetres = db.perimetres
      .filter((p) => p.utilisateurId === u.id)
      .map((p) => ({ typePerimetre: p.typePerimetre, idCible: p.idCible, libelle: libellePerimetre(db, p) }))
  }
  return base
}

export function extensionsAutorisees(db, typeId) {
  return db.regles
    .filter((r) => r.idType === Number(typeId))
    .map((r) => db.extensions.find((e) => e.id === r.idExtension)?.code)
    .filter(Boolean)
}

export function serialiserVersion(db, v, doc) {
  const auteur = db.utilisateurs.find((x) => x.id === v.auteurId)
  return {
    id: v.id,
    documentId: v.documentId,
    numeroVersion: v.numeroVersion,
    actif: doc ? doc.currentVersionId === v.id : false,
    auteur: auteur ? { id: auteur.id, nomComplet: [auteur.prenom, auteur.nom].filter(Boolean).join(' ') } : null,
    commentaire: v.commentaire,
    tailleOctets: v.tailleOctets,
    statut: v.statut,
    dateDepot: v.dateDepot,
    hashSha256: v.hashSha256,
    typeFichier: v.fichierRef?.type || 'URL',
  }
}

function modDuPerimetre(db, doc, u) {
  return u?.role === 'MODERATEUR' && perimetreContient(db, perimetresDe(db, u.id), doc)
}

export function serialiserDocument(db, doc, u) {
  const type = db.types.find((t) => t.id === doc.typeId)
  const filiere = filiereParId(db, doc.filiereId)
  const promotion = db.promotions.find((p) => p.id === doc.promotionId)
  const moduleDoc = db.modules.find((m) => m.id === doc.moduleId)
  const auteur = db.utilisateurs.find((x) => x.id === doc.auteurId)
  const versions = db.versions.filter((v) => v.documentId === doc.id)
  const versionActuelle = versions.find((v) => v.id === doc.currentVersionId) || null
  const estAuteur = doc.auteurId === u?.id
  const estAdmin = u?.role === 'ADMINISTRATEUR'
  const modPerimetre = modDuPerimetre(db, doc, u)
  return {
    id: doc.id,
    titre: doc.titre,
    description: doc.description,
    anneeAcademique: doc.anneeAcademique,
    visibilite: doc.visibilite,
    statut: doc.statut,
    origine: doc.origine,
    motifRejet: doc.motifRejet,
    supprime: doc.supprime,
    dateDepot: doc.dateDepot,
    datePublication: doc.datePublication,
    dateSuppression: doc.dateSuppression,
    type: type ? { id: type.id, code: type.code, libelle: type.libelle, visibiliteDefaut: type.visibiliteDefaut } : null,
    departementId: departementDuDoc(db, doc),
    filiere: filiere ? { id: filiere.id, code: filiere.code, nom: filiere.nom } : null,
    promotion: promotion ? { id: promotion.id, code: promotion.code, niveau: promotion.niveau, anneeAcademique: promotion.anneeAcademique } : null,
    module: moduleDoc ? { id: moduleDoc.id, code: moduleDoc.code, intitule: moduleDoc.intitule } : null,
    auteur: auteur ? { id: auteur.id, nomComplet: [auteur.prenom, auteur.nom].filter(Boolean).join(' '), matricule: auteur.matricule, role: auteur.role } : null,
    nbVersions: versions.length,
    nbCommentaires: db.commentaires.filter((c) => c.documentId === doc.id && c.statutModeration === 'VALIDE').length,
    versionActuelle: versionActuelle
      ? {
          id: versionActuelle.id,
          numeroVersion: versionActuelle.numeroVersion,
          dateDepot: versionActuelle.dateDepot,
          tailleOctets: versionActuelle.tailleOctets,
          commentaire: versionActuelle.commentaire,
        }
      : null,
    droits: {
      telecharger: peutTelechargerDoc(db, doc, u),
      modifier: estAdmin || estAuteur,
      restaurer: (estAuteur || modPerimetre || estAdmin) && versions.length > 1 && !doc.supprime,
      nouvelleVersion: estAuteur && !doc.supprime && ['VALIDE', 'REJETE', 'EN_ATTENTE'].includes(doc.statut),
      archiver: estAdmin && !doc.supprime && doc.statut === 'VALIDE',
      desarchiver: estAdmin && !doc.supprime && doc.statut === 'ARCHIVE',
      supprimer: estAdmin && !doc.supprime,
      restaurerCorbeille: estAdmin && doc.supprime,
      signaler: Boolean(u) && !estAuteur && !doc.supprime,
    },
  }
}

/** Règle de visibilité : qui peut voir un document (cf. diagramme de classes). */
export function peutVoirDoc(db, doc, u) {
  if (!doc) return false
  if (doc.supprime) return u.role === 'ADMINISTRATEUR'
  if (u.role === 'ADMINISTRATEUR') return true
  if (doc.auteurId === u.id) return true
  if (doc.statut !== 'VALIDE' && doc.statut !== 'ARCHIVE') return false
  if (doc.visibilite === 'RESTREINT') return false
  if (u.role === 'ENSEIGNANT') return true
  const deptUtilisateur = departementUtilisateur(db, u)
  switch (doc.visibilite) {
    case 'PUBLIC':
      return true
    case 'DEPARTEMENT':
      return deptUtilisateur != null && deptUtilisateur === departementDuDoc(db, doc)
    case 'FILIERE':
      return u.filiereId != null && u.filiereId === doc.filiereId
    case 'PROMOTION':
      return u.promotionId != null && u.promotionId === doc.promotionId
    default:
      return false
  }
}

export function peutTelechargerDoc(db, doc, u) {
  if (!peutVoirDoc(db, doc, u)) return false
  if (doc.auteurId === u.id) return true
  if (doc.statut === 'VALIDE' || doc.statut === 'ARCHIVE') {
    if (doc.visibilite !== 'RESTREINT') return true
    return u.role === 'ADMINISTRATEUR'
  }
  // Dépôt en attente : accessible aux modérateurs du périmètre pour l’examen.
  if (doc.statut === 'EN_ATTENTE' && u.role === 'MODERATEUR') {
    return perimetreContient(db, perimetresDe(db, u.id), doc)
  }
  return false
}

// --------------------------------------------------------- notifications d’événements

export function notifierAudiencePublication(db, doc, auteurId) {
  if (doc.visibilite === 'RESTREINT') return
  const titreCourte = extrait(doc.titre, 80)
  const lien = `/documents/${doc.id}`
  const audience =
    doc.visibilite === 'PUBLIC'
      ? db.utilisateurs.filter((x) => x.statutCompte === 'ACTIF')
      : destinatairesCible(
          db,
          doc.visibilite,
          doc.visibilite === 'FILIERE' ? doc.filiereId : doc.visibilite === 'PROMOTION' ? doc.promotionId : departementDuDoc(db, doc),
          auteurId
        )
  audience.filter((x) => x.id !== auteurId).forEach((x) => notifier(db, x.id, 'NOUVEAU_DOCUMENT', 'Nouveau document', `« ${titreCourte} » a été publié et vous est accessible.`, lien))
}

export function notifierModerateursPerimetre(db, doc, horsUtilisateur = null) {
  db.utilisateurs
    .filter(
      (x) =>
        x.role === 'MODERATEUR' &&
        x.statutCompte === 'ACTIF' &&
        x.id !== horsUtilisateur &&
        perimetreContient(db, perimetresDe(db, x.id), doc)
    )
    .forEach((x) =>
      notifier(db, x.id, 'DEPOT_A_EXAMINER', 'Dépôt à examiner', `« ${extrait(doc.titre, 80)} » attend une décision de validation.`, '/moderation/documents')
    )
}

// ------------------------------------------------------------------ recherche

function cibleTextuelle(db, doc) {
  const type = db.types.find((t) => t.id === doc.typeId)
  const moduleDoc = db.modules.find((m) => m.id === doc.moduleId)
  const auteur = db.utilisateurs.find((x) => x.id === doc.auteurId)
  return {
    titre: normaliser(doc.titre),
    desc: normaliser(doc.description),
    reste: normaliser([type?.libelle, moduleDoc?.intitule, [auteur?.prenom, auteur?.nom].filter(Boolean).join(' '), doc.anneeAcademique].join(' ')),
  }
}

/** Filtre + tri des documents selon la portée (scope) et les paramètres de la requête. */
export function filtrerDocuments(db, u, params, config) {
  const portee = params.scope || 'tous'
  let liste
  if (portee === 'mes') {
    liste = db.documents.filter((d) => !d.supprime && d.auteurId === u.id)
  } else if (portee === 'bannette') {
    if (u.role !== 'MODERATEUR') echec(config, 403, { detail: 'La bannette de validation est réservée aux modérateurs.' })
    const peri = perimetresDe(db, u.id)
    liste = db.documents.filter(
      (d) => !d.supprime && d.auteurId !== u.id && (d.visibilite !== 'RESTREINT' || d.auteurId === u.id) && perimetreContient(db, peri, d)
    )
  } else if (portee === 'admin') {
    if (u.role !== 'ADMINISTRATEUR') echec(config, 403, { detail: 'Accès réservé à l’administration.' })
    liste = db.documents.slice()
  } else if (portee === 'pourvous') {
    liste = db.documents.filter(
      (d) => !d.supprime && d.statut === 'VALIDE' && peutVoirDoc(db, d, u) && (d.filiereId === u.filiereId || d.promotionId === u.promotionId)
    )
  } else {
    liste = db.documents.filter((d) => !d.supprime && ['VALIDE', 'ARCHIVE'].includes(d.statut) && peutVoirDoc(db, d, u))
  }

  if (params.statut) liste = liste.filter((d) => d.statut === params.statut)
  if (params.type) liste = liste.filter((d) => d.typeId === Number(params.type))
  if (params.departement) {
    if (params.departement === 'TC') liste = liste.filter((d) => departementDuDoc(db, d) == null)
    else liste = liste.filter((d) => departementDuDoc(db, d) === Number(params.departement))
  }
  if (params.filiere) liste = liste.filter((d) => d.filiereId === Number(params.filiere))
  if (params.promotion) liste = liste.filter((d) => d.promotionId === Number(params.promotion))
  if (params.module) liste = liste.filter((d) => d.moduleId === Number(params.module))
  if (params.annee) liste = liste.filter((d) => d.anneeAcademique === params.annee)
  if (params.auteur) liste = liste.filter((d) => d.auteurId === Number(params.auteur))

  const q = normaliser(params.q || '')
  const mots = q ? q.split(' ').filter(Boolean) : []
  const cibles = new Map()
  if (mots.length) {
    liste = liste.filter((d) => {
      const c = cibleTextuelle(db, d)
      cibles.set(d.id, c)
      return mots.every((m) => `${c.titre} ${c.desc} ${c.reste}`.includes(m))
    })
  }

  const tri = params.tri || (mots.length ? 'pertinence' : 'date')
  if (tri === 'pertinence') {
    const scores = new Map()
    liste.forEach((d) => {
      const c = cibles.get(d.id) || cibleTextuelle(db, d)
      let s = 0
      mots.forEach((m) => {
        if (c.titre.includes(m)) s += 5
        if (c.desc.includes(m)) s += 2
        if (c.reste.includes(m)) s += 1
      })
      scores.set(d.id, s)
    })
    liste.sort((a, b) => (scores.get(b.id) || 0) - (scores.get(a.id) || 0) || new Date(b.dateDepot) - new Date(a.dateDepot))
  } else if (tri === 'titre') {
    liste.sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))
  } else if (tri === 'date_asc') {
    liste.sort((a, b) => new Date(a.dateDepot) - new Date(b.dateDepot))
  } else {
    liste.sort((a, b) => new Date(b.dateDepot) - new Date(a.dateDepot))
  }
  return liste
}

/** Validation commune des métadonnées d’indexation (dépôt et modification). */
export function validerMetadonnees(db, config, corps, { partiel = false } = {}) {
  const erreurs = {}
  const champs = partiel
    ? Object.keys(corps).filter((k) => ['titre', 'description', 'typeId', 'filiereId', 'promotionId', 'moduleId', 'anneeAcademique', 'visibilite'].includes(k))
    : ['titre', 'description', 'typeId', 'filiereId', 'promotionId', 'anneeAcademique']
  if (champs.includes('titre') && String(corps.titre || '').trim().length < 3) erreurs.titre = ['Le titre doit contenir au moins 3 caractères.']
  if (champs.includes('description') && String(corps.description || '').trim().length < 1) erreurs.description = ['La description est obligatoire (aide à la recherche).']
  let filiere = null
  if (champs.includes('typeId')) {
    if (!db.types.some((t) => t.id === Number(corps.typeId))) erreurs.typeId = ['Type de document inconnu.']
  }
  if (champs.includes('filiereId')) {
    filiere = filiereParId(db, corps.filiereId)
    if (!filiere) erreurs.filiereId = ['Filière inconnue.']
  }
  if (champs.includes('promotionId') && corps.promotionId != null && corps.promotionId !== '') {
    const promotion = db.promotions.find((p) => p.id === Number(corps.promotionId))
    if (!promotion) {
      erreurs.promotionId = ['Promotion inconnue.']
    } else if (filiere && promotion.filiereId !== filiere.id) {
      erreurs.promotionId = ['Cette promotion ne appartient pas à la filière choisie.']
    }
  }
  if (champs.includes('moduleId') && corps.moduleId != null && corps.moduleId !== '') {
    const moduleDoc = db.modules.find((m) => m.id === Number(corps.moduleId))
    if (!moduleDoc) {
      erreurs.moduleId = ['Module inconnu.']
    } else if (filiere && moduleDoc.filiereId !== filiere.id) {
      erreurs.moduleId = ["Ce module n’appartient pas à la filière choisie."]
    }
  }
  if (champs.includes('anneeAcademique') && !ANNEES_ACADEMIQUES.includes(String(corps.anneeAcademique))) {
    erreurs.anneeAcademique = ['Année académique invalide.']
  }
  if (champs.includes('visibilite') && corps.visibilite != null && corps.visibilite !== '') {
    const type = db.types.find((t) => t.id === Number(corps.typeId))
    const autorisees = ['PUBLIC', 'FILIERE', 'PROMOTION', 'DEPARTEMENT']
    if (!autorisees.includes(corps.visibilite) && type?.visibiliteDefaut !== corps.visibilite) {
      erreurs.visibilite = ['Visibilité invalide. La valeur RESTREINT est réservée aux types de documents sensibles (ex. relevés de notes).']
    }
  }
  if (Object.keys(erreurs).length) echec(config, 400, erreurs)
}
