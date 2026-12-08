/**
 * Données de démonstration du serveur simulé.
 *
 * NB : les utilisateurs, filières hors GIT et contenus sont FICTIFS et servent
 * uniquement à démontrer l’application. Les 10 départements et la structure
 * (préparatoire → ingénieur) reprennent l’organisation de l’ENSPD décrite dans
 * le cahier des charges. Mot de passe de tous les comptes de démo : « ged2026 ».
 */

const jours = (n) => new Date(Date.now() - n * 86400000).toISOString()
const heures = (n) => new Date(Date.now() - n * 3600000).toISOString()

export function creerSeed() {
  const db = {
    meta: { version: 1, dateCreation: new Date().toISOString() },
    compteur: {},
    departements: [],
    filieres: [],
    promotions: [],
    modules: [],
    types: [],
    extensions: [],
    regles: [],
    utilisateurs: [],
    perimetres: [],
    documents: [],
    versions: [],
    validations: [],
    commentaires: [],
    signalements: [],
    annonces: [],
    notifications: [],
    avertissements: [],
    requetes: [],
    journal: [],
  }
  let seq = 0
  const suivi = (cle) => {
    db.compteur[cle] = 0
    return () => ++db.compteur[cle]
  }
  const idDep = suivi('departements')
  const idFil = suivi('filieres')
  const idPro = suivi('promotions')
  const idMod = suivi('modules')
  const idType = suivi('types')
  const idExt = suivi('extensions')
  const idUtil = suivi('utilisateurs')
  const idDoc = suivi('documents')
  const idVer = suivi('versions')
  const idVal = suivi('validations')
  const idCom = suivi('commentaires')
  const idSig = suivi('signalements')
  const idAnn = suivi('annonces')
  const idNot = suivi('notifications')
  const idAve = suivi('avertissements')
  const idReq = suivi('requetes')
  const idJou = suivi('journal')
  const idPer = suivi('perimetres')

  // ---- Structure académique : les 10 départements officiels ----
  ;[
    ['GIT', 'Génie Informatique et Télécommunications'],
    ['GESI', 'Génie Électrique et Systèmes Intelligents'],
    ['QHSEI', 'Génie de la Qualité, Hygiène, Sécurité et Environnement Industriel'],
    ['GAM', 'Génie Automobile et Mécatronique'],
    ['GMP', 'Génie Maritime et Portuaire'],
    ['GPR', 'Génie des Procédés'],
    ['GE', 'Génie Énergétique'],
    ['GM', 'Génie Mécanique'],
    ['GP', 'Génie Physique'],
    ['GCI', 'Génie Civil'],
  ].forEach(([code, nom]) => db.departements.push({ id: idDep(), code, nom, chefId: null }))

  // ---- Filières (démo) : 3 pour GIT, 1 pour les autres départements + tronc commun ----
  const filieres = [
    ['GL', 'Génie Logiciel', 1], ['RT', 'Réseaux et Télécommunications', 1], ['AII', 'Automatisation et Informatique Industrielle', 1],
    ['SEI', 'Systèmes Électriques Intelligents', 2], ['QHSE', 'QHSE Industriel', 3], ['AM', 'Automobile et Mécatronique', 4],
    ['MP', 'Maritime et Portuaire', 5], ['GPR', 'Génie des Procédés', 6], ['GE2', 'Génie Énergétique', 7],
    ['GM2', 'Génie Mécanique', 8], ['GP2', 'Génie Physique', 9], ['GCI2', 'Génie Civil', 10],
    ['CP', 'Classes préparatoires intégrées', null],
  ]
  filieres.forEach(([code, nom, departementId]) => db.filieres.push({ id: idFil(), code, nom, departementId }))

  // ---- Promotions : CP1/CP2 pour le tronc commun, ING1→ING3 (+ master pour GL) ----
  const ajouterPromotion = (filiereId, niveau, annee) => {
    const filiere = db.filieres.find((f) => f.id === filiereId)
    const p = { id: idPro(), filiereId, niveau, anneeAcademique: annee, code: `${filiere.code}-${niveau}-${annee.slice(0, 4)}` }
    db.promotions.push(p)
    return p
  }
  const promotionsParFiliere = {}
  db.filieres.forEach((f) => {
    const niveaux = f.departementId === null ? ['CP1', 'CP2'] : ['ING1', 'ING2', 'ING3']
    promotionsParFiliere[f.id] = {}
    niveaux.forEach((n) => { promotionsParFiliere[f.id][n] = ajouterPromotion(f.id, n, '2026-2027').id })
  })
  // Cycle master (démo, filière Génie Logiciel) + promotion de l’année passée (archives)
  promotionsParFiliere[1].M1 = ajouterPromotion(1, 'M1', '2026-2027').id
  promotionsParFiliere[1].M2 = ajouterPromotion(1, 'M2', '2026-2027').id
  const ing3GlAncienne = ajouterPromotion(1, 'ING3', '2025-2026').id

  // ---- Modules (démo) ----
  const ajouterModule = (filiereId, code, intitule) => db.modules.push({ id: idMod(), filiereId, code, intitule })
  ajouterModule(1, 'ALGO', 'Algorithmique et structures de données')
  ajouterModule(1, 'POO', 'Programmation orientée objet')
  ajouterModule(1, 'BD', 'Bases de données')
  ajouterModule(1, 'SE', "Systèmes d’exploitation")
  ajouterModule(1, 'RES', 'Réseaux informatiques')
  ajouterModule(1, 'GLI', 'Génie logiciel')
  ajouterModule(1, 'GRG', 'Théorie des graphes')
  ajouterModule(1, 'COM', 'Compilation')
  ajouterModule(2, 'TDD', 'Transmission de données')
  ajouterModule(2, 'RMOB', 'Réseaux mobiles')
  ajouterModule(2, 'ADMSYS', 'Administration systèmes')
  ajouterModule(3, 'AP', 'Automates programmables')
  ajouterModule(4, 'EN', 'Électronique numérique')
  ajouterModule(5, 'SI', 'Sécurité industrielle')
  ajouterModule(6, 'MA', 'Mécanique automobile')
  ajouterModule(7, 'AN', 'Architecture navale')
  ajouterModule(8, 'OU', 'Opérations unitaires')
  ajouterModule(9, 'THER', 'Thermodynamique appliquée')
  ajouterModule(9, 'TT', 'Transfert thermique')
  ajouterModule(10, 'MS', 'Mécanique des solides')
  ajouterModule(11, 'OPT', 'Optique physique')
  ajouterModule(12, 'RDM', 'Résistance des matériaux')
  ajouterModule(13, 'AN2', 'Analyse 2')
  ajouterModule(13, 'AL1', 'Algèbre 1')
  ajouterModule(13, 'PH1', 'Physique 1')

  // ---- Types de documents et extensions autorisées ----
  const types = [
    ['COURS', 'Cours (polycopié)', 'PUBLIC'],
    ['FICHE_TD', 'Fiche de TD', 'PUBLIC'],
    ['ANNALE', 'Annales et corrigés', 'PUBLIC'],
    ['TP', 'Compte rendu de TP', 'FILIERE'],
    ['RAPPORT', 'Rapport de stage / mémoire', 'FILIERE'],
    ['EDT', 'Emploi du temps', 'PROMOTION'],
    ['RELEVE', 'Relevé de notes / attestation', 'RESTREINT'],
    ['FORMULAIRE', 'Formulaire administratif', 'PUBLIC'],
  ]
  const idsTypes = {}
  types.forEach(([code, libelle, visibiliteDefaut]) => {
    const id = idType()
    idsTypes[code] = id
    db.types.push({ id, code, libelle, visibiliteDefaut, description: null })
  })
  const extensions = [
    ['pdf', 'application/pdf'], ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    ['pptx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.presentation'],
    ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ['png', 'image/png'], ['jpg', 'image/jpeg'],
  ]
  const idsExt = {}
  extensions.forEach(([code, mime]) => {
    const id = idExt()
    idsExt[code] = id
    db.extensions.push({ id, code, mime })
  })
  // jpg/png autorisés pour les types susceptibles d'être scannés depuis la
  // page Scanner (documents papier : polycopiés, TD, annales, TP, formulaires)
  const regles = {
    COURS: ['pdf', 'pptx', 'docx', 'jpg', 'png'], FICHE_TD: ['pdf', 'docx', 'jpg', 'png'],
    ANNALE: ['pdf', 'jpg', 'png'], TP: ['pdf', 'docx', 'jpg', 'png'],
    RAPPORT: ['pdf', 'docx'], EDT: ['pdf', 'xlsx'], RELEVE: ['pdf'], FORMULAIRE: ['pdf', 'docx', 'jpg', 'png'],
  }
  Object.entries(regles).forEach(([codeType, codes]) => {
    codes.forEach((codeExt) => db.regles.push({ idType: idsTypes[codeType], idExtension: idsExt[codeExt] }))
  })

  // ---- Utilisateurs (comptes de démonstration, mot de passe : ged2026) ----
  const utilisateur = (props) => {
    const u = {
      id: idUtil(), motDePasse: 'ged2026', statutCompte: 'ACTIF', dateInscription: jours(120),
      filiereId: null, promotionId: null, departementId: null, rolePrecedent: null, ...props,
    }
    db.utilisateurs.push(u)
    return u
  }
  const admin = utilisateur({ prenom: 'Amélie', nom: 'Mballa', matricule: 'ADM-0001', email: 'admin@enspd.cm', role: 'ADMINISTRATEUR' })
  const enseignantGit = utilisateur({ prenom: 'Aline', nom: 'Mbarga', matricule: 'ENS-0042', email: 'a.mbarga@enspd.cm', role: 'ENSEIGNANT', departementId: 1 })
  const enseignantAttente = utilisateur({ prenom: 'Jean-Paul', nom: 'Etoundi', matricule: 'ENS-0043', email: 'jp.etoundi@enspd.cm', role: 'ENSEIGNANT', departementId: 1, statutCompte: 'EN_ATTENTE_VALIDATION' })
  const moderateurGit = utilisateur({ prenom: 'Serge', nom: 'Nkengli', matricule: 'MOD-0017', email: 's.nkengli@enspd.cm', role: 'MODERATEUR', filiereId: 1, promotionId: promotionsParFiliere[1].ING3 })
  const nadège = utilisateur({ prenom: 'Nadège', nom: 'Tchoumi', matricule: 'ENSPD-2023-0154', email: 'n.tchoumi@enspd.cm', role: 'ETUDIANT', filiereId: 1, promotionId: promotionsParFiliere[1].ING3 })
  const franklin = utilisateur({ prenom: 'Franklin', nom: 'Owona', matricule: 'ENSPD-2023-0155', email: 'f.owona@enspd.cm', role: 'ETUDIANT', filiereId: 1, promotionId: promotionsParFiliere[1].ING3 })
  const sandra = utilisateur({ prenom: 'Sandra', nom: 'Ngo Bassong', matricule: 'ENSPD-2024-0210', email: 's.ngobassong@enspd.cm', role: 'ETUDIANT', filiereId: 1, promotionId: promotionsParFiliere[1].ING2 })
  const yannick = utilisateur({ prenom: 'Yannick', nom: 'Dissake', matricule: 'ENSPD-2024-0287', email: 'y.dissake@enspd.cm', role: 'ETUDIANT', filiereId: 2, promotionId: promotionsParFiliere[2].ING3 })
  const patrick = utilisateur({ prenom: 'Patrick', nom: 'Etoundi', matricule: 'ENSPD-2023-0163', email: 'p.etoundi@enspd.cm', role: 'ETUDIANT', filiereId: 1, promotionId: promotionsParFiliere[1].ING3, statutCompte: 'SUSPENDU' })
  const chantal = utilisateur({ prenom: 'Chantal', nom: 'Abena', matricule: 'ENSPD-2025-0311', email: 'c.abena@enspd.cm', role: 'ETUDIANT', filiereId: 13, promotionId: promotionsParFiliere[13].CP2 })
  const blaise = utilisateur({ prenom: 'Blaise', nom: 'Kouam', matricule: 'ENSPD-2024-0298', email: 'b.kouam@enspd.cm', role: 'ETUDIANT', filiereId: 12, promotionId: promotionsParFiliere[12].ING2 })
  const enseignantGe = utilisateur({ prenom: 'Paul', nom: 'Njie', matricule: 'ENS-0044', email: 'p.njie@enspd.cm', role: 'ENSEIGNANT', departementId: 7 })
  const enseignantGci = utilisateur({ prenom: 'Clarisse', nom: 'Fotso', matricule: 'ENS-0045', email: 'c.fotso@enspd.cm', role: 'ENSEIGNANT', departementId: 10 })
  const moderateurGci = utilisateur({ prenom: 'Estelle', nom: 'Nana', matricule: 'MOD-0021', email: 'e.nana@enspd.cm', role: 'MODERATEUR', filiereId: 12, promotionId: promotionsParFiliere[12].ING2 })

  // ---- Périmètres de modération ----
  db.perimetres.push({ id: idPer(), utilisateurId: moderateurGit.id, typePerimetre: 'DEPARTEMENT', idCible: 1, dateDesignation: jours(90) })
  db.perimetres.push({ id: idPer(), utilisateurId: moderateurGci.id, typePerimetre: 'DEPARTEMENT', idCible: 10, dateDesignation: jours(60) })

  // ---- Documents, versions et validations ----
  const document = (props) => {
    const d = { id: idDoc(), supprime: false, dateSuppression: null, motifRejet: null, datePublication: null, relanceNotifiee: false, currentVersionId: null, ...props }
    db.documents.push(d)
    return d
  }
  const version = (docId, numero, auteurId, commentaire, fichier, tailleOctets, statut, dateDepot) => {
    const v = { id: idVer(), documentId: docId, numeroVersion: numero, auteurId, commentaire, fichierRef: { type: 'URL', valeur: fichier }, tailleOctets, statut, dateDepot, hashSha256: null }
    db.versions.push(v)
    return v
  }
  const validation = (docId, versionId, moderateurId, decision, motif, dateDecision) => {
    db.validations.push({ id: idVal(), documentId: docId, versionId, moderateurId, decision, motif, dateDecision })
  }

  // ---- GIT / Génie Logiciel ----
  const d1 = document({ titre: 'Polycopié — Algorithmique avancée', description: 'Cours complet du module Algorithmique : complexité, arbres équilibrés, graphes et programmation dynamique, avec exercices d’application corrigés.', typeId: idsTypes.COURS, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: db.modules.find((m) => m.code === 'ALGO').id, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: enseignantGit.id, origine: 'IMPORT', dateDepot: jours(32), datePublication: jours(32) })
  const v11 = version(d1.id, 1, enseignantGit.id, 'Première version du polycopié.', '/samples/cours_algorithmique.pdf', 342_000, 'VALIDE', jours(32))
  const v12 = version(d1.id, 2, enseignantGit.id, "Ajout des exercices d’application (chapitres 2 à 4).", '/samples/cours_algorithmique.pdf', 356_000, 'VALIDE', jours(18))
  const v13 = version(d1.id, 3, enseignantGit.id, 'Correction de coquilles et ajout de la bibliographie.', '/samples/cours_algorithmique.pdf', 361_000, 'VALIDE', jours(6))
  d1.currentVersionId = v13.id
  validation(d1.id, v11.id, moderateurGit.id, 'VALIDE', null, jours(31))
  validation(d1.id, v12.id, moderateurGit.id, 'VALIDE', null, jours(17))
  validation(d1.id, v13.id, moderateurGit.id, 'VALIDE', null, jours(5))

  const d2 = document({ titre: 'Annales — Théorie des graphes (2025-2026) et corrigés', description: 'Sujets d’examen des trois dernières sessions du module Théorie des graphes, accompagnés des corrigés détaillés.', typeId: idsTypes.ANNALE, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: db.modules.find((m) => m.code === 'GRG').id, anneeAcademique: '2025-2026', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: enseignantGit.id, origine: 'IMPORT', dateDepot: jours(45), datePublication: jours(44) })
  const v21 = version(d2.id, 1, enseignantGit.id, 'Dépôt initial des annales.', '/samples/annales_graphes.pdf', 288_000, 'VALIDE', jours(45))
  d2.currentVersionId = v21.id
  validation(d2.id, v21.id, moderateurGit.id, 'VALIDE', null, jours(44))

  const d3 = document({ titre: 'Fiche TD 3 — SQL avancé (jointures et sous-requêtes)', description: 'Feuille d’exercices du module Bases de données : jointures externes, sous-requêtes corrélées et vues.', typeId: idsTypes.FICHE_TD, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: db.modules.find((m) => m.code === 'BD').id, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: enseignantGit.id, origine: 'IMPORT', dateDepot: jours(12), datePublication: jours(12) })
  const v31 = version(d3.id, 1, enseignantGit.id, 'Fiche de TD numéro 3.', '/samples/fiche_td_sql.pdf', 96_000, 'VALIDE', jours(12))
  d3.currentVersionId = v31.id
  validation(d3.id, v31.id, moderateurGit.id, 'VALIDE', null, jours(12))

  const d4 = document({ titre: 'Compte rendu TP 4 — Sockets TCP/IP', description: 'Compte rendu du TP 4 du module Réseaux informatiques : client et serveur TCP en Python, mesure des temps de latence.', typeId: idsTypes.TP, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: db.modules.find((m) => m.code === 'RES').id, anneeAcademique: '2026-2027', visibilite: 'FILIERE', statut: 'VALIDE', auteurId: franklin.id, origine: 'IMPORT', dateDepot: jours(20), datePublication: jours(19) })
  const v41 = version(d4.id, 1, franklin.id, 'Compte rendu complet avec captures.', '/samples/tp_sockets.pdf', 152_000, 'VALIDE', jours(20))
  d4.currentVersionId = v41.id
  validation(d4.id, v41.id, moderateurGit.id, 'VALIDE', null, jours(19))

  const d5 = document({ titre: 'Rapport de stage — plateforme de suivi logistique', description: 'Rapport de stage de fin de cycle : conception d’une plateforme de suivi des livraisons pour un opérateur portuaire.', typeId: idsTypes.RAPPORT, filiereId: 1, promotionId: ing3GlAncienne, moduleId: null, anneeAcademique: '2025-2026', visibilite: 'FILIERE', statut: 'VALIDE', auteurId: nadège.id, origine: 'IMPORT', dateDepot: jours(100), datePublication: jours(100) })
  const v51 = version(d5.id, 1, nadège.id, 'Version finale validée par l’encadreur.', '/samples/rapport_stage.pdf', 512_000, 'VALIDE', jours(100))
  d5.currentVersionId = v51.id
  validation(d5.id, v51.id, moderateurGit.id, 'VALIDE', null, jours(99))

  const d6 = document({ titre: 'Relevés de notes — Semestre 5 — ING3 Génie Logiciel', description: 'Relevés de notes officiels du semestre 5, année académique 2025-2026. Accès restreint à l’administration.', typeId: idsTypes.RELEVE, filiereId: 1, promotionId: ing3GlAncienne, moduleId: null, anneeAcademique: '2025-2026', visibilite: 'RESTREINT', statut: 'VALIDE', auteurId: admin.id, origine: 'IMPORT', dateDepot: jours(60), datePublication: jours(60) })
  const v61 = version(d6.id, 1, admin.id, 'Publication par la scolarité.', '/samples/releve_notes.pdf', 78_000, 'VALIDE', jours(60))
  d6.currentVersionId = v61.id
  validation(d6.id, v61.id, moderateurGit.id, 'VALIDE', null, jours(60))

  const d7 = document({ titre: 'Emploi du temps — ING3 Génie Logiciel, semestre 6', description: 'Emploi du temps du semestre 6 avec les salles et les intervenants.', typeId: idsTypes.EDT, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: null, anneeAcademique: '2026-2027', visibilite: 'PROMOTION', statut: 'EN_ATTENTE', auteurId: franklin.id, origine: 'IMPORT', dateDepot: heures(10) })
  const v71 = version(d7.id, 1, franklin.id, 'Emploi du temps à jour après le changement de salle.', '/samples/emploi_temps_ing3_gl.pdf', 64_000, 'EN_ATTENTE', heures(10))
  d7.currentVersionId = v71.id

  const d8 = document({ titre: 'Polycopié — Compilation (brouillon)', description: 'Première moitié du cours de Compilation : analyse lexicale et syntaxique.', typeId: idsTypes.COURS, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: db.modules.find((m) => m.code === 'COM').id, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'EN_ATTENTE', auteurId: nadège.id, origine: 'IMPORT', dateDepot: heures(26) })
  const v81 = version(d8.id, 1, nadège.id, 'Brouillon partagé pour relecture par la promotion.', '/samples/cours_compilation.pdf', 198_000, 'EN_ATTENTE', heures(26))
  d8.currentVersionId = v81.id

  const d9 = document({ titre: 'Fiche TD — Réseaux mobiles (2G, 3G, 4G)', description: 'Feuille d’exercices sur l’évolution des générations de réseaux mobiles et le dimensionnement des cellules.', typeId: idsTypes.FICHE_TD, filiereId: 2, promotionId: promotionsParFiliere[2].ING3, moduleId: db.modules.find((m) => m.code === 'RMOB').id, anneeAcademique: '2026-2027', visibilite: 'FILIERE', statut: 'EN_ATTENTE', auteurId: yannick.id, origine: 'IMPORT', dateDepot: heures(5) })
  const v91 = version(d9.id, 1, yannick.id, 'Fiche transmise par l’assistant.', '/samples/fiche_td_reseaux_mobiles.pdf', 88_000, 'EN_ATTENTE', heures(5))
  d9.currentVersionId = v91.id

  const d10 = document({ titre: "Cours — Systèmes d’exploitation (numérisation)", description: 'Chapitres 1 à 3 numérisés depuis le polycopié papier.', typeId: idsTypes.COURS, filiereId: 1, promotionId: promotionsParFiliere[1].ING2, moduleId: db.modules.find((m) => m.code === 'SE').id, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'REJETE', auteurId: sandra.id, origine: 'SCAN', dateDepot: jours(5), motifRejet: 'Numérisation illisible : merci de rescanner avec un éclairage uniforme et sans ombre portée.' })
  const v101 = version(d10.id, 1, sandra.id, 'Photos prises en salle de cours.', '/samples/scan_cours_flou.png', 340_000, 'REJETE', jours(5))
  d10.currentVersionId = v101.id
  validation(d10.id, v101.id, moderateurGit.id, 'REJETE', d10.motifRejet, jours(4))

  const d11 = document({ titre: 'Annales — Compilation 2024', description: 'Sujet de la session 2024.', typeId: idsTypes.ANNALE, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: db.modules.find((m) => m.code === 'COM').id, anneeAcademique: '2024-2025', visibilite: 'PUBLIC', statut: 'REJETE', auteurId: nadège.id, origine: 'IMPORT', dateDepot: jours(8), motifRejet: "Document déjà disponible en version officielle dans le dépôt du module." })
  const v111 = version(d11.id, 1, nadège.id, 'Sujet récupéré auprès d’un ancien.', '/samples/cours_compilation.pdf', 154_000, 'REJETE', jours(8))
  d11.currentVersionId = v111.id
  validation(d11.id, v111.id, moderateurGit.id, 'REJETE', d11.motifRejet, jours(7))

  // ---- Autres départements ----
  const d12 = document({ titre: 'Formulaire — Demande de stage académique', description: 'Formulaire officiel à compléter pour toute demande de stage académique, à déposer ensuite à la scolarité.', typeId: idsTypes.FORMULAIRE, filiereId: 12, promotionId: null, moduleId: null, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: admin.id, origine: 'IMPORT', dateDepot: jours(40), datePublication: jours(40) })
  const v121 = version(d12.id, 1, admin.id, 'Formulaire à jour 2026-2027.', '/samples/formulaire_stage.pdf', 58_000, 'VALIDE', jours(40))
  d12.currentVersionId = v121.id
  validation(d12.id, v121.id, moderateurGci.id, 'VALIDE', null, jours(40))

  const d13 = document({ titre: 'Cours — Résistance des matériaux', description: 'Support de cours du module RDM : traction, flexion, torsion, avec exercices résolus.', typeId: idsTypes.COURS, filiereId: 12, promotionId: promotionsParFiliere[12].ING2, moduleId: db.modules.find((m) => m.code === 'RDM').id, anneeAcademique: '2026-2027', visibilite: 'DEPARTEMENT', statut: 'VALIDE', auteurId: enseignantGci.id, origine: 'IMPORT', dateDepot: jours(25), datePublication: jours(25) })
  const v131 = version(d13.id, 1, enseignantGci.id, 'Support complet du semestre.', '/samples/cours_rdm.pdf', 402_000, 'VALIDE', jours(25))
  d13.currentVersionId = v131.id
  validation(d13.id, v131.id, moderateurGci.id, 'VALIDE', null, jours(24))

  const d14 = document({ titre: 'Cours — Transmission de données (chapitres 1 à 5)', description: 'Codage, liaison série, protocoles et détection d’erreurs.', typeId: idsTypes.COURS, filiereId: 2, promotionId: promotionsParFiliere[2].ING3, moduleId: db.modules.find((m) => m.code === 'TDD').id, anneeAcademique: '2026-2027', visibilite: 'FILIERE', statut: 'VALIDE', auteurId: enseignantGit.id, origine: 'IMPORT', dateDepot: jours(30), datePublication: jours(30) })
  const v141 = version(d14.id, 1, enseignantGit.id, 'Cours à jour.', '/samples/cours_transmission.pdf', 376_000, 'VALIDE', jours(30))
  d14.currentVersionId = v141.id
  validation(d14.id, v141.id, moderateurGit.id, 'VALIDE', null, jours(29))

  const d15 = document({ titre: 'Cours — Analyse 2 (tronc commun)', description: 'Suites numériques, séries et intégrales pour les classes préparatoires intégrées.', typeId: idsTypes.COURS, filiereId: 13, promotionId: promotionsParFiliere[13].CP2, moduleId: db.modules.find((m) => m.code === 'AN2').id, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: enseignantGit.id, origine: 'IMPORT', dateDepot: jours(35), datePublication: jours(35) })
  const v151 = version(d15.id, 1, enseignantGit.id, 'Cours du semestre 4.', '/samples/cours_analyse2.pdf', 294_000, 'VALIDE', jours(35))
  d15.currentVersionId = v151.id
  validation(d15.id, v151.id, moderateurGit.id, 'VALIDE', null, jours(34))

  const d16 = document({ titre: 'Emploi du temps — CP2, semestre 4', description: 'Emploi du temps des classes préparatoires 2e année.', typeId: idsTypes.EDT, filiereId: 13, promotionId: promotionsParFiliere[13].CP2, moduleId: null, anneeAcademique: '2026-2027', visibilite: 'PROMOTION', statut: 'VALIDE', auteurId: admin.id, origine: 'IMPORT', dateDepot: jours(14), datePublication: jours(14) })
  const v161 = version(d16.id, 1, admin.id, 'Version à jour des salles.', '/samples/emploi_temps_cp2.pdf', 60_000, 'VALIDE', jours(14))
  d16.currentVersionId = v161.id
  validation(d16.id, v161.id, moderateurGit.id, 'VALIDE', null, jours(14))

  const d17 = document({ titre: 'Cours — Thermodynamique appliquée', description: 'Premier et second principe, machines thermiques et cycles.', typeId: idsTypes.COURS, filiereId: 9, promotionId: promotionsParFiliere[9].ING3, moduleId: db.modules.find((m) => m.code === 'THER').id, anneeAcademique: '2026-2027', visibilite: 'FILIERE', statut: 'VALIDE', auteurId: enseignantGe.id, origine: 'IMPORT', dateDepot: jours(22), datePublication: jours(22) })
  const v171 = version(d17.id, 1, enseignantGe.id, 'Support du module.', '/samples/thermodynamique.pdf', 312_000, 'VALIDE', jours(22))
  d17.currentVersionId = v171.id
  validation(d17.id, v171.id, moderateurGit.id, 'VALIDE', null, jours(21))

  const d18 = document({ titre: 'Cours — Électronique numérique', description: 'Logique combinatoire et séquentielle, synthèse de circuits.', typeId: idsTypes.COURS, filiereId: 4, promotionId: promotionsParFiliere[4].ING2, moduleId: db.modules.find((m) => m.code === 'EN').id, anneeAcademique: '2026-2027', visibilite: 'FILIERE', statut: 'VALIDE', auteurId: enseignantGe.id, origine: 'IMPORT', dateDepot: jours(28), datePublication: jours(28) })
  const v181 = version(d18.id, 1, enseignantGe.id, 'Cours complet.', '/samples/cours_electronique.pdf', 268_000, 'VALIDE', jours(28))
  d18.currentVersionId = v181.id
  validation(d18.id, v181.id, moderateurGit.id, 'VALIDE', null, jours(27))

  const d19 = document({ titre: 'Mémoire — Gestion des déchets plastiques à Douala', description: 'Mémoire de fin de cycle sur le traitement des déchets plastiques : état des lieux et proposition de filière de recyclage.', typeId: idsTypes.RAPPORT, filiereId: 8, promotionId: promotionsParFiliere[8].ING3, moduleId: null, anneeAcademique: '2025-2026', visibilite: 'FILIERE', statut: 'VALIDE', auteurId: admin.id, origine: 'IMPORT', dateDepot: jours(90), datePublication: jours(90) })
  const v191 = version(d19.id, 1, admin.id, 'Dépôt partagé par l’administration à titre d’exemple.', '/samples/memoire_dechets.pdf', 486_000, 'VALIDE', jours(90))
  d19.currentVersionId = v191.id
  validation(d19.id, v191.id, moderateurGci.id, 'VALIDE', null, jours(89))

  const d20 = document({ titre: 'Emploi du temps — ING2 Génie Logiciel, semestre 4 (2025-2026)', description: "Emploi du temps de l’année académique passée, conservé en archive.", typeId: idsTypes.EDT, filiereId: 1, promotionId: promotionsParFiliere[1].ING2, moduleId: null, anneeAcademique: '2025-2026', visibilite: 'PROMOTION', statut: 'ARCHIVE', auteurId: admin.id, origine: 'IMPORT', dateDepot: jours(210), datePublication: jours(210) })
  const v201 = version(d20.id, 1, admin.id, 'Archivé après la fin de l’année académique.', '/samples/emploi_temps_cp2.pdf', 62_000, 'VALIDE', jours(210))
  d20.currentVersionId = v201.id
  validation(d20.id, v201.id, moderateurGit.id, 'VALIDE', null, jours(210))

  const d21 = document({ titre: 'Cours — Théorie des graphes (édition 2024-2025)', description: 'Ancienne édition du cours, remplacée par l’édition 2026-2027.', typeId: idsTypes.COURS, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: db.modules.find((m) => m.code === 'GRG').id, anneeAcademique: '2024-2025', visibilite: 'PUBLIC', statut: 'ARCHIVE', auteurId: enseignantGit.id, origine: 'IMPORT', dateDepot: jours(300), datePublication: jours(300) })
  const v211 = version(d21.id, 1, enseignantGit.id, 'Ancienne édition archivée.', '/samples/annales_graphes.pdf', 250_000, 'VALIDE', jours(300))
  d21.currentVersionId = v211.id
  validation(d21.id, v211.id, moderateurGit.id, 'VALIDE', null, jours(300))

  const d22 = document({ titre: 'Procédure — Port du casque en atelier', description: 'Procédure de sécurité industrielle applicable aux ateliers et laboratoires.', typeId: idsTypes.FORMULAIRE, filiereId: 5, promotionId: null, moduleId: null, anneeAcademique: '2026-2027', visibilite: 'DEPARTEMENT', statut: 'VALIDE', auteurId: admin.id, origine: 'IMPORT', dateDepot: jours(15), datePublication: jours(15) })
  const v221 = version(d22.id, 1, admin.id, 'Procédure à jour.', '/samples/procedure_qhse.pdf', 46_000, 'VALIDE', jours(15))
  d22.currentVersionId = v221.id
  validation(d22.id, v221.id, moderateurGci.id, 'VALIDE', null, jours(15))

  const d23 = document({ titre: 'Compte rendu TP 2 — Automates programmables', description: 'Programmation d’un automate pour le pilotage d’un feu tricolore.', typeId: idsTypes.TP, filiereId: 3, promotionId: promotionsParFiliere[3].ING2, moduleId: db.modules.find((m) => m.code === 'AP').id, anneeAcademique: '2026-2027', visibilite: 'FILIERE', statut: 'VALIDE', auteurId: moderateurGit.id, origine: 'IMPORT', dateDepot: jours(18), datePublication: jours(18) })
  const v231 = version(d23.id, 1, moderateurGit.id, 'Compte rendu validé par l’encadreur.', '/samples/tp_automates.pdf', 134_000, 'VALIDE', jours(18))
  d23.currentVersionId = v231.id
  validation(d23.id, v231.id, moderateurGit.id, 'VALIDE', null, jours(17))

  const d24 = document({ titre: 'Support — Architecture navale (initiation)', description: 'Notions de base : flottabilité, stabilité et structure de la coque.', typeId: idsTypes.COURS, filiereId: 7, promotionId: promotionsParFiliere[7].ING3, moduleId: db.modules.find((m) => m.code === 'AN').id, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: admin.id, origine: 'IMPORT', dateDepot: jours(18), datePublication: jours(18) })
  const v241 = version(d24.id, 1, admin.id, 'Support d’introduction.', '/samples/architecture_navale.pdf', 178_000, 'VALIDE', jours(18))
  d24.currentVersionId = v241.id
  validation(d24.id, v241.id, moderateurGit.id, 'VALIDE', null, jours(17))

  const d25 = document({ titre: 'Document de test — à supprimer', description: 'Déposé par erreur, sans intérêt pour la plateforme.', typeId: idsTypes.FICHE_TD, filiereId: 1, promotionId: promotionsParFiliere[1].ING3, moduleId: null, anneeAcademique: '2026-2027', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: franklin.id, origine: 'IMPORT', dateDepot: jours(3), datePublication: jours(3) })
  const v251 = version(d25.id, 1, franklin.id, 'Dépôt de test.', '/samples/fiche_td_sql.pdf', 32_000, 'VALIDE', jours(3))
  d25.currentVersionId = v251.id
  validation(d25.id, v251.id, moderateurGit.id, 'VALIDE', null, jours(3))

  const d26 = document({ titre: 'Cours — Mécanique des solides', description: 'Cinématique et dynamique du solide rigide.', typeId: idsTypes.COURS, filiereId: 10, promotionId: promotionsParFiliere[10].ING2, moduleId: db.modules.find((m) => m.code === 'MS').id, anneeAcademique: '2026-2027', visibilite: 'DEPARTEMENT', statut: 'VALIDE', auteurId: enseignantGci.id, origine: 'IMPORT', dateDepot: jours(26), datePublication: jours(26) })
  const v261 = version(d26.id, 1, enseignantGci.id, 'Support du semestre.', '/samples/cours_mecanique_solides.pdf', 288_000, 'VALIDE', jours(26))
  d26.currentVersionId = v261.id
  validation(d26.id, v261.id, moderateurGci.id, 'VALIDE', null, jours(25))

  const d27 = document({ titre: "Ancienne affiche — Semaine de l’industrie 2025", description: 'Affiche de l’édition passée.', typeId: idsTypes.COURS, filiereId: 10, promotionId: null, moduleId: null, anneeAcademique: '2025-2026', visibilite: 'PUBLIC', statut: 'VALIDE', auteurId: moderateurGit.id, origine: 'IMPORT', dateDepot: jours(120), datePublication: jours(120), supprime: true, dateSuppression: jours(30) })
  const v271 = version(d27.id, 1, moderateurGit.id, 'Affiche de la semaine de l’industrie.', '/samples/architecture_navale.pdf', 88_000, 'VALIDE', jours(120))
  d27.currentVersionId = v271.id
  validation(d27.id, v271.id, moderateurGit.id, 'VALIDE', null, jours(120))

  // ---- Commentaires ----
  db.commentaires.push({ id: idCom(), documentId: d1.id, auteurId: nadège.id, contenu: 'Le chapitre 5 sera-t-il mis à jour avec les exemples du TD ?', statutModeration: 'VALIDE', date: jours(3) })
  db.commentaires.push({ id: idCom(), documentId: d1.id, auteurId: enseignantGit.id, contenu: 'Oui, la mise à jour arrive avec la prochaine version du polycopié.', statutModeration: 'VALIDE', date: jours(2) })
  db.commentaires.push({ id: idCom(), documentId: d2.id, auteurId: yannick.id, contenu: 'Merci, les corrigés détaillés sont très utiles pour la révision.', statutModeration: 'VALIDE', date: jours(20) })
  db.commentaires.push({ id: idCom(), documentId: d3.id, auteurId: sandra.id, contenu: "Il semble y avoir une erreur dans l’exercice 2.b (la jointure externe).", statutModeration: 'VALIDE', date: jours(10) })
  db.commentaires.push({ id: idCom(), documentId: d4.id, auteurId: moderateurGit.id, contenu: 'Bien structuré ; pensez à numéroter les figures.', statutModeration: 'VALIDE', date: jours(18) })
  db.commentaires.push({ id: idCom(), documentId: d1.id, auteurId: patrick.id, contenu: 'Polycopiés imprimés à prix étudiant, contactez-moi en privé (hors plateforme).', statutModeration: 'REJETE', date: jours(4) })
  db.commentaires.push({ id: idCom(), documentId: d15.id, auteurId: chantal.id, contenu: 'La démonstration de la série harmonique est très claire, merci !', statutModeration: 'VALIDE', date: jours(12) })

  // ---- Signalements ----
  db.signalements.push({ id: idSig(), cibleType: 'COMMENTAIRE', cibleId: 6, signaleurId: nadège.id, motif: 'Publicité et démarchage hors plateforme', statut: 'EN_ATTENTE', date: jours(2) })

  // ---- Annonces ----
  db.annonces.push({ id: idAnn(), auteurId: moderateurGit.id, titre: 'Réunion des délégués — préparation des examens', contenu: 'Les délégués des filières GIT sont invités à la réunion de préparation du calendrier d’examens, vendredi à 15 h, amphi B.', typeCible: 'DEPARTEMENT', idCible: 1, datePublication: jours(10) })
  db.annonces.push({ id: idAnn(), auteurId: admin.id, titre: 'Lancement officiel de La Ruche — la GED de l’ENSPD', contenu: "La ruche documentaire est ouverte pour toutes les filières et toutes les promotions : chaque document trouve sa cellule. Créez votre compte, explorez les documents de votre département et invitez vos camarades.", typeCible: 'ECOLE', idCible: null, datePublication: jours(1) })
  db.annonces.push({ id: idAnn(), auteurId: enseignantGit.id, titre: 'Changement de salle — Bases de données', contenu: 'Le cours de jeudi du module Bases de données aura lieu en salle L2 au lieu de L1.', typeCible: 'PROMOTION', idCible: promotionsParFiliere[1].ING3, datePublication: jours(3) })
  db.annonces.push({ id: idAnn(), auteurId: moderateurGit.id, titre: 'Collecte des fiches de TD — Génie Logiciel', contenu: 'Les fiches de TD des modules du semestre 6 peuvent désormais être déposées sur la plateforme ; elles seront validées sous 48 h.', typeCible: 'FILIERE', idCible: 1, datePublication: jours(6) })
  db.annonces.push({ id: idAnn(), auteurId: admin.id, titre: 'Maintenance mensuelle de la plateforme', contenu: 'Un entretien technique est prévu samedi de 6 h à 8 h : le service sera momentanément indisponible.', typeCible: 'ECOLE', idCible: null, datePublication: jours(25) })

  // ---- Notifications ----
  const notification = (utilisateurId, type, titre, contenu, lien, lu, date) => {
    db.notifications.push({ id: idNot(), utilisateurId, type, titre, contenu, lien, lu, date })
  }
  notification(nadège.id, 'DEPOT_VALIDE', 'Dépôt validé', 'Votre document « Rapport de stage — plateforme de suivi logistique » a été validé et publié.', '/documents/5', true, jours(99))
  notification(nadège.id, 'DEPOT_REJETE', 'Dépôt rejeté', '« Annales — Compilation 2024 » a été rejeté : document déjà disponible en version officielle dans le dépôt du module.', '/documents/11', false, jours(7))
  notification(nadège.id, 'NOUVEAU_DOCUMENT', 'Nouveau document dans votre filière', '« Fiche TD 3 — SQL avancé (jointures et sous-requêtes) » a été publié pour Génie Logiciel.', '/documents/3', false, jours(12))
  notification(nadège.id, 'ANNONCE', 'Annonce — Lancement officiel de La Ruche — la GED de l’ENSPD', 'La ruche documentaire est ouverte pour toutes les filières et toutes les promotions : chaque document trouve sa cellule…', '/notifications', false, jours(1))
  notification(nadège.id, 'ANNONCE', 'Annonce — Collecte des fiches de TD — Génie Logiciel', 'Les fiches de TD des modules du semestre 6 peuvent désormais être déposées sur la plateforme…', '/notifications', false, jours(6))
  notification(nadège.id, 'NOUVEAU_DOCUMENT', 'Nouveau document — Cours — Analyse 2 (tronc commun)', 'Un nouveau cours a été publié et est accessible à toute l’école.', '/documents/15', true, jours(34))
  notification(franklin.id, 'DEPOT_VALIDE', 'Dépôt validé', 'Votre compte rendu « Compte rendu TP 4 — Sockets TCP/IP » a été validé et publié.', '/documents/4', true, jours(19))
  notification(moderateurGit.id, 'RELANCE_MODERATEUR', 'Relance — documents en attente', 'Plusieurs dépôts attendent votre examen depuis plus de 48 heures dans votre périmètre.', '/moderation/documents', false, heures(3))
  notification(patrick.id, 'AVERTISSEMENT', 'Avertissement reçu', 'Vous avez reçu un avertissement : contenus hors sujet déposés en plusieurs exemplaires.', '/notifications', false, jours(15))
  notification(yannick.id, 'NOUVEAU_DOCUMENT', 'Nouveau document dans votre filière', '« Cours — Transmission de données (chapitres 1 à 5) » a été publié pour Réseaux et Télécommunications.', '/documents/14', true, jours(29))

  // ---- Avertissements ----
  db.avertissements.push({ id: idAve(), utilisateurId: patrick.id, auteurId: moderateurGit.id, motif: 'Contenus hors sujet déposés en plusieurs exemplaires dans la bannette', date: jours(20) })
  db.avertissements.push({ id: idAve(), utilisateurId: patrick.id, auteurId: moderateurGit.id, motif: 'Relances abusives de documents déjà rejetés', date: jours(9) })

  // ---- Requêtes des modérateurs ----
  db.requetes.push({ id: idReq(), type: 'SUPPRESSION_DOCUMENT', cibleId: d25.id, emetteurId: moderateurGit.id, motif: 'Document de test déposé par erreur, sans intérêt pour la plateforme.', statut: 'EN_ATTENTE', decisionAdmin: null, decisionMotif: null, traiteeParId: null, date: jours(2) })
  db.requetes.push({ id: idReq(), type: 'SUPPRESSION_COMPTE', cibleId: patrick.id, emetteurId: moderateurGci.id, motif: 'Avertissements répétés et contenus hors sujet ; compte déjà suspendu.', statut: 'EN_ATTENTE', decisionAdmin: null, decisionMotif: null, traiteeParId: null, date: heures(20) })
  db.requetes.push({ id: idReq(), type: 'SUPPRESSION_DOCUMENT', cibleId: d27.id, emetteurId: moderateurGit.id, motif: "Affiche obsolète de l’édition passée, sans valeur d’archive.", statut: 'TRAITEE', decisionAdmin: 'ACCEPTA', decisionMotif: 'Suppression effectuée et vérifiée.', traiteeParId: admin.id, date: jours(31) })

  // ---- Journal d’activités (extrait de démonstration) ----
  const journal = (utilisateurId, action, cibleType, cibleId, details, date) => {
    db.journal.push({ id: idJou(), utilisateurId, action, cibleType, cibleId, details, date })
  }
  journal(admin.id, 'CREATION_COMPTE', 'UTILISATEUR', blaise.id, 'Création du compte étudiant de Blaise Kouam.', jours(70))
  journal(admin.id, 'DESIGNATION_MODERATEUR', 'UTILISATEUR', moderateurGit.id, 'Désignation de Serge Nkengli comme modérateur (périmètre : département GIT).', jours(90))
  journal(admin.id, 'DESIGNATION_MODERATEUR', 'UTILISATEUR', moderateurGci.id, 'Désignation de Estelle Nana comme modérateur (périmètre : département GCI).', jours(60))
  journal(admin.id, 'DEPOT_DOCUMENT', 'DOCUMENT', d6.id, 'Dépôt du document « Relevés de notes — Semestre 5 ».', jours(60))
  journal(moderateurGit.id, 'CONNEXION', 'SESSION', null, 'Connexion réussie.', jours(10))
  journal(nadège.id, 'CONNEXION', 'SESSION', null, 'Connexion réussie.', jours(12))
  journal(moderateurGit.id, 'ANNONCE', 'ANNONCE', 1, 'Publication de l’annonce « Réunion des délégués ».', jours(10))
  journal(franklin.id, 'DEPOT_DOCUMENT', 'DOCUMENT', d4.id, 'Dépôt du document « Compte rendu TP 4 — Sockets TCP/IP ».', jours(20))
  journal(moderateurGit.id, 'VALIDATION', 'DOCUMENT', d4.id, 'Validation du document « Compte rendu TP 4 ».', jours(19))
  journal(moderateurGit.id, 'REJET', 'DOCUMENT', d10.id, 'Rejet du document « Cours — Systèmes d’exploitation (numérisation) » : numérisation illisible.', jours(4))
  journal(moderateurGit.id, 'REJET', 'DOCUMENT', d11.id, 'Rejet du document « Annales — Compilation 2024 » : doublon officiel.', jours(7))
  journal(moderateurGit.id, 'AVERTISSEMENT', 'UTILISATEUR', patrick.id, 'Avertissement : relances abusives de documents déjà rejetés.', jours(9))
  journal(moderateurGit.id, 'SUSPENSION', 'UTILISATEUR', patrick.id, 'Suspension du compte après 2 avertissements.', jours(9))
  journal(nadège.id, 'TELECHARGEMENT', 'DOCUMENT', d2.id, 'Téléchargement de « Annales — Théorie des graphes ».', jours(21))
  journal(blaise.id, 'TELECHARGEMENT', 'DOCUMENT', d13.id, 'Téléchargement de « Cours — Résistance des matériaux ».', jours(24))
  journal(enseignantGit.id, 'NOUVELLE_VERSION', 'DOCUMENT', d1.id, 'Version 3 du « Polycopié — Algorithmique avancée ».', jours(6))
  journal(moderateurGit.id, 'ARCHIVAGE', 'DOCUMENT', d20.id, "Archivage de l’emploi du temps de l’année passée.", jours(30))
  journal(admin.id, 'REQUETE_TRAITEE', 'REQUETE', 3, 'Requête de suppression de document acceptée.', jours(30))
  journal(admin.id, 'SUPPRESSION_DOCUMENT', 'DOCUMENT', d27.id, "Suppression de « Ancienne affiche — Semaine de l’industrie 2025 ».", jours(30))
  journal(moderateurGit.id, 'REQUETE_EMISE', 'REQUETE', 1, 'Suggestion de suppression du document « Document de test ».', jours(2))
  journal(nadège.id, 'SIGNALEMENT', 'COMMENTAIRE', 6, 'Signalement d’un commentaire : publicité et démarchage.', jours(2))
  journal(enseignantAttente.id, 'CONNEXION', 'SESSION', null, 'Tentative de connexion : compte en attente de validation.', jours(5))
  journal(admin.id, 'ANNONCE', 'ANNONCE', 2, "Publication de l’annonce « Lancement officiel de La Ruche — la GED de l’ENSPD ».", jours(1))

  // Tri chronologique décroissant du journal
  db.journal.sort((a, b) => new Date(b.date) - new Date(a.date))
  return db
}
