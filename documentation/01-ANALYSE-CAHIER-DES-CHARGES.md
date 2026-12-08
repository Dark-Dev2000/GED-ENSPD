# Rapport d'analyse du cahier des charges — GED ENSPD

> **Phase 0 du développement** — analyse fonctionnelle, architecture technique, modèle de
> données, contrat d'API, plan de développement et plan de tests. Ce rapport précède le
> développement du Front-End React (livré) et prépare le Back-End Django (phase suivante,
> après validation).

---

## 1. Présentation du projet

**GED ENSPD** est une plateforme de gestion électronique des documents pour l'École
Nationale Supérieure Polytechnique de Douala : centraliser, classer, sécuriser, valider,
diffuser et archiver la documentation utile aux étudiants — pour les **10 départements**,
toutes les filières et toutes les promotions (de la classe préparatoire intégrée au cycle
master).

Le projet répond à un constat issu de l'enquête de besoins (102 répondants) décrite dans le
cahier des charges : 97,1 % des étudiants reçoivent leurs documents via les groupes
WhatsApp, 43,2 % n'ont aucun système de classement fiable, et les recherches de documents
consomment un temps significatif avec des échecs fréquents.

**Source du présent travail** : `Cahier des charges technique — GED` (document DOCX,
phases 1 et 2 complètes, phase 3 « Réalisation » à venir) + le fichier `arch.txt`
(vision de navigation de l'auteur, que le présent rapport corrige et prolonge — voir §5).

## 2. Objectifs du MVP

| # | Objectif | Source |
|---|---|---|
| O1 | Classement clair : département → filière → promotion → module | Cahier, §2.1.1 ; enquête Q1–Q3 |
| O2 | Recherche multicritère plein texte, insensible aux accents et à la casse | Cahier, §2.1.1 ; enquête Q10 |
| O3 | Workflow de validation : tout dépôt étudiant passe par un modérateur de périmètre | Cahier, §2.1.1 ; enquête Q4/Q14 |
| O4 | Versionnage complet (v1, v2… avec auteur, commentaire, retour arrière) | Cahier, §2.1.1 |
| O5 | Sécurité : authentification, rôles déduits du compte, visibilité par document | Cahier, §2.1.1 et §2.2 |
| O6 | Diffusion ciblée + notifications (remplace le relais WhatsApp) | Cahier, §2.1.1 ; enquête Q5/Q18 |
| O7 | Annonces par les modérateurs, enseignants et administration | Cahier, §2.2.2–2.2.4 |
| O8 | Archivage des documents obsolètes, consultable selon les droits | Cahier, §2.1.1 |
| O9 | Traçabilité complète (journal d'activités) | Cahier, §2.2.4 |

Les fonctionnalités secondaires du cahier (assistant IA, bot Telegram, IA modérateur) sont
**hors périmètre MVP** et ne sont pas simulées dans le front (voir §6).

## 3. Utilisateurs et rôles

Quatre rôles, **toujours déduits du compte** (jamais choisis à l'écran) :

| Rôle | Capacités principales | Pages dédiées |
|---|---|---|
| **Étudiant** | Créer/supprimer son compte, déposer (import, création directe, scan), lire, télécharger selon les droits, rechercher, commenter, signaler, suivre ses dépôts | Explorateur, Recherche, Détail, Dépôt, Mes documents, Notifications, Archive, Profil |
| **Enseignant** | Tout l'étudiant **+ publication directe sans modération** avec ciblage de diffusion (visibilité = groupe notifié) | Idem étudiant |
| **Modérateur** | Tout l'étudiant **+** bannette de validation de son périmètre (valider/rejeter avec motif), avertir, suspendre (≥ 2 avertissements), suggérer des suppressions, annonces | + Modération documents, Utilisateurs du périmètre, Annonces |
| **Administrateur** | Supervision totale : requêtes des modérateurs, comptes et rôles, modérateurs et périmètres, documents (corbeille), commentaires et signalements, structure académique, journal | + 8 pages d'administration. **Sans page Dépôt ni Mes documents** (vision `arch.txt`, conservée) |

Le compte enseignant est **validé par l'administration** (statut `EN_ATTENTE_VALIDATION`,
ajouté aux 2 statuts du diagramme de classes — voir §5, décision D2).

## 4. Architecture logicielle

```
┌──────────────────────────────┐         HTTPS (REST + JSON)         ┌──────────────────────────────┐
│   FRONT-END React (Vite)     │  ◄──────────────────────────────►  │   BACK-END Django + DRF      │
│                              │   Bearer JWT (SimpleJWT)           │                              │
│  SPA mobile-first (PWA)      │                                    │  apps/ : users, academic,    │
│  React Router (routes        │                                    │  documents, moderation,      │
│  protégées par rôle)         │                                    │  notifications, announcements│
│  Axios (client central +     │                                    │  comments, archive, core     │
│  intercepteurs 401/403)      │                                    │  Permissions par rôle et     │
│  Hook Form + Zod             │                                    │  périmètre ; validation ;    │
│                              │                                    │  journalisation              │
└──────────────────────────────┘                                    └───────────────┬──────────────┘
        Interface seule — ne touche jamais à la base ni aux fichiers                │
                                                          ┌─────────────────────────┼──────────────────┐
                                                          ▼                         ▼                  ▼
                                                   PostgreSQL                  Stockage privé       Tâches
                                                   (métadonnées,               fichiers hors base   (relances
                                                   versions, droits)           FS isolé → S3/MinIO  J+2/J+7)
```

Règles d'architecture posées dès le front :

1. **Séparation stricte interface / logique** : React ne sait pas d'où viennent les
   données ; il appelle une couche de services (`src/api/`) qui expose le contrat d'API.
2. **Le serveur est l'autorité** : toutes les règles (visibilité, droits de
   téléchargement, workflow de validation, seuil de suspension, plafond de 20 Mo,
   extensions par type) sont appliquées par le serveur — le front n'affiche que les
   actions autorisées. En mode simulé, c'est le module `src/api/mock/` qui joue ce rôle
   avec les mêmes codes HTTP et erreurs que Django REST Framework.
3. **Fichiers jamais dans la base** : les versions référencent un binaire (URL d'échantillon
   ou fichier téléversé) ; en production, stockage privé servi **après** contrôle des
   permissions (URL pré-signée courte durée ou streaming Django), jamais de dossier public.
4. **Remplacement mock → Django sans toucher à l'interface** : basculer
   `VITE_USE_MOCK=false` + `VITE_API_URL` suffit (adaptateur Axios).

## 5. Contradictions et ambiguïtés du cahier des charges — et arbitrages

Le cahier des charges et la vision de navigation contiennent des écarts, corrigés ici.
**Chaque arbitrage est réversible à la validation** (il suffit de le signaler) ; les
décisions D1 à D14 listent ce qui a été appliqué dans le front livré.

| # | Constat | Arbitrage retenu |
|---|---|---|
| D1 | Maquette 1 : « choix du profil de session (Étudiant ou Modérateur) » à la connexion | **Rejeté** — contraire à la sécurité et à `arch.txt` : le rôle est déduit du compte, aucun choix de profil. 4 rôles gérés, pas 2. |
| D2 | Diagramme de classes : `StatutCompte = ACTIF / SUSPENDU` seulement, mais `arch.txt` exige « valider un enseignant » | Ajout du statut **EN_ATTENTE_VALIDATION** (comptes enseignants créés en attente, activés par l'admin). |
| D3 | `arch.txt` liste le **module** parmi les métadonnées obligatoires, mais certains types ne s'y rattachent pas naturellement (formulaires, emplois du temps, mémoires) | Module **facultatif** dans le formulaire (aide explicite), contrôlé quand présent (doit appartenir à la filière). |
| D4 | Maquette 2 ne cite que « GIT, GMSI, Tronc Commun, QHSEI » (GMSI n'existe pas dans la liste officielle) | Les **10 départements officiels** (GIT, GESI, QHSEI, GAM, GMP, GPR, GE, GM, GP, GCI) + l'espace **Tronc commun** (classes préparatoires). |
| D5 | `arch.txt` [?] : l'enseignant publie-t-il sans modérateur ? | **Oui** — publication directe avec visibilité/ciblage obligatoire ( cohérent avec « notifier un groupe » du cahier §2.2.3) ; l'enseignant peut néanmoins être désigné modérateur par l'admin. |
| D6 | `arch.txt` [?] : une nouvelle version repasse-t-elle par la validation ? | **Oui pour étudiant et modérateur** (le document repasse EN_ATTENTE, la version validée précédente reste consultable entre-temps) ; **non pour l'enseignant** (D5). |
| D7 | `arch.txt` [?] : le modérateur voit-il les documents privés ? | **Non** — les documents à visibilité RESTREINT sont réservés à l'auteur et à l'administration (cohérent avec l'enquête Q15 : « moi + administration » pour les relevés de notes). |
| D8 | `arch.txt` [?] : recherche plein texte sur le contenu des fichiers (OCR) ? | **Hors MVP** : la recherche porte sur titre, description, module, type, auteur et année. L'OCR est une évolution (moteur de recherche dédié, cf. tableau 1 du cahier). |
| D9 | « Admin : pas de Dépôt ni Mes documents » (`arch.txt`) **mais** qui dépose les relevés de notes et formulaires officiels ? | Contradiction assumée : en production, créer un **compte « Scolarité » de rôle enseignant** (publie directement) pour les documents officiels. En démo, ces documents sont présents dans les données. À confirmer en phase back-end. |
| D10 | `arch.txt` propose un réglage « thème, langue » dans le profil | **Non implémenté en MVP** (bouton sans effet interdit) : langue unique FR ; thème clair. Reporté en évolution. |
| D11 | TypeCible des annonces : CLASSE, PROMOTION, FILIERE, DEPARTEMENT (diagramme) | « CLASSE » (groupes nommés) reporté en évolution ; MVP = **PROMOTION / FILIERE / DEPARTEMENT**, plus **ECOLE** pour l'admin (extension : l'annonce de lancement s'adresse à toute l'école). |
| D12 | Types de notification du diagramme : DEPOT_VALIDE, DEPOT_REJETE, RELANCE_MODERATEUR, NOUVEAU_DOCUMENT | Étendus (nécessaires au parcours) : **DEPOT_A_EXAMINER**, **ANNONCE**, **AVERTISSEMENT**, **REQUETE_ADMIN**, **REQUETE_TRAITEE**, **COMPTE_VALIDE**. |
| D13 | Le diagramme d'activité prévoit la **relance des modérateurs** après délai sans examen | Implémenté côté serveur simulé au chargement de la bannette (relance à 48 h) ; en production : tâche planifiée Django (celery/cron), J+2 et J+7. |
| D14 | Maquettes UI et arborescence projet du cahier déclarées « pas correctes » par l'auteur | Remplacées : navigation selon `arch.txt` corrigé (22 pages, matrice pages × rôles du §5 d'`arch.txt`) et arborescence du §7 ci-dessous. Le MCD des figures 6/8 est **respecté** (entités, énumérations, règles type×extension). |

Autres points confirmés tels quels : plafond de 20 Mo et contrôle règle type×extension au
dépôt (diagramme d'activité) ; rejet avec **motif obligatoire** ; restauration de version
par l'auteur ou le modérateur ; suspension après **2 avertissements** ; suggestions de
suppression (document/compte) décidées par l'admin avec motif ; journal des actions.

## 6. Périmètre fonctionnel du front livré

**Inclus (23 routes)** :

- **Publics** : Accueil (vitrine animée), Connexion, Inscription étudiant, Mot de passe oublié.
- **Communs connectés** : Explorateur (drill + « Pour vous » + chargement progressif),
  Recherche (surlignage, filtres, tri), Détail d'un document (visionneuse PDF/image/texte
  avec **plein écran**, versions avec restauration et téléchargement par version,
  commentaires, signalement, **édition des métadonnées et nouvelle version par l'auteur**),
  Dépôt (import / création directe / **scan caméra mobile natif**, indexation guidée),
  Mes documents (motif de rejet, correction, nouvelle version, métadonnées),
  Notifications et annonces (2 onglets), Archive, Profil (mot de passe, suppression de
  compte). Les documents sont présentés par une **page de couverture** (miniature papier
  avec bandeau du type, titre, auteur, promotion et année) plutôt que par une icône.
- **Modérateur** : Bannette de validation (3 onglets + décision avec motif obligatoire au
  rejet + suggestion de suppression), Utilisateurs du périmètre (avertir / suspendre /
  réactiver / suggérer, historique), Annonces.
- **Administrateur** : Requêtes (accepter = exécution + notification), Modérateurs
  (désignation + périmètre), Comptes (création, rôles, validation enseignant, suspension,
  suppression), Documents (corbeille, archivage), Commentaires (masquage, signalements),
  Structure académique (départements avec chef, filières, promotions, modules, types +
  extensions autorisées), Journal d'activités (filtres).

**Exclus du MVP (documentés, non simulés)** : assistant IA, bot Telegram, IA modérateur,
OCR plein texte sur fichiers, groupes « CLASSE », e-mails réels, service worker hors-ligne
(manifest PWA déjà en place).

## 7. Stack technique et arborescence

React 18 + Vite 5, JavaScript ES6+, **Tailwind CSS 3** (palette institutionnelle
#00355F, aucun dégradé), React Router 6, **Axios** (adaptateur mock/HTTP), React Hook
Form + Zod, lucide-react. Fonte Inter Variable embarquée.

Bibliothèques demandées et volontairement **non ajoutées** (avec motif) : TanStack Query
(le hook `useApi` + cache local suffisent au MVP, moins de dépendances), Recharts (aucun
graphique dans `arch.txt`), react-pdf (la visionneuse native `<object>`/`<img>` couvre
PDF/images sans alourdir le bundle — 178 Ko gzip au total).

```
ged-enspd/
├── frontend/
│   ├── index.html · vite.config.js · tailwind.config.js · postcss.config.js
│   ├── package.json (+package-lock.json) · .env.example · .gitignore
│   ├── public/            favicon, manifest.json (PWA), samples/ (22 fichiers de démo)
│   └── src/
│       ├── api/           client.js (Axios + intercepteurs), auth.js, referentiels.js,
│       │                  documents.js, moderation.js, communication.js, admin.js
│       │                  authStorage.js
│       │   └── mock/      server.js (dispatcher), routes-auth.js, routes-documents.js,
│       │                  routes-admin.js, helpers.js (droits, sérialiseurs), seed.js,
│       │                  db.js (localStorage), jetons.js, adapter.js
│       ├── components/    common/ (ui.jsx, Modal.jsx) · layout/ (AppShell, NavConfig)
│       │                  documents/ (DocumentCard, CouvertureDocument, Visionneuse,
│       │                  ListeVersions, Commentaires, FormulaireDepot,
│       │                  ModaleEditionDocument)
│       ├── context/      AuthContext.jsx · ToastContext.jsx · ThemeContext.jsx · LangueContext.jsx
│       ├── hooks/         useApi.js · useDebounce.js
│       ├── i18n/          dictionnaires.js (FR/EN)
│       ├── pages/         public/ (4) · etudiant/ (9) · moderateur/ (3) · admin/ (7)
│       ├── routes/        RouteProtegee.jsx (+RouteRoles)
│       ├── styles/        index.css
│       ├── test/          setup.js · helpers.js
│       ├── utils/         formats.js · roles.js
│       ├── App.jsx · main.jsx
│       └── (*.test.js/jsx : 49 tests Vitest)
├── documentation/         ce rapport, architecture, contrat API
└── (phase suivante) backend/ · database/ · déploiement
```

## 8. Modèle de données prévisionnel

Aligné sur les figures 6a–6c et 8a–8b du cahier (énumérations conservées) :

- **Comptes** : `Utilisateur` (matricule unique, e-mail, rôle ∈ {ETUDIANT, ENSEIGNANT,
  MODERATEUR, ADMINISTRATEUR}, statut ∈ {ACTIF, SUSPENDU, EN_ATTENTE_VALIDATION,
  SUPPRIME}, filière, promotion, rôle précédent pour les modérateurs) — **une table +
  champ rôle** plutôt que 4 tables héritées : plus simple à maintenir et conforme à
  « rôles déduits du compte » (décision à confirmer en phase back-end).
- **Structure** : `Departement` (chef), `Filiere` (département nullable = tronc commun),
  `Promotion` (filière + niveau ∈ {CP1, CP2, ING1, ING2, ING3, M1, M2} + année), `Module`
  (filière), `Groupe` (phase 2).
- **Référentiels** : `TypeDocument` (visibilité par défaut ∈ {PUBLIC, FILIERE, PROMOTION,
  DEPARTEMENT, RESTREINT}), `Extension` (6 formats), `RegleTypeExtension` (n..n).
- **Documents** : `Document` (titre, description, type, filière, promotion, module,
  année, visibilité, statut ∈ {EN_ATTENTE, VALIDE, REJETE, ARCHIVE}, origine ∈ {IMPORT,
  CREATION, SCAN}, motif de rejet, auteur, soft-delete) ; `VersionDocument` (numéro,
  fichier → stockage privé, empreinte SHA-256, taille, commentaire, auteur, statut) ;
  `Validation` (décision, motif, modérateur).
- **Communication** : `Notification` (type étendu D12, lu), `Annonce` (cible typée),
  `Commentaire` (statut de modération), `Signalement` (document/commentaire + motif).
- **Modération** : `PerimetreModerateur` (DEPARTEMENT / FILIERE / TRONC_COMMUN),
  `Avertissement`, `RequeteModerateur` (SUPPRESSION_DOCUMENT / SUPPRESSION_COMPTE,
  EN_ATTENTE / TRAITEE / REJETEE, décision admin).
- **Traçabilité** : `JournalActivite` (action, cible type/id, détails, utilisateur, date).

Index prévus (back-end) : document (statut, filière, promotion, type, visibilité),
version (document, numéro), notification (utilisateur, lu), journal (utilisateur, date).

## 9. API nécessaires (contrat)

Contrat complet et exemples dans `documentation/03-CONTRAT-API.md`. Vue d'ensemble :
~45 endpoints REST sous `/api/`, réponses paginées à la DRF
(`{count, next, previous, results}`), erreurs `{detail}` ou `{champ: [messages]}`,
authentification Bearer JWT avec rafraîchissement. Groupes : auth (8), référentiels (6),
explorateur (1), documents + versions + commentaires (13), modération (8), requêtes (2),
annonces/notifications (6), administration (15), journal (1).

## 10. Plan de développement (rappel des phases)

1. **Phase A — Front-end (livrée)** : design system, serveur simulé conforme au contrat,
   23 pages, 49 tests, build de production, tests navigateur par rôle + responsive,
   page Paramètres (thème clair/sombre/système, langue FR/EN), accueil animée.
   → **Point d'arrêt : validation par l'auteur avant toute suite.**
2. **Phase B — Back-end Django** : projet `config/`, apps métier, modèle de données §8,
   migrations, permissions, mêmes endpoints que le contrat, tests pytest-django,
   PostgreSQL, stockage privé, e-mails (réinitialisation), tâches planifiées (relances).
3. **Phase C — Intégration** : `VITE_USE_MOCK=false`, jeu d'essai, reprise des 45
   scénarios contre l'API réelle, corrections de contrat éventuelles.
4. **Phase D — Déploiement** : front Vercel (SPA + routage), back PythonAnywhere/Render
   ou VPS (gunicorn), PostgreSQL managé, S3/MinIO, CORS/HTTPS, GitHub (CI légère).

## 11. Plan de tests

- **Unitaires/intégration front (49 tests Vitest, tous au vert)** :
  - utilitaires (accents, tailles, surlignage, dates) — 10 tests ;
  - serveur simulé — 28 tests : connexion (matricule ou e-mail), refus 401/403 (mauvais
    mot de passe, compte suspendu), inscription (unicités, cohérence filière/promotion),
    visibilité (RESTREINT invisible aux étudiants, visible pour l'admin, 403 au
    téléchargement), recherche insensible aux accents + filtre type, pagination DRF,
    règle type×extension au dépôt, **workflow complet** dépôt → bannette → validation →
    notification, rejet sans motif refusé puis avec motif visible par l'auteur, publication
    directe enseignant, interdiction de dépôt pour l'admin, périmètre de modération,
    seuil de suspension (2 avertissements), journal tracé, cycle requête modérateur →
    décision admin → suppression exécutée + notification ;
    **modification selon le cahier des charges** : édition complète des métadonnées par
    l'auteur sans changer le statut, 403 pour un non-auteur, cohérence filière/promotion
    contrôlée à la modification, nouvelle version étudiant → retour EN_ATTENTE (règle D6)
    contre enseignant → publication directe, extension non autorisée refusée à la
    nouvelle version ;
  - gardes de routes (redirection sans session, restriction par rôle) — 4 tests ;
  - composants (connexion : comptes de démo, bascule mot de passe, erreur ; explorateur :
    départements, compteurs, filtres) — 5 tests.
- **Tests navigateur (exécutés via navigateur réel)** : parcours étudiant complet
  (connexion → explorateur → détail → recherche → dépôt → mes documents → notifications →
  archive → profil), validation réelle d'un dépôt par le modérateur (document publié),
  acceptation d'une requête par l'admin (exécution + notification), les 8 pages admin,
  redirections de rôles (admin sans Dépôt), responsive 390×844 et 360×800 (barre
  inférieure, bouton Scanner, menus), audit de débordement horizontal à 320/360/390 px
  sur toutes les pages, couvertures des documents (clair + sombre), édition complète des
  métadonnées depuis le détail, correction-renvoi d'un document rejeté (retour en
  bannette), plein écran de la visionneuse (API Fullscreen), anti-zoom des champs de
  saisie sur mobile (16 px). Aucune erreur JavaScript relevée.
- **Phase C (à venir)** : mêmes scénarios contre l'API Django + tests de charge léger sur
  la recherche, tests de sécurité (tentatives d'accès hors droits, CSRF, uploads
  malveillants — vérification MIME réelle côté serveur).

## 12. Ce qui reste à décider (aucun blocage pour valider le front)

1. D9 — compte dédié « Scolarité » pour les documents officiels (recommandé).
2. D2/D8 — statuts et visibilité : valider les listes retenues.
3. Nom de domaine et hébergement du back-end pour la phase D.
4. Facultatif : création d'un jeu d'essai plus large ou import du référentiel réel des
   filières ENSPD (les filières hors GIT du seed sont plausibles mais fictives).
