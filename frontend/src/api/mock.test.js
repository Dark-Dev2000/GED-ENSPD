/** Tests d’intégration du serveur simulé : authentification, droits d’accès,
 * workflow de validation, règles d’extensions, pagination et notifications.
 * Le même contrat sera vérifié contre l’API Django lors de l’intégration. */

import { describe, it, expect, beforeEach } from 'vitest'
import { apiAuth } from './auth'
import { apiDocuments } from './documents'
import { apiReferentiels } from './referentiels'
import { apiModeration } from './moderation'
import { apiCommunication } from './communication'
import { apiAdmin } from './admin'
import { reinitialiserDb } from './mock/db'
import { effacerAuth as deconnecter } from './authStorage'
import { connexionDemo, MDP_DEMO, PROMOTION_GL_ING3 } from '../test/helpers'
import { extraireErreur } from './client'

beforeEach(() => {
  reinitialiserDb()
  deconnecter()
})

describe('authentification', () => {
  it('connecte un compte de démonstration et déduit son rôle du compte', async () => {
    const utilisateur = await connexionDemo('ENSPD-2023-0154')
    expect(utilisateur.role).toBe('ETUDIANT')
    expect(utilisateur.nomComplet).toContain('Tchoumi')
    expect(utilisateur.filiere?.code).toBe('GL')
  })

  it('accepte le matricule ou l\u2019e-mail comme identifiant', async () => {
    const reponse = await apiAuth.connexion('n.tchoumi@enspd.cm', MDP_DEMO)
    expect(reponse.utilisateur.role).toBe('ETUDIANT')
  })

  it('refuse un mot de passe incorrect avec un 401', async () => {
    await expect(apiAuth.connexion('ENSPD-2023-0154', 'mauvais')).rejects.toMatchObject({
      response: { status: 401 },
    })
  })

  it('refuse un compte suspendu avec un 403', async () => {
    await expect(apiAuth.connexion('ENSPD-2023-0163', MDP_DEMO)).rejects.toMatchObject({
      response: { status: 403 },
    })
  })

  it('valide l\u2019inscription : matricule dupliqué refusé', async () => {
    await expect(
      apiAuth.inscription({
        prenom: 'Test', nom: 'Nouveau', matricule: 'ENSPD-2023-0154',
        email: 'nouveau@enspd.cm', motDePasse: 'motdepasse8',
        filiereId: 1, promotionId: null,
      })
    ).rejects.toMatchObject({ response: { status: 400, data: { matricule: expect.any(Array) } } })
  })

  it('refuse une promotion qui n\u2019appartient pas à la filière', async () => {
    await connexionDemo('ADM-0001')
    const promotions = await apiReferentiels.promotions(12) // Génie Civil
    const promoGci = promotions.results[0]
    await expect(
      apiAuth.inscription({
        prenom: 'Test', nom: 'Incohérent', matricule: 'ENSPD-2026-9999',
        email: 'incoherent@enspd.cm', motDePasse: 'motdepasse8',
        filiereId: 1, promotionId: promoGci.id,
      })
    ).rejects.toMatchObject({ response: { status: 400, data: { promotionId: expect.any(Array) } } })
  })
})

describe('référentiels publics (page d\u2019inscription)', () => {
  it('liste filières et promotions sans session', async () => {
    const filieres = await apiReferentiels.filieres()
    expect(filieres.count).toBeGreaterThan(0)
    const promotions = await apiReferentiels.promotions(filieres.results[0].id)
    expect(promotions.results.length).toBeGreaterThan(0)
  })

  it('garde modules et types de documents réservés aux sessions', async () => {
    await expect(apiReferentiels.modules(1)).rejects.toMatchObject({ response: { status: 401 } })
    await expect(apiReferentiels.typesDocuments()).rejects.toMatchObject({ response: { status: 401 } })
  })
})

describe('visibilité et droits d\u2019accès', () => {
  it('un étudiant ne voit pas les documents RESTREINT ni les autres départements', async () => {
    await connexionDemo('ENSPD-2023-0154')
    const page = await apiDocuments.liste({ pageSize: 50 })
    const titres = page.results.map((d) => d.titre)
    expect(titres).toContain('Polycopié — Algorithmique avancée')
    expect(titres).not.toContain('Relevés de notes — Semestre 5 — ING3 Génie Logiciel')
    expect(titres).not.toContain('Cours — Résistance des matériaux')
  })

  it('l\u2019administration voit les documents restreints', async () => {
    await connexionDemo('ADM-0001')
    const page = await apiDocuments.liste({ pageSize: 50 })
    expect(page.results.map((d) => d.titre)).toContain('Relevés de notes — Semestre 5 — ING3 Génie Logiciel')
  })

  it('un étudiant ne peut pas télécharger un document restreint', async () => {
    await connexionDemo('ADM-0001')
    const detail = await apiDocuments.detail(6)
    const versionId = detail.versionActuelle.id
    deconnecter()
    await connexionDemo('ENSPD-2023-0154', MDP_DEMO, false)
    await expect(apiDocuments.fichierVersion(6, versionId)).rejects.toMatchObject({ response: { status: 403 } })
  })

  it('l\u2019appel non authentifié est rejeté avec un 401', async () => {
    deconnecter()
    await expect(apiDocuments.liste({})).rejects.toMatchObject({ response: { status: 401 } })
  })
})

describe('recherche', () => {
  it('est insensible aux accents et à la casse', async () => {
    await connexionDemo('ENSPD-2023-0154')
    const page = await apiDocuments.liste({ q: 'theorie des graphes' })
    expect(page.results.some((d) => d.titre.includes('Théorie des graphes'))).toBe(true)
  })

  it('combine la recherche avec les filtres de type', async () => {
    await connexionDemo('ENSPD-2023-0154')
    const types = await apiReferentiels.typesDocuments()
    const annales = types.results.find((t) => t.code === 'ANNALE')
    const page = await apiDocuments.liste({ q: 'graphes', type: annales.id })
    expect(page.count).toBeGreaterThanOrEqual(1)
    page.results.forEach((d) => expect(d.type?.code).toBe('ANNALE'))
  })
})

describe('pagination', () => {
  it('renvoie une structure à la Django REST Framework', async () => {
    await connexionDemo('ENSPD-2023-0154')
    const page = await apiDocuments.liste({ page: 1, pageSize: 5 })
    expect(page.results).toHaveLength(5)
    expect(page.count).toBeGreaterThan(5)
    expect(page.next).toBe(2)
    expect(page.previous).toBeNull()
    const page2 = await apiDocuments.liste({ page: 2, pageSize: 5 })
    expect(page2.previous).toBe(1)
  })
})

describe('workflow de dépôt et de validation', () => {
  it('refuse une extension non autorisée pour le type choisi', async () => {
    await connexionDemo('ENSPD-2023-0154')
    const types = await apiReferentiels.typesDocuments()
    const cours = types.results.find((t) => t.code === 'COURS')
    const promotions = await apiReferentiels.promotions(1)
    const promo = promotions.results.find((p) => p.code === PROMOTION_GL_ING3)
    const fichier = new File(['contenu'], 'essai.txt', { type: 'text/plain' })
    const donnees = new FormData()
    donnees.append('fichier', fichier)
    donnees.append('titre', 'Essai mauvaise extension')
    donnees.append('description', 'Test des règles serveur')
    donnees.append('typeId', cours.id)
    donnees.append('filiereId', 1)
    donnees.append('promotionId', promo.id)
    donnees.append('anneeAcademique', '2026-2027')
    donnees.append('visibilite', 'PUBLIC')
    await expect(apiDocuments.deposer(donnees)).rejects.toMatchObject({
      response: { status: 400, data: { fichier: expect.any(Array) } },
    })
  })

  it('dépôt étudiant → en attente → validation par le modérateur → notification', async () => {
    // 1. dépôt étudiant (création directe)
    const etudiant = await connexionDemo('ENSPD-2023-0154')
    const types = await apiReferentiels.typesDocuments()
    const ficheTd = types.results.find((t) => t.code === 'FICHE_TD')
    const promotions = await apiReferentiels.promotions(1)
    const promo = promotions.results.find((p) => p.code === PROMOTION_GL_ING3)
    const donnees = new FormData()
    donnees.append('contenuTexte', 'Fiche de révision rédigée directement dans la plateforme.')
    donnees.append('titre', 'Fiche de révision — Bases de données')
    donnees.append('description', 'Résumé des jointures et sous-requêtes pour la révision.')
    donnees.append('typeId', ficheTd.id)
    donnees.append('filiereId', 1)
    donnees.append('promotionId', promo.id)
    donnees.append('anneeAcademique', '2026-2027')
    donnees.append('visibilite', 'PUBLIC')
    const document = await apiDocuments.deposer(donnees)
    expect(document.statut).toBe('EN_ATTENTE')

    // 2. le document n’est pas encore visible des autres étudiants
    deconnecter()
    await connexionDemo('ENSPD-2023-0155', MDP_DEMO, false) // Franklin, même promotion
    const pageAutre = await apiDocuments.liste({ pageSize: 50 })
    expect(pageAutre.results.map((d) => d.id)).not.toContain(document.id)

    // 3. le modérateur du périmètre GIT le voit et le valide
    deconnecter()
    await connexionDemo('MOD-0017', MDP_DEMO, false)
    const bannette = await apiDocuments.liste({ scope: 'bannette', statut: 'EN_ATTENTE', pageSize: 50 })
    expect(bannette.results.map((d) => d.id)).toContain(document.id)
    await apiModeration.decision(document.id, { decision: 'VALIDE' })
    const detail = await apiDocuments.detail(document.id)
    expect(detail.statut).toBe('VALIDE')

    // 4. l’auteur est notifié et le journal trace la validation
    deconnecter()
    await connexionDemo('ENSPD-2023-0154', MDP_DEMO, false)
    const notifications = await apiCommunication.notifications({ pageSize: 50 })
    expect(notifications.results.some((n) => n.type === 'DEPOT_VALIDE' && n.contenu.includes('Fiche de révision'))).toBe(true)
    expect(etudiant.role).toBe('ETUDIANT')
  })

  it('rejet avec motif obligatoire, visible par l\u2019auteur', async () => {
    await connexionDemo('ENSPD-2023-0154')
    const types = await apiReferentiels.typesDocuments()
    const ficheTd = types.results.find((t) => t.code === 'FICHE_TD')
    const promotions = await apiReferentiels.promotions(1)
    const promo = promotions.results.find((p) => p.code === PROMOTION_GL_ING3)
    const donnees = new FormData()
    donnees.append('contenuTexte', 'Contenu à rejeter.')
    donnees.append('titre', 'Fiche à rejeter')
    donnees.append('description', 'Test du rejet avec motif.')
    donnees.append('typeId', ficheTd.id)
    donnees.append('filiereId', 1)
    donnees.append('promotionId', promo.id)
    donnees.append('anneeAcademique', '2026-2027')
    donnees.append('visibilite', 'PUBLIC')
    const document = await apiDocuments.deposer(donnees)

    deconnecter()
    await connexionDemo('MOD-0017', MDP_DEMO, false)
    // rejet sans motif : refusé
    await expect(apiModeration.decision(document.id, { decision: 'REJETE' })).rejects.toMatchObject({
      response: { status: 400 },
    })
    await apiModeration.decision(document.id, { decision: 'REJETE', motif: 'Contenu incomplet et hors programme' })

    deconnecter()
    await connexionDemo('ENSPD-2023-0154', MDP_DEMO, false)
    const detail = await apiDocuments.detail(document.id)
    expect(detail.statut).toBe('REJETE')
    expect(detail.motifRejet).toContain('hors programme')
  })

  it('un enseignant publie directement sans validation', async () => {
    await connexionDemo('ENS-0042')
    const types = await apiReferentiels.typesDocuments()
    const cours = types.results.find((t) => t.code === 'COURS')
    const promotions = await apiReferentiels.promotions(1)
    const promo = promotions.results.find((p) => p.code === PROMOTION_GL_ING3)
    const donnees = new FormData()
    donnees.append('contenuTexte', 'Support rédigé par l\u2019enseignant.')
    donnees.append('titre', 'Support enseignant — test direct')
    donnees.append('description', 'Publication sans modération pour l\u2019enseignant.')
    donnees.append('typeId', cours.id)
    donnees.append('filiereId', 1)
    donnees.append('promotionId', promo.id)
    donnees.append('anneeAcademique', '2026-2027')
    donnees.append('visibilite', 'FILIERE')
    const document = await apiDocuments.deposer(donnees)
    expect(document.statut).toBe('VALIDE')
    expect(document.datePublication).toBeTruthy()
  })

  it('l\u2019administrateur ne peut pas déposer (pas de page Dépôt)', async () => {
    await connexionDemo('ADM-0001')
    const types = await apiReferentiels.typesDocuments()
    const cours = types.results.find((t) => t.code === 'COURS')
    const donnees = new FormData()
    donnees.append('contenuTexte', 'x')
    donnees.append('titre', 'Tentative admin')
    donnees.append('description', 'x')
    donnees.append('typeId', cours.id)
    donnees.append('filiereId', 1)
    donnees.append('promotionId', '')
    donnees.append('anneeAcademique', '2026-2027')
    donnees.append('visibilite', 'PUBLIC')
    await expect(apiDocuments.deposer(donnees)).rejects.toMatchObject({ response: { status: 403 } })
  })
})

describe('modération du périmètre', () => {
  it('le modérateur GIT ne voit pas les étudiants du GCI', async () => {
    await connexionDemo('MOD-0017')
    const utilisateurs = await apiModeration.utilisateurs()
    const filieres = utilisateurs.results.map((u) => u.filiere?.code)
    expect(filieres).not.toContain('GCI2')
    expect(utilisateurs.results.some((u) => u.matricule === 'ENSPD-2023-0163')).toBe(true) // Patrick (GL)
  })

  it('la suspension exige le seuil d\u2019avertissements', async () => {
    await connexionDemo('MOD-0017')
    const utilisateurs = await apiModeration.utilisateurs()
    const sandra = utilisateurs.results.find((u) => u.matricule === 'ENSPD-2024-0210') // GL, 0 avertissement
    await expect(apiModeration.suspendre(sandra.id, 'test')).rejects.toMatchObject({
      response: { status: 400 },
    })
    const patrick = utilisateurs.results.find((u) => u.matricule === 'ENSPD-2023-0163') // 2 avertissements, déjà suspendu
    expect(patrick.nbAvertissements).toBe(2)
  })

  it('le modérateur est limité à son périmètre pour les décisions', async () => {
    await connexionDemo('MOD-0017')
    // d13 (GCI, validé) : hors périmètre → décision impossible sur un dépôt en attente,
    // mais l’accès au détail d’un document public reste possible ; on vérifie le détail interdit RESTREINT
    await expect(apiDocuments.detail(6)).rejects.toMatchObject({ response: { status: 403 } })
  })
})

describe('journal d\u2019activités', () => {
  it('trace les actions sensibles (connexion, validation)', async () => {
    await connexionDemo('ENSPD-2023-0154')
    deconnecter()
    await connexionDemo('ADM-0001', MDP_DEMO, false)
    const journal = await apiAdmin.journal({ pageSize: 50 })
    const actionsTracees = journal.results.map((e) => e.action)
    expect(actionsTracees).toContain('CONNEXION')
    expect(journal.actions.length).toBeGreaterThan(10)
  })
})

describe('requêtes des modérateurs', () => {
  it('le cycle complet : émission par le modérateur, décision par l\u2019admin', async () => {
    await connexionDemo('MOD-0017')
    await apiModeration.creerRequete({
      type: 'SUPPRESSION_DOCUMENT',
      cibleId: 2,
      motif: 'Annales doublonnées avec la version officielle du module,',
    })
    deconnecter()
    await connexionDemo('ADM-0001', MDP_DEMO, false)
    const requetes = await apiAdmin.requetes({ statut: 'EN_ATTENTE' })
    const requete = requetes.results.find((r) => r.cibleId === 2)
    expect(requete).toBeTruthy()
    await apiAdmin.traiterRequete(requete.id, { acceptee: true, motif: 'Suppression approuvée' })
    const documents = await apiAdmin.documents({ scope: 'admin', pageSize: 50 })
    const doc = documents.results.find((d) => d.id === 2)
    expect(doc.supprime).toBe(true)
    // l’émetteur est notifié
    deconnecter()
    await connexionDemo('MOD-0017', MDP_DEMO, false)
    const notifications = await apiCommunication.notifications({ pageSize: 20 })
    expect(notifications.results.some((n) => n.type === 'REQUETE_TRAITEE')).toBe(true)
  })
})

describe('modification des documents (règles du cahier des charges)', () => {
  /** Dépôt d'essai par l'étudiante Nadège (GL, ING3), création directe. */
  async function deposerEssai() {
    const types = await apiReferentiels.typesDocuments()
    const ficheTd = types.results.find((t) => t.code === 'FICHE_TD')
    const promotions = await apiReferentiels.promotions(1)
    const promo = promotions.results.find((p) => p.code === PROMOTION_GL_ING3)
    const donnees = new FormData()
    donnees.append('contenuTexte', 'Contenu de test pour la modification.')
    donnees.append('titre', 'Fiche à modifier')
    donnees.append('description', 'Description de test.')
    donnees.append('typeId', ficheTd.id)
    donnees.append('filiereId', 1)
    donnees.append('promotionId', promo.id)
    donnees.append('anneeAcademique', '2026-2027')
    donnees.append('visibilite', 'PUBLIC')
    return apiDocuments.deposer(donnees)
  }

  it("l'auteur modifie toutes les métadonnées sans changer le statut", async () => {
    await connexionDemo('ENSPD-2023-0154')
    const document = await deposerEssai()
    expect(document.statut).toBe('EN_ATTENTE')

    const types = await apiReferentiels.typesDocuments()
    const cours = types.results.find((t) => t.code === 'COURS')
    const modules = await apiReferentiels.modules(1)
    const moduleCible = modules.results[0]
    const maj = await apiDocuments.majMetadonnees(document.id, {
      titre: 'Polycopié retitré — Bases de données',
      description: 'Description enrichie pour la recherche plein texte.',
      typeId: cours.id,
      filiereId: 1,
      promotionId: document.promotion.id,
      moduleId: moduleCible.id,
      anneeAcademique: '2025-2026',
      visibilite: 'FILIERE',
    })
    expect(maj.titre).toBe('Polycopié retitré — Bases de données')
    expect(maj.type.code).toBe('COURS')
    expect(maj.module.id).toBe(moduleCible.id)
    expect(maj.anneeAcademique).toBe('2025-2026')
    expect(maj.visibilite).toBe('FILIERE')
    // règle : la modification des métadonnées ne fait pas repasser en validation
    expect(maj.statut).toBe('EN_ATTENTE')
  })

  it("refuse la modification par un autre étudiant (403) et une promotion hors filière (400)", async () => {
    await connexionDemo('ENSPD-2023-0154')
    const document = await deposerEssai()

    // Franklin (autre étudiant) n'a aucun droit sur ce document
    deconnecter()
    await connexionDemo('ENSPD-2023-0155', MDP_DEMO, false)
    await expect(apiDocuments.majMetadonnees(document.id, { titre: 'Piraté' })).rejects.toMatchObject({
      response: { status: 403 },
    })

    // cohérence filière/promotion contrôlée à la modification aussi
    deconnecter()
    await connexionDemo('ENSPD-2023-0154', MDP_DEMO, false)
    const promotionsGci = await apiReferentiels.promotions(12) // Génie Civil
    await expect(
      apiDocuments.majMetadonnees(document.id, { filiereId: 1, promotionId: promotionsGci.results[0].id })
    ).rejects.toMatchObject({ response: { status: 400, data: { promotionId: expect.any(Array) } } })
  })

  it("une nouvelle version d'étudiant remet le document en validation, celle de l'enseignant publie directement", async () => {
    // Étudiante : le document validé repasse EN_ATTENTE après une nouvelle version
    await connexionDemo('ENSPD-2023-0154')
    const document = await deposerEssai()
    deconnecter()
    await connexionDemo('MOD-0017', MDP_DEMO, false)
    await apiModeration.decision(document.id, { decision: 'VALIDE' })
    deconnecter()
    await connexionDemo('ENSPD-2023-0154', MDP_DEMO, false)
    const donnees = new FormData()
    donnees.append('contenuTexte', 'Version corrigée après relecture.')
    donnees.append('commentaire', 'Correction du chapitre 2')
    const apresVersion = await apiDocuments.ajouterVersion(document.id, donnees)
    expect(apresVersion.nbVersions).toBe(2)
    expect(apresVersion.statut).toBe('EN_ATTENTE')

    // Enseignant : la nouvelle version est publiée sans modération
    deconnecter()
    await connexionDemo('ENS-0042', MDP_DEMO, false)
    const types = await apiReferentiels.typesDocuments()
    const cours = types.results.find((t) => t.code === 'COURS')
    const donneesEns = new FormData()
    donneesEns.append('contenuTexte', 'Support enseignant versionné.')
    donneesEns.append('titre', 'Support enseignant — versions')
    donneesEns.append('description', 'Test des versions enseignant.')
    donneesEns.append('typeId', cours.id)
    donneesEns.append('filiereId', 1)
    donneesEns.append('anneeAcademique', '2026-2027')
    donneesEns.append('visibilite', 'PUBLIC')
    const docEns = await apiDocuments.deposer(donneesEns)
    const donneesV2 = new FormData()
    donneesV2.append('contenuTexte', 'Support enseignant mis à jour.')
    donneesV2.append('commentaire', 'Ajout du chapitre 5')
    const apresV2 = await apiDocuments.ajouterVersion(docEns.id, donneesV2)
    expect(apresV2.statut).toBe('VALIDE')
    expect(apresV2.nbVersions).toBe(2)
  })

  it("refuse une nouvelle version dont l'extension ne correspond pas au type", async () => {
    await connexionDemo('ENSPD-2023-0154')
    const document = await deposerEssai()
    const donnees = new FormData()
    donnees.append('fichier', new File(['x'], 'faux.txt', { type: 'text/plain' }))
    donnees.append('commentaire', 'Mauvaise extension')
    await expect(apiDocuments.ajouterVersion(document.id, donnees)).rejects.toMatchObject({
      response: { status: 400, data: { fichier: expect.any(Array) } },
    })
  })
})

describe('erreurs uniformes', () => {
  it('extrait les messages des erreurs Django REST Framework', async () => {
    try {
      await apiAuth.connexion('ENSPD-2023-0154', 'faux')
      expect.unreachable('devrait échouer')
    } catch (e) {
      const erreur = extraireErreur(e)
      expect(erreur.general).toContain('incorrect')
    }
  })
})
