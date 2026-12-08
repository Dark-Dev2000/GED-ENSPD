/**
 * Routes documents, versions, commentaires, modération, annonces et
 * notifications du serveur simulé.
 */

import {
  succes, echec, lireCorps, utilisateurRequis, paginer, journaliser, maintenant,
  serialiserUtilisateur,
  serialiserDocument, serialiserVersion, filiereParId, departementDuDoc,
  perimetresDe, perimetreContient, peutVoirDoc, peutTelechargerDoc,
  extensionsAutorisees, validerMetadonnees, validerTaille,
  filtrerDocuments, notifier, notifierAudiencePublication, notifierModerateursPerimetre,
  destinatairesCible, empreinteDeDemo, slugifier, fichierVersDataUrl, blobVersDataUrl,
  extrait,
} from './helpers'
import { sauverDb } from './db'
import { peutDeposer, SEUIL_AVERTISSEMENTS_SUSPENSION } from '../../utils/roles'

const MIME_VERS_EXT = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'text/plain': 'txt',
}

function docParId(db, id) {
  return db.documents.find((d) => d.id === Number(id)) || null
}

function versionParId(db, doc, id) {
  return db.versions.find((v) => v.id === Number(id) && v.documentId === doc.id) || null
}

function nomFichier(db, doc, version) {
  const ref = version.fichierRef || {}
  let ext = 'pdf'
  if (ref.type === 'URL') {
    const m = /\.([a-z0-9]+)$/i.exec(ref.valeur)
    if (m) ext = m[1].toLowerCase()
  } else if (ref.type === 'DONNEE') {
    const m = /^data:([^;]+)/.exec(ref.valeur)
    if (m) ext = MIME_VERS_EXT[m[1]] || 'bin'
  } else if (ref.type === 'TEXTE') {
    ext = 'txt'
  }
  return `${slugifier(doc.titre)}-v${version.numeroVersion}.${ext}`
}

/** Statut initial d’un dépôt : l’enseignant publie directement, les autres passent par la validation. */
function statutInitialPour(role) {
  return role === 'ENSEIGNANT' ? 'VALIDE' : 'EN_ATTENTE'
}

export default [
  // =============================================================== documents
  ['GET', /^\/documents\/$/, (db, config, args, params) => {
    const u = utilisateurRequis(db, config)
    if (params.scope === 'bannette' && params.statut === 'EN_ATTENTE') {
      // Relance des modérateurs (diagramme d’activité : examen sous 48 h).
      const peri = perimetresDe(db, u.id)
      db.documents
        .filter((d) => !d.supprime && d.statut === 'EN_ATTENTE' && !d.relanceNotifiee && perimetreContient(db, peri, d) && d.auteurId !== u.id)
        .filter((d) => Date.now() - new Date(d.dateDepot).getTime() > 48 * 3600000)
        .forEach((d) => {
          d.relanceNotifiee = true
          notifier(db, u.id, 'RELANCE_MODERATEUR', 'Relance — documents en attente', `« ${extrait(d.titre, 60)} » attend votre examen depuis plus de 48 heures.`, '/moderation/documents')
        })
      sauverDb(db)
    }
    const liste = filtrerDocuments(db, u, params, config)
    const page = paginer(params, liste)
    return succes(config, { ...page, results: page.results.map((d) => serialiserDocument(db, d, u)) })
  }],

  ['POST', /^\/documents\/$/, async (db, config) => {
    const u = utilisateurRequis(db, config)
    if (!peutDeposer(u.role)) {
      echec(config, 403, { detail: 'Le dépôt n’est pas disponible pour le compte administrateur. Les relevés et formulaires officiels sont déposés par la scolarité via un compte dédié.' })
    }
    const corps = lireCorps(config)
    const fichier = corps.__fichiers?.fichier || null
    const contenuTexte = String(corps.contenuTexte || '').trim()
    const erreurs = {}
    if (!fichier && !contenuTexte) {
      echec(config, 400, { fichier: ['Joignez un fichier ou rédigez le contenu du document.'] })
    }
    if (fichier && contenuTexte) {
      echec(config, 400, { fichier: ['Choisissez soit un fichier, soit une création directe, pas les deux.'] })
    }
    validerMetadonnees(db, config, {
      titre: corps.titre,
      description: corps.description,
      typeId: corps.typeId,
      filiereId: corps.filiereId,
      promotionId: corps.promotionId,
      moduleId: corps.moduleId,
      anneeAcademique: corps.anneeAcademique,
      visibilite: corps.visibilite,
    })
    // (validerMetadonnees lève une erreur 400 si les métadonnées sont invalides)
    const type = db.types.find((t) => t.id === Number(corps.typeId))
    const visibilite = corps.visibilite || type?.visibiliteDefaut || 'PUBLIC'
    if (fichier) {
      const autorisees = extensionsAutorisees(db, type.id)
      const m = /\.([a-z0-9]+)$/i.exec(fichier.name || '')
      const ext = m ? m[1].toLowerCase() : ''
      if (!autorisees.includes(ext)) {
        echec(config, 400, { fichier: [`Extension « ${ext || 'inconnue'} » non autorisée pour ce type de document. Extensions acceptées : ${autorisees.join(', ')}.`] })
      }
      validerTaille(config, fichier)
    }
    const filiere = filiereParId(db, corps.filiereId)
    const doc = {
      id: ++db.compteur.documents,
      titre: String(corps.titre).trim(),
      description: String(corps.description || '').trim(),
      typeId: type.id,
      filiereId: filiere.id,
      promotionId: corps.promotionId ? Number(corps.promotionId) : null,
      moduleId: corps.moduleId ? Number(corps.moduleId) : null,
      anneeAcademique: String(corps.anneeAcademique),
      visibilite,
      statut: statutInitialPour(u.role),
      auteurId: u.id,
      origine: contenuTexte ? 'CREATION' : corps.origine === 'SCAN' ? 'SCAN' : 'IMPORT',
      dateDepot: maintenant(),
      datePublication: null,
      motifRejet: null,
      supprime: false,
      dateSuppression: null,
      relanceNotifiee: false,
      currentVersionId: null,
    }
    db.documents.push(doc)
    let fichierRef
    let tailleOctets
    let empreinte
    if (contenuTexte) {
      fichierRef = { type: 'TEXTE', valeur: contenuTexte }
      tailleOctets = new TextEncoder().encode(contenuTexte).length
      empreinte = empreinteDeDemo(contenuTexte)
    } else {
      const dataUrl = await fichierVersDataUrl(fichier)
      fichierRef = { type: 'DONNEE', valeur: dataUrl }
      tailleOctets = fichier.size
      empreinte = empreinteDeDemo(dataUrl)
    }
    const version = {
      id: ++db.compteur.versions,
      documentId: doc.id,
      numeroVersion: 1,
      auteurId: u.id,
      commentaire: String(corps.commentaire || '').trim() || 'Première version.',
      fichierRef,
      tailleOctets,
      statut: doc.statut,
      dateDepot: doc.dateDepot,
      hashSha256: empreinte,
    }
    db.versions.push(version)
    doc.currentVersionId = version.id
    if (doc.statut === 'VALIDE') {
      doc.datePublication = doc.dateDepot
      notifierAudiencePublication(db, doc, u.id)
    } else {
      notifierModerateursPerimetre(db, doc, u.id)
    }
    journaliser(db, u.id, 'DEPOT_DOCUMENT', 'DOCUMENT', doc.id, `Dépôt du document « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, u), 201)
  }],

  ['GET', /^\/documents\/(\d+)\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    if (!doc || (doc.supprime && u.role !== 'ADMINISTRATEUR')) echec(config, 404, { detail: 'Document introuvable.' })
    if (!peutVoirDoc(db, doc, u)) echec(config, 403, { detail: "Vous n’avez pas accès à ce document." })
    const versions = db.versions
      .filter((v) => v.documentId === doc.id)
      .sort((a, b) => b.numeroVersion - a.numeroVersion)
      .map((v) => serialiserVersion(db, v, doc))
    return succes(config, { ...serialiserDocument(db, doc, u), versions })
  }],

  ['PATCH', /^\/documents\/(\d+)\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    if (!doc || doc.supprime) echec(config, 404, { detail: 'Document introuvable.' })
    if (!(doc.auteurId === u.id || u.role === 'ADMINISTRATEUR')) echec(config, 403, { detail: 'Seul l’auteur ou l’administration peut modifier ce document.' })
    const corps = lireCorps(config)
    validerMetadonnees(db, config, corps, { partiel: true })
    if (corps.titre) doc.titre = String(corps.titre).trim()
    if (corps.description != null) doc.description = String(corps.description).trim()
    if (corps.typeId) doc.typeId = Number(corps.typeId)
    if (corps.filiereId) doc.filiereId = Number(corps.filiereId)
    if (corps.promotionId !== undefined) doc.promotionId = corps.promotionId ? Number(corps.promotionId) : null
    if (corps.moduleId !== undefined) doc.moduleId = corps.moduleId ? Number(corps.moduleId) : null
    if (corps.anneeAcademique) doc.anneeAcademique = String(corps.anneeAcademique)
    if (corps.visibilite) doc.visibilite = String(corps.visibilite)
    journaliser(db, u.id, 'MODIFICATION_METADONNEES', 'DOCUMENT', doc.id, `Modification des métadonnées de « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, u))
  }],

  ['POST', /^\/documents\/(\d+)\/versions\/$/, async (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    if (!doc || doc.supprime) echec(config, 404, { detail: 'Document introuvable.' })
    if (!(doc.auteurId === u.id || u.role === 'ADMINISTRATEUR')) echec(config, 403, { detail: 'Seul l’auteur peut ajouter une version.' })
    const corps = lireCorps(config)
    const fichier = corps.__fichiers?.fichier || null
    const contenuTexte = String(corps.contenuTexte || '').trim()
    const commentaire = String(corps.commentaire || '').trim()
    const erreurs = {}
    if (!commentaire) erreurs.commentaire = ['Un commentaire de version est obligatoire (historique).']
    if (!fichier && !contenuTexte) erreurs.fichier = ['Joignez le nouveau fichier (ou le contenu).']
    if (fichier && contenuTexte) erreurs.fichier = ['Choisissez soit un fichier, soit une création directe, pas les deux.']
    if (Object.keys(erreurs).length) echec(config, 400, erreurs)
    if (fichier) {
      const autorisees = extensionsAutorisees(db, doc.typeId)
      const m = /\.([a-z0-9]+)$/i.exec(fichier.name || '')
      const ext = m ? m[1].toLowerCase() : ''
      if (!autorisees.includes(ext)) echec(config, 400, { fichier: [`Extension « ${ext} » non autorisée pour ce type de document (acceptées : ${autorisees.join(', ')}).`] })
      validerTaille(config, fichier)
    }
    const numero = Math.max(0, ...db.versions.filter((v) => v.documentId === doc.id).map((v) => v.numeroVersion)) + 1
    let fichierRef
    let tailleOctets
    let empreinte
    if (contenuTexte) {
      fichierRef = { type: 'TEXTE', valeur: contenuTexte }
      tailleOctets = new TextEncoder().encode(contenuTexte).length
      empreinte = empreinteDeDemo(contenuTexte)
    } else {
      const dataUrl = await fichierVersDataUrl(fichier)
      fichierRef = { type: 'DONNEE', valeur: dataUrl }
      tailleOctets = fichier.size
      empreinte = empreinteDeDemo(dataUrl)
    }
    const statut = statutInitialPour(u.role)
    const version = {
      id: ++db.compteur.versions,
      documentId: doc.id,
      numeroVersion: numero,
      auteurId: u.id,
      commentaire,
      fichierRef,
      tailleOctets,
      statut,
      dateDepot: maintenant(),
      hashSha256: empreinte,
    }
    db.versions.push(version)
    doc.currentVersionId = version.id
    doc.statut = statut
    doc.motifRejet = null
    doc.relanceNotifiee = false
    if (statut === 'VALIDE') {
      doc.datePublication = version.dateDepot
      notifierAudiencePublication(db, doc, u.id)
    } else {
      notifierModerateursPerimetre(db, doc, u.id)
    }
    journaliser(db, u.id, 'NOUVELLE_VERSION', 'DOCUMENT', doc.id, `Version ${numero} du document « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, u), 201)
  }],

  ['POST', /^\/documents\/(\d+)\/versions\/(\d+)\/restaurer\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    const version = doc ? versionParId(db, doc, args[1]) : null
    if (!doc || !version || doc.supprime) echec(config, 404, { detail: 'Version introuvable.' })
    const autorise = doc.auteurId === u.id || u.role === 'ADMINISTRATEUR' ||
      (u.role === 'MODERATEUR' && perimetreContient(db, perimetresDe(db, u.id), doc))
    if (!autorise) echec(config, 403, { detail: 'Vous n’êtes pas autorisé à restaurer une version de ce document.' })
    doc.currentVersionId = version.id
    journaliser(db, u.id, 'RESTAURATION_VERSION', 'DOCUMENT', doc.id, `Restauration de la version ${version.numeroVersion} de « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, u))
  }],

  ['GET', /^\/documents\/(\d+)\/versions\/(\d+)\/fichier\/$/, async (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    const version = doc ? versionParId(db, doc, args[1]) : null
    if (!doc || !version) echec(config, 404, { detail: 'Version introuvable.' })
    if (!peutTelechargerDoc(db, doc, u)) echec(config, 403, { detail: "Vous n’avez pas le droit de télécharger ce document." })
    const nom = nomFichier(db, doc, version)
    const ref = version.fichierRef || { type: 'URL', valeur: '' }
    if (ref.type === 'TEXTE') {
      return succes(config, { nom, tailleOctets: version.tailleOctets, dataUrl: null, texte: ref.valeur, indisponible: false })
    }
    if (ref.type === 'DONNEE') {
      return succes(config, { nom, tailleOctets: version.tailleOctets, dataUrl: ref.valeur, texte: null, indisponible: false })
    }
    try {
      const reponse = await fetch(new URL(ref.valeur, window.location.origin))
      const blob = await reponse.blob()
      const dataUrl = await blobVersDataUrl(blob)
      journaliser(db, u.id, 'TELECHARGEMENT', 'DOCUMENT', doc.id, `Téléchargement de « ${doc.titre} » (v${version.numeroVersion}).`)
      sauverDb(db)
      return succes(config, { nom, tailleOctets: version.tailleOctets, dataUrl, texte: null, indisponible: false })
    } catch {
      return succes(config, { nom, tailleOctets: version.tailleOctets, dataUrl: null, texte: null, indisponible: true })
    }
  }],

  ['POST', /^\/documents\/(\d+)\/signaler\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    if (!doc || doc.supprime || !peutVoirDoc(db, doc, u)) echec(config, 404, { detail: 'Document introuvable.' })
    const corps = lireCorps(config)
    if (String(corps.motif || '').trim().length < 3) echec(config, 400, { motif: ['Indiquez le motif du signalement.'] })
    db.signalements.push({
      id: ++db.compteur.signalements,
      cibleType: 'DOCUMENT',
      cibleId: doc.id,
      signaleurId: u.id,
      motif: String(corps.motif).trim(),
      statut: 'EN_ATTENTE',
      decision: null,
      date: maintenant(),
    })
    journaliser(db, u.id, 'SIGNALEMENT', 'DOCUMENT', doc.id, `Signalement du document « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, { detail: 'Signalement transmis à l’administration.' }, 201)
  }],

  ['POST', /^\/documents\/(\d+)\/archiver\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    if (u.role !== 'ADMINISTRATEUR') echec(config, 403, { detail: 'Archivage réservé à l’administration.' })
    const doc = docParId(db, args[0])
    if (!doc || doc.supprime) echec(config, 404, { detail: 'Document introuvable.' })
    if (doc.statut !== 'VALIDE') echec(config, 400, { detail: 'Seul un document validé peut être archivé.' })
    doc.statut = 'ARCHIVE'
    journaliser(db, u.id, 'ARCHIVAGE', 'DOCUMENT', doc.id, `Archivage de « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, u))
  }],

  ['POST', /^\/documents\/(\d+)\/desarchiver\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    if (u.role !== 'ADMINISTRATEUR') echec(config, 403, { detail: 'Désarchivage réservé à l’administration.' })
    const doc = docParId(db, args[0])
    if (!doc || doc.supprime) echec(config, 404, { detail: 'Document introuvable.' })
    if (doc.statut !== 'ARCHIVE') echec(config, 400, { detail: 'Ce document n’est pas archivé.' })
    doc.statut = 'VALIDE'
    journaliser(db, u.id, 'DESARCHIVAGE', 'DOCUMENT', doc.id, `Désarchivage de « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, u))
  }],

  // ================================================================ commentaires
  ['GET', /^\/documents\/(\d+)\/commentaires\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    if (!doc || !peutVoirDoc(db, doc, u)) echec(config, 404, { detail: 'Document introuvable.' })
    const visibles = db.commentaires
      .filter((c) => c.documentId === doc.id && (u.role === 'ADMINISTRATEUR' || c.statutModeration === 'VALIDE'))
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .map((c) => {
        const auteur = db.utilisateurs.find((x) => x.id === c.auteurId)
        return {
          id: c.id,
          documentId: doc.id,
          auteur: auteur ? { id: auteur.id, nomComplet: [auteur.prenom, auteur.nom].filter(Boolean).join(' '), role: auteur.role } : null,
          contenu: c.contenu,
          statutModeration: c.statutModeration,
          date: c.date,
        }
      })
    return succes(config, { results: visibles, count: visibles.length })
  }],

  ['POST', /^\/documents\/(\d+)\/commentaires\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const doc = docParId(db, args[0])
    if (!doc || doc.supprime || !peutVoirDoc(db, doc, u)) echec(config, 404, { detail: 'Document introuvable.' })
    const corps = lireCorps(config)
    const contenu = String(corps.contenu || '').trim()
    if (contenu.length < 2) echec(config, 400, { contenu: ['Le commentaire est trop court.'] })
    if (contenu.length > 1000) echec(config, 400, { contenu: ['Le commentaire ne peut pas dépasser 1000 caractères.'] })
    db.commentaires.push({ id: ++db.compteur.commentaires, documentId: doc.id, auteurId: u.id, contenu, statutModeration: 'VALIDE', date: maintenant() })
    journaliser(db, u.id, 'COMMENTAIRE', 'DOCUMENT', doc.id, `Commentaire sur « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, { detail: 'Commentaire publié.' }, 201)
  }],

  // ======================================================= modération (périmètre)
  ['GET', /^\/moderation\/utilisateurs\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    if (u.role !== 'MODERATEUR') echec(config, 403, { detail: 'Réservé aux modérateurs.' })
    const peri = perimetresDe(db, u.id)
    const entites = db.utilisateurs
      .filter((x) => x.role === 'ETUDIANT' && x.statutCompte !== 'SUPPRIME')
      .filter((x) => peri.some((p) => (p.typePerimetre === 'DEPARTEMENT' && departementDuDoc(db, { filiereId: x.filiereId }) === p.idCible) || (p.typePerimetre === 'TRONC_COMMUN' && departementDuDoc(db, { filiereId: x.filiereId }) == null)))
      .map((x) => serialiserUtilisateur(db, x, true))
    return succes(config, { results: entites, count: entites.length })
  }],

  ['POST', /^\/moderation\/utilisateurs\/(\d+)\/avertir\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    if (u.role !== 'MODERATEUR') echec(config, 403, { detail: 'Réservé aux modérateurs.' })
    const cible = db.utilisateurs.find((x) => x.id === Number(args[0]))
    if (!cible || cible.role !== 'ETUDIANT') echec(config, 404, { detail: 'Utilisateur introuvable.' })
    const corps = lireCorps(config)
    if (String(corps.motif || '').trim().length < 3) echec(config, 400, { motif: ['Indiquez le motif de l’avertissement.'] })
    db.avertissements.push({ id: ++db.compteur.avertissements, utilisateurId: cible.id, auteurId: u.id, motif: String(corps.motif).trim(), date: maintenant() })
    notifier(db, cible.id, 'AVERTISSEMENT', 'Avertissement reçu', `Motif : ${extrait(corps.motif, 140)}`, '/notifications')
    journaliser(db, u.id, 'AVERTISSEMENT', 'UTILISATEUR', cible.id, `Avertissement à ${cible.prenom} ${cible.nom} : ${extrait(corps.motif, 60)}.`)
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, cible, true))
  }],

  ['POST', /^\/moderation\/utilisateurs\/(\d+)\/suspendre\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    if (u.role !== 'MODERATEUR') echec(config, 403, { detail: 'Réservé aux modérateurs.' })
    const cible = db.utilisateurs.find((x) => x.id === Number(args[0]))
    if (!cible || cible.role !== 'ETUDIANT') echec(config, 404, { detail: 'Utilisateur introuvable.' })
    const nb = db.avertissements.filter((a) => a.utilisateurId === cible.id).length
    if (nb < SEUIL_AVERTISSEMENTS_SUSPENSION) {
      echec(config, 400, { detail: `La suspension exige au moins ${SEUIL_AVERTISSEMENTS_SUSPENSION} avertissements ; ce compte en compte ${nb}.` })
    }
    const corps = lireCorps(config)
    if (String(corps.motif || '').trim().length < 3) echec(config, 400, { motif: ['Indiquez le motif de la suspension.'] })
    cible.statutCompte = 'SUSPENDU'
    journaliser(db, u.id, 'SUSPENSION', 'UTILISATEUR', cible.id, `Suspension du compte de ${cible.prenom} ${cible.nom} (${nb} avertissements).`)
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, cible, true))
  }],

  ['POST', /^\/moderation\/utilisateurs\/(\d+)\/reactiver\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    if (u.role !== 'MODERATEUR') echec(config, 403, { detail: 'Réservé aux modérateurs.' })
    const cible = db.utilisateurs.find((x) => x.id === Number(args[0]))
    if (!cible || cible.role !== 'ETUDIANT') echec(config, 404, { detail: 'Utilisateur introuvable.' })
    cible.statutCompte = 'ACTIF'
    journaliser(db, u.id, 'REACTIVATION', 'UTILISATEUR', cible.id, `Réactivation du compte de ${cible.prenom} ${cible.nom}.`)
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, cible, true))
  }],

  // ======================================================= requêtes des modérateurs
  ['GET', /^\/moderation\/requetes\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    const entites = db.requetes.filter((r) => r.emetteurId === u.id).map((r) => serialiserRequete(db, r))
    return succes(config, { results: entites, count: entites.length })
  }],

  ['POST', /^\/moderation\/requetes\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    if (u.role !== 'MODERATEUR') echec(config, 403, { detail: 'Réservé aux modérateurs.' })
    const corps = lireCorps(config)
    const type = String(corps.type || '')
    if (!['SUPPRESSION_DOCUMENT', 'SUPPRESSION_COMPTE'].includes(type)) echec(config, 400, { type: ['Type de requête invalide.'] })
    if (String(corps.motif || '').trim().length < 3) echec(config, 400, { motif: ['Indiquez le motif de la suggestion.'] })
    const cibleId = Number(corps.cibleId)
    if (type === 'SUPPRESSION_DOCUMENT') {
      const doc = docParId(db, cibleId)
      if (!doc || doc.supprime) echec(config, 404, { detail: 'Document introuvable.' })
      if (!perimetreContient(db, perimetresDe(db, u.id), doc)) echec(config, 403, { detail: 'Ce document est hors de votre périmètre.' })
    } else {
      const cible = db.utilisateurs.find((x) => x.id === cibleId)
      if (!cible || cible.role !== 'ETUDIANT') echec(config, 404, { detail: 'Utilisateur introuvable.' })
    }
    if (db.requetes.some((r) => r.type === type && r.cibleId === cibleId && r.statut === 'EN_ATTENTE')) {
      echec(config, 400, { detail: 'Une requête similaire est déjà en attente de décision de l’administration.' })
    }
    const requete = {
      id: ++db.compteur.requetes,
      type,
      cibleId,
      emetteurId: u.id,
      motif: String(corps.motif).trim(),
      statut: 'EN_ATTENTE',
      decisionAdmin: null,
      decisionMotif: null,
      traiteeParId: null,
      date: maintenant(),
    }
    db.requetes.push(requete)
    db.utilisateurs.filter((x) => x.role === 'ADMINISTRATEUR' && x.statutCompte === 'ACTIF').forEach((x) =>
      notifier(db, x.id, 'REQUETE_ADMIN', 'Nouvelle requête de modération', `« ${extrait(corps.motif, 90)} » attend votre décision.`, '/admin/requetes')
    )
    journaliser(db, u.id, 'REQUETE_EMISE', 'REQUETE', requete.id, `Suggestion de ${type === 'SUPPRESSION_DOCUMENT' ? 'suppression de document' : 'suppression de compte'} : ${extrait(corps.motif, 60)}.`)
    sauverDb(db)
    return succes(config, serialiserRequete(db, requete), 201)
  }],

  ['POST', /^\/moderation\/documents\/(\d+)\/decision\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    if (!['MODERATEUR', 'ADMINISTRATEUR'].includes(u.role)) echec(config, 403, { detail: 'Réservé aux modérateurs et à l’administration.' })
    const doc = docParId(db, args[0])
    if (!doc || doc.supprime) echec(config, 404, { detail: 'Document introuvable.' })
    if (u.role === 'MODERATEUR' && !perimetreContient(db, perimetresDe(db, u.id), doc)) {
      echec(config, 403, { detail: 'Ce document est hors de votre périmètre de modération.' })
    }
    if (doc.statut !== 'EN_ATTENTE') echec(config, 400, { detail: 'Ce document n’est pas en attente de validation.' })
    const corps = lireCorps(config)
    const decision = String(corps.decision || '')
    if (!['VALIDE', 'REJETE'].includes(decision)) echec(config, 400, { decision: ['Décision invalide.'] })
    const version = db.versions.find((v) => v.id === doc.currentVersionId)
    if (decision === 'REJETE') {
      if (String(corps.motif || '').trim().length < 5) echec(config, 400, { motif: ['Le motif de rejet est obligatoire (au moins 5 caractères).'] })
      doc.statut = 'REJETE'
      doc.motifRejet = String(corps.motif).trim()
      if (version) version.statut = 'REJETE'
      db.validations.push({ id: ++db.compteur.validations, documentId: doc.id, versionId: version?.id, moderateurId: u.id, decision: 'REJETE', motif: doc.motifRejet, dateDecision: maintenant() })
      notifier(db, doc.auteurId, 'DEPOT_REJETE', 'Dépôt rejeté', `« ${extrait(doc.titre, 60)} » a été rejeté : ${extrait(doc.motifRejet, 100)}`, `/documents/${doc.id}`)
      journaliser(db, u.id, 'REJET', 'DOCUMENT', doc.id, `Rejet du document « ${doc.titre} » : ${extrait(doc.motifRejet, 60)}.`)
    } else {
      doc.statut = 'VALIDE'
      doc.datePublication = maintenant()
      if (version) version.statut = 'VALIDE'
      db.validations.push({ id: ++db.compteur.validations, documentId: doc.id, versionId: version?.id, moderateurId: u.id, decision: 'VALIDE', motif: null, dateDecision: maintenant() })
      notifier(db, doc.auteurId, 'DEPOT_VALIDE', 'Dépôt validé', `Votre document « ${extrait(doc.titre, 60)} » a été validé et publié.`, `/documents/${doc.id}`)
      notifierAudiencePublication(db, doc, doc.auteurId)
      journaliser(db, u.id, 'VALIDATION', 'DOCUMENT', doc.id, `Validation du document « ${doc.titre} ».`)
    }
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, u))
  }],

  // ================================================================= annonces
  ['GET', /^\/annonces\/$/, (db, config, args, params) => {
    const u = utilisateurRequis(db, config)
    const boite = params.boite || 'recues'
    let liste
    if (boite === 'envoyees') liste = db.annonces.filter((a) => a.auteurId === u.id)
    else if (boite === 'toutes') {
      if (u.role !== 'ADMINISTRATEUR') echec(config, 403, { detail: 'Réservé à l’administration.' })
      liste = db.annonces.slice()
    } else {
      liste = db.annonces.filter((a) => destinatairesCible(db, a.typeCible, a.idCible, null).some((x) => x.id === u.id))
    }
    liste = liste.sort((a, b) => new Date(b.datePublication) - new Date(a.datePublication))
    const page = paginer(params, liste)
    return succes(config, { ...page, results: page.results.map((a) => serialiserAnnonce(db, a)) })
  }],

  ['POST', /^\/annonces\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    if (!['ENSEIGNANT', 'MODERATEUR', 'ADMINISTRATEUR'].includes(u.role)) echec(config, 403, { detail: 'Réservé aux enseignants, modérateurs et à l’administration.' })
    const corps = lireCorps(config)
    const titre = String(corps.titre || '').trim()
    const contenu = String(corps.contenu || '').trim()
    const typeCible = String(corps.typeCible || '')
    const erreurs = {}
    if (titre.length < 3) erreurs.titre = ['Le titre doit contenir au moins 3 caractères.']
    if (contenu.length < 3) erreurs.contenu = ['Le contenu de l’annonce est obligatoire.']
    const ciblesAutorisees = u.role === 'ADMINISTRATEUR' ? ['ECOLE', 'DEPARTEMENT', 'FILIERE', 'PROMOTION'] : ['DEPARTEMENT', 'FILIERE', 'PROMOTION']
    if (!ciblesAutorisees.includes(typeCible)) erreurs.typeCible = ['Cible invalide ou non autorisée pour votre rôle.']
    if (Object.keys(erreurs).length) echec(config, 400, erreurs)
    const idCible = typeCible === 'ECOLE' ? null : Number(corps.idCible)
    if (typeCible !== 'ECOLE' && !idCible) echec(config, 400, { idCible: ['Sélectionnez la cible de l’annonce.'] })
    if (u.role === 'MODERATEUR' && !cibleDansPerimetre(db, u, typeCible, idCible)) {
      echec(config, 403, { detail: 'Cette cible est hors de votre périmètre de modération.' })
    }
    const annonce = { id: ++db.compteur.annonces, auteurId: u.id, titre, contenu, typeCible, idCible, datePublication: maintenant() }
    db.annonces.push(annonce)
    destinatairesCible(db, typeCible, idCible, u.id).forEach((x) =>
      notifier(db, x.id, 'ANNONCE', `Annonce — ${extrait(titre, 70)}`, extrait(contenu, 160), '/notifications')
    )
    journaliser(db, u.id, 'ANNONCE', 'ANNONCE', annonce.id, `Publication de l’annonce « ${extrait(titre, 60)} ».`)
    sauverDb(db)
    return succes(config, serialiserAnnonce(db, annonce), 201)
  }],

  ['DELETE', /^\/annonces\/(\d+)\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const annonce = db.annonces.find((a) => a.id === Number(args[0]))
    if (!annonce) echec(config, 404, { detail: 'Annonce introuvable.' })
    if (u.role !== 'ADMINISTRATEUR' && annonce.auteurId !== u.id) echec(config, 403, { detail: 'Seul l’auteur ou l’administration peut supprimer cette annonce.' })
    db.annonces = db.annonces.filter((a) => a.id !== annonce.id)
    journaliser(db, u.id, 'SUPPRESSION_ANNONCE', 'ANNONCE', annonce.id, `Suppression de l’annonce « ${extrait(annonce.titre, 60)} ».`)
    sauverDb(db)
    return succes(config, null, 204)
  }],

  // ============================================================== notifications
  ['GET', /^\/notifications\/$/, (db, config, args, params) => {
    const u = utilisateurRequis(db, config)
    let liste = db.notifications.filter((n) => n.utilisateurId === u.id)
    if (params.nonLues === '1') liste = liste.filter((n) => !n.lu)
    liste = liste.sort((a, b) => new Date(b.date) - new Date(a.date))
    const page = paginer(params, liste)
    return succes(config, { ...page, results: page.results, nonLues: liste.filter((n) => !n.lu).length })
  }],

  ['POST', /^\/notifications\/(\d+)\/lue\/$/, (db, config, args) => {
    const u = utilisateurRequis(db, config)
    const n = db.notifications.find((x) => x.id === Number(args[0]) && x.utilisateurId === u.id)
    if (!n) echec(config, 404, { detail: 'Notification introuvable.' })
    n.lu = true
    sauverDb(db)
    return succes(config, n)
  }],

  ['POST', /^\/notifications\/tout-lu\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    db.notifications.filter((n) => n.utilisateurId === u.id).forEach((n) => {
      n.lu = true
    })
    sauverDb(db)
    return succes(config, { detail: 'Toutes les notifications ont été marquées comme lues.' })
  }],

  ['GET', /^\/notifications\/non-lues\/compteur\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    return succes(config, { total: db.notifications.filter((n) => n.utilisateurId === u.id && !n.lu).length })
  }],
]

// ------------------------------------------------------------- sérialiseurs locaux

function serialiserRequete(db, r) {
  const emetteur = db.utilisateurs.find((x) => x.id === r.emetteurId)
  const traiteePar = db.utilisateurs.find((x) => x.id === r.traiteeParId)
  let cibleLabel = null
  if (r.type === 'SUPPRESSION_DOCUMENT') {
    const doc = db.documents.find((d) => d.id === r.cibleId)
    cibleLabel = doc ? doc.titre : 'Document supprimé'
  } else {
    const cible = db.utilisateurs.find((x) => x.id === r.cibleId)
    cibleLabel = cible ? `${cible.prenom} ${cible.nom} (${cible.matricule})` : 'Compte supprimé'
  }
  return {
    id: r.id,
    type: r.type,
    cibleId: r.cibleId,
    cibleLabel,
    emetteur: emetteur ? { id: emetteur.id, nomComplet: [emetteur.prenom, emetteur.nom].filter(Boolean).join(' ') } : null,
    motif: r.motif,
    statut: r.statut,
    decisionAdmin: r.decisionAdmin,
    decisionMotif: r.decisionMotif,
    traiteePar: traiteePar ? { id: traiteePar.id, nomComplet: [traiteePar.prenom, traiteePar.nom].filter(Boolean).join(' ') } : null,
    date: r.date,
  }
}

function serialiserAnnonce(db, a) {
  const auteur = db.utilisateurs.find((x) => x.id === a.auteurId)
  return { ...a, auteur: auteur ? { id: auteur.id, nomComplet: [auteur.prenom, auteur.nom].filter(Boolean).join(' '), role: auteur.role } : null }
}

function cibleDansPerimetre(db, u, typeCible, idCible) {
  const peri = perimetresDe(db, u.id)
  if (typeCible === 'DEPARTEMENT') return peri.some((p) => p.typePerimetre === 'DEPARTEMENT' && p.idCible === idCible)
  if (typeCible === 'FILIERE') {
    const f = filiereParId(db, idCible)
    return peri.some((p) => (p.typePerimetre === 'DEPARTEMENT' && f && f.departementId === p.idCible) || (p.typePerimetre === 'FILIERE' && p.idCible === idCible))
  }
  if (typeCible === 'PROMOTION') {
    const promo = db.promotions.find((p) => p.id === idCible)
    const f = promo ? filiereParId(db, promo.filiereId) : null
    return peri.some((p) => (p.typePerimetre === 'DEPARTEMENT' && f && f.departementId === p.idCible) || (p.typePerimetre === 'FILIERE' && f && f.id === p.idCible))
  }
  return false
}
