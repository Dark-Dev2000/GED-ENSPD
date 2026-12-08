/**
 * Routes d’authentification, de référentiels et de navigation de l’explorateur.
 */

import {
  succes, echec, lireCorps, utilisateurRequis, journaliser, maintenant,
  serialiserUtilisateur, filiereParId, departementDuDoc, nbDocumentsValides, ordreNiveau,
  extensionsAutorisees,
} from './helpers'
import { emettreJetons, verifierJeton } from './jetons'
import { sauverDb } from './db'
import { normaliser } from '../../utils/formats'

export default [
  // ============================================================ authentification
  ['POST', /^\/auth\/inscription\/$/, (db, config) => {
    const corps = lireCorps(config)
    const erreurs = {}
    for (const champ of ['prenom', 'nom', 'matricule', 'email', 'motDePasse', 'filiereId', 'promotionId']) {
      if (corps[champ] == null || String(corps[champ]).trim() === '') erreurs[champ] = ['Ce champ est obligatoire.']
    }
    if (!erreurs.email && !/^\S+@\S+\.\S+$/.test(corps.email)) erreurs.email = ['Adresse e-mail invalide.']
    if (!erreurs.motDePasse && String(corps.motDePasse).length < 8) erreurs.motDePasse = ['Le mot de passe doit contenir au moins 8 caractères.']
    const matricule = String(corps.matricule || '').trim()
    if (!erreurs.matricule && db.utilisateurs.some((x) => x.matricule.toLowerCase() === matricule.toLowerCase())) {
      erreurs.matricule = ['Ce matricule est déjà utilisé.']
    }
    const email = String(corps.email || '').trim().toLowerCase()
    if (!erreurs.email && db.utilisateurs.some((x) => x.email.toLowerCase() === email)) {
      erreurs.email = ['Cette adresse e-mail est déjà utilisée.']
    }
    const filiere = filiereParId(db, corps.filiereId)
    if (!erreurs.filiereId && !filiere) erreurs.filiereId = ['Filière inconnue.']
    const promotion = db.promotions.find((p) => p.id === Number(corps.promotionId))
    if (!erreurs.promotionId && !promotion) erreurs.promotionId = ['Promotion inconnue.']
    if (filiere && promotion && promotion.filiereId !== filiere.id) erreurs.promotionId = ['Cette promotion ne appartient pas à la filière choisie.']
    if (Object.keys(erreurs).length) echec(config, 400, erreurs)
    db.utilisateurs.push({
      id: ++db.compteur.utilisateurs,
      prenom: String(corps.prenom).trim(),
      nom: String(corps.nom).trim(),
      matricule,
      email,
      motDePasse: String(corps.motDePasse),
      role: 'ETUDIANT',
      statutCompte: 'ACTIF',
      filiereId: filiere.id,
      promotionId: promotion.id,
      departementId: null,
      rolePrecedent: null,
      dateInscription: maintenant(),
    })
    journaliser(db, null, 'CREATION_COMPTE', 'UTILISATEUR', null, `Inscription de l’étudiant ${corps.prenom} ${corps.nom} (${matricule}).`)
    sauverDb(db)
    return succes(config, { detail: 'Compte créé avec succès. Vous pouvez maintenant vous connecter.' }, 201)
  }],

  ['POST', /^\/auth\/connexion\/$/, (db, config) => {
    const corps = lireCorps(config)
    const identifiant = normaliser(corps.identifiant || '')
    const motDePasse = String(corps.motDePasse || '')
    if (!identifiant || !motDePasse) echec(config, 400, { detail: 'Identifiant et mot de passe requis.' })
    const u = db.utilisateurs.find((x) => normaliser(x.matricule) === identifiant || normaliser(x.email) === identifiant)
    if (!u || u.motDePasse !== motDePasse) echec(config, 401, { detail: 'Identifiant ou mot de passe incorrect.' })
    if (u.statutCompte === 'SUPPRIME') echec(config, 401, { detail: 'Ce compte a été supprimé.' })
    if (u.statutCompte === 'SUSPENDU') echec(config, 403, { detail: 'Votre compte est suspendu. Contactez l’administration de l’école.' })
    if (u.statutCompte === 'EN_ATTENTE_VALIDATION') echec(config, 403, { detail: 'Votre compte est en attente de validation par l’administration.' })
    journaliser(db, u.id, 'CONNEXION', 'SESSION', null, 'Connexion réussie.')
    sauverDb(db)
    return succes(config, { ...emettreJetons(u), utilisateur: serialiserUtilisateur(db, u, true) })
  }],

  ['POST', /^\/auth\/rafraichir\/$/, (db, config) => {
    const corps = lireCorps(config)
    const charge = verifierJeton(corps.refresh)
    if (!charge) echec(config, 401, { detail: 'Jeton de rafraîchissement invalide ou expiré.' })
    const u = db.utilisateurs.find((x) => x.id === charge.sous)
    if (!u || u.statutCompte === 'SUPPRIME') echec(config, 401, { detail: 'Session invalide.' })
    return succes(config, { access: emettreJetons(u).access })
  }],

  ['POST', /^\/auth\/mot-de-passe\/oublie\/$/, (db, config) => {
    lireCorps(config)
    return succes(config, { detail: 'Si cette adresse existe dans le système, un lien de réinitialisation vient d’être envoyé.' })
  }],

  ['POST', /^\/auth\/mot-de-passe\/reinitialiser\/$/, (db, config) => {
    lireCorps(config)
    return succes(config, {
      detail: 'Mode démonstration : l’envoi d’e-mails sera assuré par le back-end Django. Utilisez les comptes de démonstration pour vous connecter.',
    })
  }],

  ['GET', /^\/auth\/profil\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    return succes(config, serialiserUtilisateur(db, u, true))
  }],

  ['PATCH', /^\/auth\/profil\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    const corps = lireCorps(config)
    if (corps.prenom) u.prenom = String(corps.prenom).trim()
    if (corps.nom) u.nom = String(corps.nom).trim()
    sauverDb(db)
    return succes(config, serialiserUtilisateur(db, u, true))
  }],

  ['POST', /^\/auth\/changer-mot-de-passe\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    const corps = lireCorps(config)
    if (u.motDePasse !== String(corps.ancien || '')) echec(config, 400, { ancien: ['Mot de passe actuel incorrect.'] })
    if (String(corps.nouveau || '').length < 8) echec(config, 400, { nouveau: ['Le nouveau mot de passe doit contenir au moins 8 caractères.'] })
    if (corps.nouveau !== corps.confirmation) echec(config, 400, { confirmation: ['La confirmation ne correspond pas.'] })
    u.motDePasse = String(corps.nouveau)
    journaliser(db, u.id, 'CHANGEMENT_MOT_DE_PASSE', 'UTILISATEUR', u.id, 'Changement du mot de passe.')
    sauverDb(db)
    return succes(config, { detail: 'Mot de passe mis à jour.' })
  }],

  ['DELETE', /^\/auth\/profil\/$/, (db, config) => {
    const u = utilisateurRequis(db, config)
    u.statutCompte = 'SUPPRIME'
    journaliser(db, u.id, 'SUPPRESSION_COMPTE', 'UTILISATEUR', u.id, 'L’utilisateur a supprimé son propre compte.')
    sauverDb(db)
    return succes(config, null, 204)
  }],

  // ============================================================== référentiels
  // Départements, filières et promotions : publics, comme l'API Django —
  // la page d'inscription (sans session) charge ses listes déroulantes ici.
  ['GET', /^\/referentiels\/departements\/$/, (db, config) => {
    const entites = db.departements.map((d) => ({
      ...d,
      chef: d.chefId ? serialiserUtilisateur(db, db.utilisateurs.find((x) => x.id === d.chefId)) : null,
      nbFilieres: db.filieres.filter((f) => f.departementId === d.id).length,
      nbDocuments: nbDocumentsValides(db, (doc) => departementDuDoc(db, doc) === d.id),
    }))
    return succes(config, { results: entites, count: entites.length })
  }],

  ['GET', /^\/referentiels\/filieres\/$/, (db, config) => {
    const departement = config.params?.departement
    const liste = departement
      ? db.filieres.filter((f) => (departement === 'TC' ? f.departementId == null : f.departementId === Number(departement)))
      : db.filieres
    const entites = liste.map((f) => ({
      ...f,
      nbPromotions: db.promotions.filter((p) => p.filiereId === f.id).length,
      nbDocuments: nbDocumentsValides(db, (doc) => doc.filiereId === f.id),
    }))
    return succes(config, { results: entites, count: entites.length })
  }],

  ['GET', /^\/referentiels\/promotions\/$/, (db, config) => {
    const filiere = config.params?.filiere
    const liste = filiere ? db.promotions.filter((p) => p.filiereId === Number(filiere)) : db.promotions
    const entites = liste.map((p) => ({ ...p, nbDocuments: nbDocumentsValides(db, (doc) => doc.promotionId === p.id) }))
    return succes(config, { results: entites, count: entites.length })
  }],

  ['GET', /^\/referentiels\/modules\/$/, (db, config) => {
    utilisateurRequis(db, config)
    const filiere = config.params?.filiere
    const liste = filiere ? db.modules.filter((m) => m.filiereId === Number(filiere)) : db.modules
    const entites = liste.map((m) => ({ ...m, nbDocuments: nbDocumentsValides(db, (doc) => doc.moduleId === m.id) }))
    return succes(config, { results: entites, count: entites.length })
  }],

  ['GET', /^\/referentiels\/types-documents\/$/, (db, config) => {
    utilisateurRequis(db, config)
    const entites = db.types.map((t) => ({
      ...t,
      extensions: extensionsAutorisees(db, t.id),
      nbDocuments: nbDocumentsValides(db, (doc) => doc.typeId === t.id),
    }))
    return succes(config, { results: entites, count: entites.length })
  }],

  // ================================================== navigation de l’explorateur
  ['GET', /^\/explorateur\/compteurs\/$/, (db, config) => {
    utilisateurRequis(db, config)
    const p = config.params || {}
    if (p.promotion) {
      const promo = db.promotions.find((x) => x.id === Number(p.promotion))
      const filiereDeLaPromo = promo ? filiereParId(db, promo.filiereId) : null
      const entites = (filiereDeLaPromo ? db.modules.filter((m) => m.filiereId === filiereDeLaPromo.id) : []).map((m) => ({
        id: m.id,
        code: m.code,
        nom: m.intitule,
        nbDocuments: nbDocumentsValides(db, (doc) => doc.moduleId === m.id && doc.promotionId === Number(p.promotion)),
      }))
      return succes(config, { niveau: 'modules', entites })
    }
    if (p.filiere) {
      const entites = db.promotions
        .filter((x) => x.filiereId === Number(p.filiere))
        .sort((a, b) => ordreNiveau(a.niveau) - ordreNiveau(b.niveau) || b.anneeAcademique.localeCompare(a.anneeAcademique))
        .map((x) => ({
          id: x.id, code: x.code, nom: `${x.niveau} — ${x.anneeAcademique}`,
          nbDocuments: nbDocumentsValides(db, (doc) => doc.promotionId === x.id),
        }))
      return succes(config, { niveau: 'promotions', entites })
    }
    if (p.departement) {
      const ids = p.departement === 'TC'
        ? db.filieres.filter((f) => f.departementId == null)
        : db.filieres.filter((f) => f.departementId === Number(p.departement))
      const entites = ids.map((f) => ({ id: f.id, code: f.code, nom: f.nom, nbDocuments: nbDocumentsValides(db, (doc) => doc.filiereId === f.id) }))
      return succes(config, { niveau: 'filieres', entites })
    }
    const entites = db.departements.map((d) => ({
      id: d.id, code: d.code, nom: d.nom,
      nbDocuments: nbDocumentsValides(db, (doc) => departementDuDoc(db, doc) === d.id),
    }))
    entites.push({
      id: 'TC', code: 'CP', nom: 'Classes préparatoires (tronc commun)',
      nbDocuments: nbDocumentsValides(db, (doc) => departementDuDoc(db, doc) == null),
    })
    return succes(config, { niveau: 'departements', entites })
  }],
]
