/**
 * Routes d’administration : comptes, modérateurs, requêtes, documents,
 * commentaires, signalements, structure académique et journal d’activités.
 */

import {
  succes, echec, lireCorps, utilisateurRequis, paginer, journaliser, maintenant,
  serialiserUtilisateur, serialiserDocument, filtrerDocuments, filiereParId,
  departementDuDoc, nbDocumentsValides, notifier, extrait, slugifier,
} from './helpers'
import { sauverDb } from './db'
import { LIBELLES_ROLES } from '../../utils/roles'

function exigerAdmin(db, config) {
  const u = utilisateurRequis(db, config)
  if (u.role !== 'ADMINISTRATEUR') echec(config, 403, { detail: 'Accès réservé à l’administration.' })
  return u
}

function requeteParId(db, id) {
  return db.requetes.find((r) => r.id === Number(id)) || null
}

function serialiserRequete(db, r) {
  const emetteur = db.utilisateurs.find((x) => x.id === r.emetteurId)
  const traiteePar = db.utilisateurs.find((x) => x.id === r.traiteeParId)
  let cibleLabel = null
  if (r.type === 'SUPPRESSION_DOCUMENT') {
    const doc = db.documents.find((d) => d.id === r.cibleId)
    cibleLabel = doc ? doc.titre : 'Document déjà supprimé'
  } else {
    const cible = db.utilisateurs.find((x) => x.id === r.cibleId)
    cibleLabel = cible ? `${cible.prenom} ${cible.nom} (${cible.matricule})` : 'Compte déjà supprimé'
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

export default [
  // ================================================================== comptes
  ['GET', /^\/admin\/comptes\/$/, (db, config, args, params) => {
    exigerAdmin(db, config)
    let liste = db.utilisateurs.filter((x) => x.statutCompte !== 'SUPPRIME' || params.inclureSupprimes === '1')
    if (params.role) liste = liste.filter((x) => x.role === params.role)
    if (params.statut) liste = liste.filter((x) => x.statutCompte === params.statut)
    if (params.q) {
      const q = String(params.q).toLowerCase()
      liste = liste.filter((x) => `${x.prenom} ${x.nom} ${x.matricule} ${x.email}`.toLowerCase().includes(q))
    }
    liste = liste.sort((a, b) => `${a.nom}`.localeCompare(`${b.nom}`, 'fr'))
    const page = paginer(params, liste)
    return succes(config, { ...page, results: page.results.map((x) => serialiserUtilisateur(db, x, true)) })
  }],

  ['POST', /^\/admin\/comptes\/$/, (db, config) => {
    const admin = exigerAdmin(db, config)
    const corps = lireCorps(config)
    const erreurs = {}
    for (const champ of ['prenom', 'nom', 'matricule', 'email', 'motDePasse', 'role']) {
      if (corps[champ] == null || String(corps[champ]).trim() === '') erreurs[champ] = ['Ce champ est obligatoire.']
    }
    if (!erreurs.role && !Object.keys(LIBELLES_ROLES).includes(corps.role)) erreurs.role = ['Rôle invalide.']
    const matricule = String(corps.matricule || '').trim()
    if (!erreurs.matricule && db.utilisateurs.some((x) => x.matricule.toLowerCase() === matricule.toLowerCase())) erreurs.matricule = ['Ce matricule est déjà utilisé.']
    const email = String(corps.email || '').trim().toLowerCase()
    if (!erreurs.email && !/^\S+@\S+\.\S+$/.test(email)) erreurs.email = ['Adresse e-mail invalide.']
    if (!erreurs.email && db.utilisateurs.some((x) => x.email.toLowerCase() === email)) erreurs.email = ['Cette adresse e-mail est déjà utilisée.']
    if (!erreurs.motDePasse && String(corps.motDePasse).length < 8) erreurs.motDePasse = ['Le mot de passe doit contenir au moins 8 caractères.']
    const estEtudiant = corps.role === 'ETUDIANT'
    const filiere = filiereParId(db, corps.filiereId)
    if (estEtudiant && !filiere) erreurs.filiereId = ['Filière obligatoire pour un compte étudiant.']
    const promotion = db.promotions.find((p) => p.id === Number(corps.promotionId))
    if (estEtudiant && !promotion) erreurs.promotionId = ['Promotion obligatoire pour un compte étudiant.']
    if (filiere && promotion && promotion.filiereId !== filiere.id) erreurs.promotionId = ['Cette promotion ne appartient pas à la filière choisie.']
    if (Object.keys(erreurs).length) echec(config, 400, erreurs)
    const utilisateur = {
      id: ++db.compteur.utilisateurs,
      prenom: String(corps.prenom).trim(),
      nom: String(corps.nom).trim(),
      matricule,
      email,
      motDePasse: String(corps.motDePasse),
      role: corps.role,
      statutCompte: 'ACTIF',
      filiereId: estEtudiant ? filiere.id : null,
      promotionId: estEtudiant && promotion ? promotion.id : null,
      departementId: !estEtudiant && corps.departementId ? Number(corps.departementId) : null,
      rolePrecedent: null,
      dateInscription: maintenant(),
    }
    db.utilisateurs.push(utilisateur)
    journaliser(db, admin.id, 'CREATION_COMPTE', 'UTILISATEUR', utilisateur.id, `Création du compte ${corps.role} de ${utilisateur.prenom} ${utilisateur.nom} (${matricule}).`)
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, utilisateur, true), 201)
  }],

  ['PATCH', /^\/admin\/comptes\/(\d+)\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const cible = db.utilisateurs.find((x) => x.id === Number(args[0]) && x.statutCompte !== 'SUPPRIME')
    if (!cible) echec(config, 404, { detail: 'Compte introuvable.' })
    if (cible.id === admin.id) echec(config, 400, { detail: 'Un administrateur ne peut pas modifier son propre rôle ou statut.' })
    const corps = lireCorps(config)
    if (corps.role && corps.role !== cible.role) {
      if (!Object.keys(LIBELLES_ROLES).includes(corps.role)) echec(config, 400, { role: ['Rôle invalide.'] })
      if (corps.role === 'MODERATEUR' && cible.role !== 'MODERATEUR' && !cible.rolePrecedent) cible.rolePrecedent = cible.role
      cible.role = corps.role
      if (corps.role !== 'MODERATEUR') db.perimetres = db.perimetres.filter((p) => p.utilisateurId !== cible.id)
      journaliser(db, admin.id, 'MODIFICATION_ROLE', 'UTILISATEUR', cible.id, `Rôle de ${cible.prenom} ${cible.nom} changé en ${LIBELLES_ROLES[corps.role]}.`)
    }
    if (corps.statutCompte && corps.statutCompte !== cible.statutCompte) {
      if (!['ACTIF', 'SUSPENDU', 'EN_ATTENTE_VALIDATION'].includes(corps.statutCompte)) echec(config, 400, { statutCompte: ['Statut invalide.'] })
      cible.statutCompte = corps.statutCompte
      journaliser(
        db, admin.id,
        corps.statutCompte === 'SUSPENDU' ? 'SUSPENSION' : 'REACTIVATION',
        'UTILISATEUR', cible.id,
        `${corps.statutCompte === 'SUSPENDU' ? 'Suspension' : 'Réactivation'} du compte de ${cible.prenom} ${cible.nom}.`
      )
    }
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, cible, true))
  }],

  ['POST', /^\/admin\/comptes\/(\d+)\/valider-enseignant\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const cible = db.utilisateurs.find((x) => x.id === Number(args[0]))
    if (!cible || cible.role !== 'ENSEIGNANT') echec(config, 404, { detail: 'Compte enseignant introuvable.' })
    if (cible.statutCompte !== 'EN_ATTENTE_VALIDATION') echec(config, 400, { detail: 'Ce compte n’est pas en attente de validation.' })
    cible.statutCompte = 'ACTIF'
    notifier(db, cible.id, 'COMPTE_VALIDE', 'Compte enseignant validé', 'Votre compte a été validé par l’administration. Vous pouvez maintenant déposer des documents.', '/depot')
    journaliser(db, admin.id, 'VALIDATION_ENSEIGNANT', 'UTILISATEUR', cible.id, `Validation du compte enseignant de ${cible.prenom} ${cible.nom}.`)
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, cible, true))
  }],

  ['DELETE', /^\/admin\/comptes\/(\d+)\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const cible = db.utilisateurs.find((x) => x.id === Number(args[0]) && x.statutCompte !== 'SUPPRIME')
    if (!cible) echec(config, 404, { detail: 'Compte introuvable.' })
    if (cible.id === admin.id) echec(config, 400, { detail: 'Un administrateur ne peut pas supprimer son propre compte.' })
    cible.statutCompte = 'SUPPRIME'
    journaliser(db, admin.id, 'SUPPRESSION_COMPTE', 'UTILISATEUR', cible.id, `Suppression du compte de ${cible.prenom} ${cible.nom} (${cible.matricule}).`)
    sauverDb(db)
    return succes(config, null, 204)
  }],

  // ============================================================== modérateurs
  ['GET', /^\/admin\/moderateurs\/$/, (db, config) => {
    exigerAdmin(db, config)
    const entites = db.utilisateurs
      .filter((x) => x.role === 'MODERATEUR')
      .map((x) => serialiserUtilisateur(db, x, true))
    return succes(config, { results: entites, count: entites.length })
  }],

  ['POST', /^\/admin\/moderateurs\/$/, (db, config) => {
    const admin = exigerAdmin(db, config)
    const corps = lireCorps(config)
    const cible = db.utilisateurs.find((x) => x.id === Number(corps.utilisateurId) && x.statutCompte !== 'SUPPRIME')
    if (!cible) echec(config, 404, { detail: 'Utilisateur introuvable.' })
    if (cible.role === 'ADMINISTRATEUR') echec(config, 400, { detail: 'Un administrateur ne peut pas être désigné modérateur.' })
    const typePerimetre = String(corps.typePerimetre || '')
    if (!['DEPARTEMENT', 'FILIERE', 'TRONC_COMMUN'].includes(typePerimetre)) echec(config, 400, { typePerimetre: ['Type de périmètre invalide.'] })
    let idCible = null
    if (typePerimetre === 'DEPARTEMENT') {
      if (!db.departements.some((d) => d.id === Number(corps.idCible))) echec(config, 400, { idCible: ['Département inconnu.'] })
      idCible = Number(corps.idCible)
    } else if (typePerimetre === 'FILIERE') {
      if (!db.filieres.some((f) => f.id === Number(corps.idCible))) echec(config, 400, { idCible: ['Filière inconnue.'] })
      idCible = Number(corps.idCible)
    }
    if (cible.role !== 'MODERATEUR') {
      cible.rolePrecedent = cible.role
      cible.role = 'MODERATEUR'
    }
    db.perimetres = db.perimetres.filter((p) => p.utilisateurId !== cible.id)
    db.perimetres.push({ id: ++db.compteur.perimetres, utilisateurId: cible.id, typePerimetre, idCible, dateDesignation: maintenant() })
    notifier(db, cible.id, 'COMPTE_VALIDE', 'Modérateur désigné', 'Vous avez été désigné modérateur. La bannette de validation est disponible dans votre menu.', '/moderation/documents')
    journaliser(db, admin.id, 'DESIGNATION_MODERATEUR', 'UTILISATEUR', cible.id, `Désignation de ${cible.prenom} ${cible.nom} comme modérateur (périmètre : ${typePerimetre === 'TRONC_COMMUN' ? 'tronc commun' : `cible n° ${idCible}`}).`)
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, cible, true), 201)
  }],

  ['DELETE', /^\/admin\/moderateurs\/(\d+)\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const cible = db.utilisateurs.find((x) => x.id === Number(args[0]) && x.role === 'MODERATEUR')
    if (!cible) echec(config, 404, { detail: 'Modérateur introuvable.' })
    cible.role = cible.rolePrecedent || 'ETUDIANT'
    cible.rolePrecedent = null
    db.perimetres = db.perimetres.filter((p) => p.utilisateurId !== cible.id)
    notifier(db, cible.id, 'COMPTE_VALIDE', 'Rôle modérateur retiré', 'Votre rôle de modérateur a été retiré par l’administration.', '/profil')
    journaliser(db, admin.id, 'REVOCATION_MODERATEUR', 'UTILISATEUR', cible.id, `Révocation du rôle de modérateur de ${cible.prenom} ${cible.nom}.`)
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, cible, true))
  }],

  // ================================================================= requêtes
  ['GET', /^\/admin\/requetes\/$/, (db, config, args, params) => {
    exigerAdmin(db, config)
    let liste = db.requetes.slice()
    if (params.statut) liste = liste.filter((r) => r.statut === params.statut)
    liste = liste.sort((a, b) => new Date(b.date) - new Date(a.date))
    const page = paginer(params, liste)
    return succes(config, { ...page, results: page.results.map((r) => serialiserRequete(db, r)) })
  }],

  ['POST', /^\/admin\/requetes\/(\d+)\/traiter\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const requete = requeteParId(db, args[0])
    if (!requete) echec(config, 404, { detail: 'Requête introuvable.' })
    if (requete.statut !== 'EN_ATTENTE') echec(config, 400, { detail: 'Cette requête a déjà été traitée.' })
    const corps = lireCorps(config)
    const acceptee = Boolean(corps.acceptee)
    if (!acceptee && String(corps.motif || '').trim().length < 3) {
      echec(config, 400, { motif: ['Un motif est obligatoire pour refuser une requête.'] })
    }
    requete.statut = acceptee ? 'TRAITEE' : 'REJETEE'
    requete.decisionAdmin = acceptee ? 'ACCEPTA' : 'REFUSA'
    requete.decisionMotif = String(corps.motif || '').trim() || null
    requete.traiteeParId = admin.id
    let detailJournal = ''
    if (acceptee) {
      if (requete.type === 'SUPPRESSION_DOCUMENT') {
        const doc = db.documents.find((d) => d.id === requete.cibleId)
        if (doc && !doc.supprime) {
          doc.supprime = true
          doc.dateSuppression = maintenant()
          detailJournal = ` ; document « ${doc.titre} » supprimé`
          journaliser(db, admin.id, 'SUPPRESSION_DOCUMENT', 'DOCUMENT', doc.id, `Suppression suite à la requête n° ${requete.id} : « ${doc.titre} ».`)
        }
      } else {
        const cible = db.utilisateurs.find((x) => x.id === requete.cibleId)
        if (cible && cible.statutCompte !== 'SUPPRIME') {
          cible.statutCompte = 'SUPPRIME'
          detailJournal = ` ; compte de ${cible.prenom} ${cible.nom} supprimé`
          journaliser(db, admin.id, 'SUPPRESSION_COMPTE', 'UTILISATEUR', cible.id, `Suppression suite à la requête n° ${requete.id}.`)
        }
      }
    }
    notifier(db, requete.emetteurId, 'REQUETE_TRAITEE', acceptee ? 'Requête acceptée' : 'Requête refusée', acceptee ? `Votre suggestion a été acceptée et appliquée.${requete.decisionMotif ? ` Motif : ${extrait(requete.decisionMotif, 90)}` : ''}` : `Votre suggestion a été refusée. Motif : ${extrait(requete.decisionMotif, 120)}`, '/notifications')
    journaliser(db, admin.id, 'REQUETE_TRAITEE', 'REQUETE', requete.id, `Requête n° ${requete.id} ${acceptee ? 'acceptée' : 'refusée'}${detailJournal}.`)
    sauverDb(db)
    return succes(config, serialiserRequete(db, requete))
  }],

  // ================================================================= documents
  ['GET', /^\/admin\/documents\/$/, (db, config, args, params) => {
    const admin = exigerAdmin(db, config)
    const liste = filtrerDocuments(db, admin, { ...params, scope: 'admin' }, config)
    const page = paginer(params, liste)
    return succes(config, { ...page, results: page.results.map((d) => serialiserDocument(db, d, admin)) })
  }],

  ['POST', /^\/admin\/documents\/(\d+)\/supprimer\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const doc = db.documents.find((d) => d.id === Number(args[0]) && !d.supprime)
    if (!doc) echec(config, 404, { detail: 'Document introuvable.' })
    doc.supprime = true
    doc.dateSuppression = maintenant()
    journaliser(db, admin.id, 'SUPPRESSION_DOCUMENT', 'DOCUMENT', doc.id, `Suppression de « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, admin))
  }],

  ['POST', /^\/admin\/documents\/(\d+)\/restaurer\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const doc = db.documents.find((d) => d.id === Number(args[0]) && d.supprime)
    if (!doc) echec(config, 404, { detail: 'Document introuvable dans la corbeille.' })
    doc.supprime = false
    doc.dateSuppression = null
    journaliser(db, admin.id, 'RESTAURATION_DOCUMENT', 'DOCUMENT', doc.id, `Restauration de « ${doc.titre} ».`)
    sauverDb(db)
    return succes(config, serialiserDocument(db, doc, admin))
  }],

  // =============================================================== commentaires
  ['GET', /^\/admin\/commentaires\/$/, (db, config, args, params) => {
    exigerAdmin(db, config)
    let liste = db.commentaires.slice()
    if (params.statut) liste = liste.filter((c) => c.statutModeration === params.statut)
    if (params.signale === '1') {
      const idsSignales = new Set(db.signalements.filter((s) => s.cibleType === 'COMMENTAIRE' && s.statut === 'EN_ATTENTE').map((s) => s.cibleId))
      liste = liste.filter((c) => idsSignales.has(c.id))
    }
    liste = liste.sort((a, b) => new Date(b.date) - new Date(a.date))
    const page = paginer(params, liste)
    return succes(config, {
      ...page,
      results: page.results.map((c) => {
        const auteur = db.utilisateurs.find((x) => x.id === c.auteurId)
        const doc = db.documents.find((d) => d.id === c.documentId)
        return {
          id: c.id,
          documentId: c.documentId,
          documentTitre: doc ? doc.titre : '—',
          auteur: auteur ? { id: auteur.id, nomComplet: [auteur.prenom, auteur.nom].filter(Boolean).join(' ') } : null,
          contenu: c.contenu,
          statutModeration: c.statutModeration,
          nbSignalements: db.signalements.filter((s) => s.cibleType === 'COMMENTAIRE' && s.cibleId === c.id && s.statut === 'EN_ATTENTE').length,
          date: c.date,
        }
      }),
    })
  }],

  ['POST', /^\/admin\/commentaires\/(\d+)\/masquer\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const c = db.commentaires.find((x) => x.id === Number(args[0]))
    if (!c) echec(config, 404, { detail: 'Commentaire introuvable.' })
    c.statutModeration = 'REJETE'
    journaliser(db, admin.id, 'MASQUAGE_COMMENTAIRE', 'COMMENTAIRE', c.id, 'Masquage d’un commentaire.')
    sauverDb(db)
    return succes(config, { detail: 'Commentaire masqué.' })
  }],

  ['POST', /^\/admin\/commentaires\/(\d+)\/demasquer\/$/, (db, config, args) => {
    exigerAdmin(db, config)
    const c = db.commentaires.find((x) => x.id === Number(args[0]))
    if (!c) echec(config, 404, { detail: 'Commentaire introuvable.' })
    c.statutModeration = 'VALIDE'
    journaliser(db, admin.id, 'DEMASQUAGE_COMMENTAIRE', 'COMMENTAIRE', c.id, 'Démasquage d’un commentaire.')
    sauverDb(db)
    return succes(config, { detail: 'Commentaire de nouveau visible.' })
  }],

  ['DELETE', /^\/admin\/commentaires\/(\d+)\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const c = db.commentaires.find((x) => x.id === Number(args[0]))
    if (!c) echec(config, 404, { detail: 'Commentaire introuvable.' })
    db.commentaires = db.commentaires.filter((x) => x.id !== c.id)
    db.signalements = db.signalements.filter((s) => !(s.cibleType === 'COMMENTAIRE' && s.cibleId === c.id))
    journaliser(db, admin.id, 'SUPPRESSION_COMMENTAIRE', 'COMMENTAIRE', c.id, 'Suppression d’un commentaire.')
    sauverDb(db)
    return succes(config, null, 204)
  }],

  // ================================================================ signalements
  ['GET', /^\/admin\/signalements\/$/, (db, config, args, params) => {
    exigerAdmin(db, config)
    let liste = db.signalements.slice()
    if (params.statut) liste = liste.filter((s) => s.statut === params.statut)
    liste = liste.sort((a, b) => new Date(b.date) - new Date(a.date))
    const page = paginer(params, liste)
    return succes(config, {
      ...page,
      results: page.results.map((s) => {
        const signaleur = db.utilisateurs.find((x) => x.id === s.signaleurId)
        let cibleLabel = '—'
        if (s.cibleType === 'DOCUMENT') cibleLabel = db.documents.find((d) => d.id === s.cibleId)?.titre || '—'
        else cibleLabel = db.commentaires.find((c) => c.id === s.cibleId)?.contenu?.slice(0, 80) || '—'
        return { ...s, signaleur: signaleur ? { id: signaleur.id, nomComplet: [signaleur.prenom, signaleur.nom].filter(Boolean).join(' ') } : null, cibleLabel }
      }),
    })
  }],

  ['POST', /^\/admin\/signalements\/(\d+)\/traiter\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const s = db.signalements.find((x) => x.id === Number(args[0]))
    if (!s) echec(config, 404, { detail: 'Signalement introuvable.' })
    if (s.statut !== 'EN_ATTENTE') echec(config, 400, { detail: 'Ce signalement a déjà été traité.' })
    const corps = lireCorps(config)
    const action = String(corps.action || '')
    if (!['CLASSER_SANS_SUITE', 'MASQUER_COMMENTAIRE'].includes(action)) echec(config, 400, { action: ['Action invalide.'] })
    if (action === 'MASQUER_COMMENTAIRE') {
      if (s.cibleType !== 'COMMENTAIRE') echec(config, 400, { detail: 'Cette action ne s’applique qu’à un commentaire.' })
      const c = db.commentaires.find((x) => x.id === s.cibleId)
      if (c) c.statutModeration = 'REJETE'
    }
    s.statut = 'TRAITEE'
    s.decision = action === 'MASQUER_COMMENTAIRE' ? 'Commentaire masqué' : 'Classé sans suite'
    journaliser(db, admin.id, 'SIGNALEMENT_TRAITE', s.cibleType, s.cibleId, `Signalement traité : ${s.decision}.`)
    sauverDb(db)
    return succes(config, s)
  }],

  // ======================================================= structure académique
  ['POST', /^\/admin\/structure\/departements\/$/, (db, config) => {
    const admin = exigerAdmin(db, config)
    const corps = lireCorps(config)
    const code = String(corps.code || '').trim().toUpperCase()
    const nom = String(corps.nom || '').trim()
    if (code.length < 2) echec(config, 400, { code: ['Code du département requis (2 caractères minimum).'] })
    if (nom.length < 3) echec(config, 400, { nom: ['Nom du département requis.'] })
    if (db.departements.some((d) => d.code === code)) echec(config, 400, { code: ['Ce code de département existe déjà.'] })
    const departement = { id: ++db.compteur.departements, code, nom, chefId: corps.chefId ? Number(corps.chefId) : null }
    db.departements.push(departement)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'DEPARTEMENT', departement.id, `Création du département ${nom}.`)
    sauverDb(db)
    return succes(config, departement, 201)
  }],

  ['PATCH', /^\/admin\/structure\/departements\/(\d+)\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const d = db.departements.find((x) => x.id === Number(args[0]))
    if (!d) echec(config, 404, { detail: 'Département introuvable.' })
    const corps = lireCorps(config)
    if (corps.code) {
      const code = String(corps.code).trim().toUpperCase()
      if (db.departements.some((x) => x.code === code && x.id !== d.id)) echec(config, 400, { code: ['Ce code de département existe déjà.'] })
      d.code = code
    }
    if (corps.nom) d.nom = String(corps.nom).trim()
    if (corps.chefId !== undefined) d.chefId = corps.chefId ? Number(corps.chefId) : null
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'DEPARTEMENT', d.id, `Modification du département ${d.nom}.`)
    sauverDb(db)
    return succes(config, d)
  }],

  ['DELETE', /^\/admin\/structure\/departements\/(\d+)\/$/, (db, config, args) => {
    const admin = exigerAdmin(db, config)
    const d = db.departements.find((x) => x.id === Number(args[0]))
    if (!d) echec(config, 404, { detail: 'Département introuvable.' })
    if (db.filieres.some((f) => f.departementId === d.id)) echec(config, 400, { detail: 'Impossible de supprimer : des filières sont rattachées à ce département.' })
    db.departements = db.departements.filter((x) => x.id !== d.id)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'DEPARTEMENT', d.id, `Suppression du département ${d.nom}.`)
    sauverDb(db)
    return succes(config, null, 204)
  }],

  ['POST', /^\/admin\/structure\/filieres\/$/, (db, config) => {
    exigerAdmin(db, config)
    const corps = lireCorps(config)
    const code = String(corps.code || '').trim().toUpperCase()
    const nom = String(corps.nom || '').trim()
    if (code.length < 2) echec(config, 400, { code: ['Code de la filière requis.'] })
    if (nom.length < 3) echec(config, 400, { nom: ['Nom de la filière requis.'] })
    if (db.filieres.some((f) => f.code === code)) echec(config, 400, { code: ['Ce code de filière existe déjà.'] })
    const filiere = { id: ++db.compteur.filieres, code, nom, departementId: corps.departementId ? Number(corps.departementId) : null }
    db.filieres.push(filiere)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'FILIERE', filiere.id, `Création de la filière ${nom}.`)
    sauverDb(db)
    return succes(config, filiere, 201)
  }],

  ['PATCH', /^\/admin\/structure\/filieres\/(\d+)\/$/, (db, config, args) => {
    exigerAdmin(db, config)
    const f = db.filieres.find((x) => x.id === Number(args[0]))
    if (!f) echec(config, 404, { detail: 'Filière introuvable.' })
    const corps = lireCorps(config)
    if (corps.code) {
      const code = String(corps.code).trim().toUpperCase()
      if (db.filieres.some((x) => x.code === code && x.id !== f.id)) echec(config, 400, { code: ['Ce code de filière existe déjà.'] })
      f.code = code
    }
    if (corps.nom) f.nom = String(corps.nom).trim()
    if (corps.departementId !== undefined) f.departementId = corps.departementId ? Number(corps.departementId) : null
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'FILIERE', f.id, `Modification de la filière ${f.nom}.`)
    sauverDb(db)
    return succes(config, f)
  }],

  ['DELETE', /^\/admin\/structure\/filieres\/(\d+)\/$/, (db, config, args) => {
    exigerAdmin(db, config)
    const f = db.filieres.find((x) => x.id === Number(args[0]))
    if (!f) echec(config, 404, { detail: 'Filière introuvable.' })
    if (db.promotions.some((p) => p.filiereId === f.id) || db.documents.some((d) => d.filiereId === f.id)) {
      echec(config, 400, { detail: 'Impossible de supprimer : des promotions ou des documents y sont rattachés.' })
    }
    db.filieres = db.filieres.filter((x) => x.id !== f.id)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'FILIERE', f.id, `Suppression de la filière ${f.nom}.`)
    sauverDb(db)
    return succes(config, null, 204)
  }],

  ['POST', /^\/admin\/structure\/promotions\/$/, (db, config) => {
    exigerAdmin(db, config)
    const corps = lireCorps(config)
    const filiere = filiereParId(db, corps.filiereId)
    if (!filiere) echec(config, 400, { filiereId: ['Filière inconnue.'] })
    const niveau = String(corps.niveau || '').trim()
    if (!['CP1', 'CP2', 'ING1', 'ING2', 'ING3', 'M1', 'M2'].includes(niveau)) echec(config, 400, { niveau: ['Niveau invalide.'] })
    const annee = String(corps.anneeAcademique || '').trim()
    if (!/^\d{4}-\d{4}$/.test(annee)) echec(config, 400, { anneeAcademique: ["Format attendu : 2026-2027"] })
    if (db.promotions.some((p) => p.filiereId === filiere.id && p.niveau === niveau && p.anneeAcademique === annee)) {
      echec(config, 400, { detail: 'Cette promotion existe déjà pour cette filière et cette année.' })
    }
    const promotion = { id: ++db.compteur.promotions, filiereId: filiere.id, niveau, anneeAcademique: annee, code: `${filiere.code}-${niveau}-${annee.slice(0, 4)}` }
    db.promotions.push(promotion)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'PROMOTION', promotion.id, `Création de la promotion ${promotion.code}.`)
    sauverDb(db)
    return succes(config, promotion, 201)
  }],

  ['DELETE', /^\/admin\/structure\/promotions\/(\d+)\/$/, (db, config, args) => {
    exigerAdmin(db, config)
    const p = db.promotions.find((x) => x.id === Number(args[0]))
    if (!p) echec(config, 404, { detail: 'Promotion introuvable.' })
    if (db.documents.some((d) => d.promotionId === p.id) || db.utilisateurs.some((u) => u.promotionId === p.id)) {
      echec(config, 400, { detail: 'Impossible de supprimer : des documents ou des comptes y sont rattachés.' })
    }
    db.promotions = db.promotions.filter((x) => x.id !== p.id)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'PROMOTION', p.id, `Suppression de la promotion ${p.code}.`)
    sauverDb(db)
    return succes(config, null, 204)
  }],

  ['POST', /^\/admin\/structure\/modules\/$/, (db, config) => {
    exigerAdmin(db, config)
    const corps = lireCorps(config)
    const filiere = filiereParId(db, corps.filiereId)
    if (!filiere) echec(config, 400, { filiereId: ['Filière inconnue.'] })
    const code = String(corps.code || '').trim().toUpperCase()
    const intitule = String(corps.intitule || '').trim()
    if (code.length < 2) echec(config, 400, { code: ['Code du module requis.'] })
    if (intitule.length < 3) echec(config, 400, { intitule: ['Intitulé du module requis.'] })
    if (db.modules.some((m) => m.code === code && m.filiereId === filiere.id)) echec(config, 400, { code: ['Ce code de module existe déjà pour cette filière.'] })
    const moduleDoc = { id: ++db.compteur.modules, filiereId: filiere.id, code, intitule }
    db.modules.push(moduleDoc)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'MODULE', moduleDoc.id, `Création du module ${intitule}.`)
    sauverDb(db)
    return succes(config, moduleDoc, 201)
  }],

  ['DELETE', /^\/admin\/structure\/modules\/(\d+)\/$/, (db, config, args) => {
    exigerAdmin(db, config)
    const m = db.modules.find((x) => x.id === Number(args[0]))
    if (!m) echec(config, 404, { detail: 'Module introuvable.' })
    if (db.documents.some((d) => d.moduleId === m.id)) echec(config, 400, { detail: 'Impossible de supprimer : des documents sont rattachés à ce module.' })
    db.modules = db.modules.filter((x) => x.id !== m.id)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'MODULE', m.id, `Suppression du module ${m.intitule}.`)
    sauverDb(db)
    return succes(config, null, 204)
  }],

  ['POST', /^\/admin\/structure\/types-documents\/$/, (db, config) => {
    exigerAdmin(db, config)
    const corps = lireCorps(config)
    const code = String(corps.code || '').trim().toUpperCase()
    const libelle = String(corps.libelle || '').trim()
    if (code.length < 2) echec(config, 400, { code: ['Code du type requis.'] })
    if (libelle.length < 3) echec(config, 400, { libelle: ['Libellé du type requis.'] })
    if (db.types.some((t) => t.code === code)) echec(config, 400, { code: ['Ce code de type existe déjà.'] })
    const visibilite = ['PUBLIC', 'FILIERE', 'PROMOTION', 'DEPARTEMENT', 'RESTREINT'].includes(corps.visibiliteDefaut) ? corps.visibiliteDefaut : 'PUBLIC'
    const type = { id: ++db.compteur.types, code, libelle, visibiliteDefaut: visibilite, description: null }
    db.types.push(type)
    (corps.extensions || []).forEach((codeExt) => {
      const ext = db.extensions.find((e) => e.code === codeExt)
      if (ext) db.regles.push({ idType: type.id, idExtension: ext.id })
    })
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'TYPE_DOCUMENT', type.id, `Création du type de document ${libelle}.`)
    sauverDb(db)
    return succes(config, type, 201)
  }],

  ['PATCH', /^\/admin\/structure\/types-documents\/(\d+)\/$/, (db, config, args) => {
    exigerAdmin(db, config)
    const t = db.types.find((x) => x.id === Number(args[0]))
    if (!t) echec(config, 404, { detail: 'Type de document introuvable.' })
    const corps = lireCorps(config)
    if (corps.libelle) t.libelle = String(corps.libelle).trim()
    if (corps.visibiliteDefaut && ['PUBLIC', 'FILIERE', 'PROMOTION', 'DEPARTEMENT', 'RESTREINT'].includes(corps.visibiliteDefaut)) t.visibiliteDefaut = corps.visibiliteDefaut
    if (corps.extensions) {
      db.regles = db.regles.filter((r) => r.idType !== t.id)
      corps.extensions.forEach((codeExt) => {
        const ext = db.extensions.find((e) => e.code === codeExt)
        if (ext) db.regles.push({ idType: t.id, idExtension: ext.id })
      })
    }
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'TYPE_DOCUMENT', t.id, `Modification du type de document ${t.libelle}.`)
    sauverDb(db)
    return succes(config, t)
  }],

  ['DELETE', /^\/admin\/structure\/types-documents\/(\d+)\/$/, (db, config, args) => {
    exigerAdmin(db, config)
    const t = db.types.find((x) => x.id === Number(args[0]))
    if (!t) echec(config, 404, { detail: 'Type de document introuvable.' })
    if (db.documents.some((d) => d.typeId === t.id)) echec(config, 400, { detail: 'Impossible de supprimer : des documents utilisent ce type.' })
    db.types = db.types.filter((x) => x.id !== t.id)
    db.regles = db.regles.filter((r) => r.idType !== t.id)
    journaliser(db, admin.id, 'MODIFICATION_STRUCTURE', 'TYPE_DOCUMENT', t.id, `Suppression du type de document ${t.libelle}.`)
    sauverDb(db)
    return succes(config, null, 204)
  }],

  // ==================================================================== journal
  ['GET', /^\/admin\/journal\/$/, (db, config, args, params) => {
    exigerAdmin(db, config)
    let liste = db.journal.slice()
    if (params.utilisateur) liste = liste.filter((e) => e.utilisateurId === Number(params.utilisateur))
    if (params.action) liste = liste.filter((e) => e.action === params.action)
    if (params.debut) liste = liste.filter((e) => new Date(e.date) >= new Date(params.debut))
    if (params.fin) liste = liste.filter((e) => new Date(e.date) <= new Date(`${params.fin}T23:59:59`))
    liste = liste.sort((a, b) => new Date(b.date) - new Date(a.date))
    const page = paginer(params, liste)
    const actions = [...new Set(db.journal.map((e) => e.action))].sort()
    return succes(config, {
      ...page,
      actions,
      results: page.results.map((e) => {
        const utilisateur = db.utilisateurs.find((x) => x.id === e.utilisateurId)
        return { ...e, utilisateur: utilisateur ? { id: utilisateur.id, nomComplet: [utilisateur.prenom, utilisateur.nom].filter(Boolean).join(' '), role: utilisateur.role } : null }
      }),
    })
  }],
]
