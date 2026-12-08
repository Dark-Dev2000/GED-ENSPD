# Contrat d'API — GED ENSPD

> Ce contrat est implémenté par le serveur simulé du front (`src/api/mock/`) et servira de
> spécification directe pour Django REST Framework. Formes de réponse et d'erreur
> identiques à la DRF : listes paginées `{count, next, previous, results}` ; erreurs
> `{detail: "…"}` (globale) ou `{champ: ["message"]}` (validation) ; codes 200/201/204,
> 400, 401, 403, 404.
>
> Authentification : jeton Bearer `Authorization: Bearer <access>` (SimpleJWT côté
> Django) ; rafraîchissement automatique par le client Axios.

Conventions : base `/api/` ; `pageSize` (alias `page_size`, max 50) ; tri `tri` ∈
`date` (défaut), `date_asc`, `titre`, `pertinence` (activé par la présence de `q`) ;
la recherche `q` est insensible aux accents et à la casse.

## 1. Authentification et profil

| Méthode et route | Rôle d'accès | Description |
|---|---|---|
| `POST /auth/inscription/` | public | Inscription étudiant : `{prenom, nom, matricule, email, filiereId, promotionId, motDePasse}`. Unicité matricule/e-mail ; cohérence promotion↔filière ; mot de passe ≥ 8. → `201 {detail}` |
| `POST /auth/connexion/` | public | `{identifiant, motDePasse}` où identifiant = matricule **ou** e-mail. → `{access, refresh, utilisateur}` (utilisateur sérialisé avec filière, promotion, périmètres). Le rôle vient du compte ; 401 si identifiants invalides ; 403 si compte suspendu ou en attente de validation. |
| `POST /auth/rafraichir/` | public | `{refresh}` → `{access}` ; 401 si jeton invalide. |
| `POST /auth/mot-de-passe/oublie/` | public | `{email}` → toujours `{detail}` (pas d'énumération de comptes). Envoi d'e-mail par le back-end. |
| `POST /auth/mot-de-passe/reinitialiser/` | public | `{token, motDePasse}` → `{detail}`. |
| `GET /auth/profil/` | connecté | Profil détaillé (filière, promotion, périmètres si modérateur, nb d'avertissements). |
| `PATCH /auth/profil/` | connecté | `{prenom?, nom?}` → profil mis à jour. |
| `POST /auth/changer-mot-de-passe/` | connecté | `{ancien, nouveau, confirmation}` ; erreurs par champ. |
| `DELETE /auth/profil/` | connecté | Suppression (soft) du propre compte → `204`. Le back-end vérifiera le mot de passe fourni dans le corps. |

## 2. Référentiels

Routes **publiques** (sans session) : `departements`, `filieres`, `promotions` — la page d'inscription publique charge ses listes déroulantes ici. `modules` et `types-documents` restent réservés aux comptes connectés.

| Méthode et route | Accès | Description |
|---|---|---|
| `GET /referentiels/departements/` | public | `results: [{id, code, nom, chef, nbFilieres, nbDocuments}]` |
| `GET /referentiels/filieres/?departement=` | public | `departement` = id ou `TC` (tronc commun) |
| `GET /referentiels/promotions/?filiere=` | public | promotions avec `nbDocuments` |
| `GET /referentiels/modules/?filiere=` | connecté | modules avec `nbDocuments` |
| `GET /referentiels/types-documents/` | connecté | types + `extensions: ["pdf", …]` + `visibiliteDefaut` + `nbDocuments` |
| `GET /explorateur/compteurs/?departement=&filiere=&promotion=` | connecté | retourne `{niveau: departements|filieres|promotions|modules, entites: [{id, code, nom, nbDocuments}]}` selon le niveau de drill |

## 3. Documents

### `GET /documents/` — liste filtrée et paginée

Paramètres : `scope` ∈ `tous` (défaut : validés/archivés visibles), `mes` (mes dépôts),
`bannette` (modérateur : périmètre, hors RESTREINT sauf les siens), `admin` (tout,
corbeille incluse), `pourvous` (filière/promotion de l'utilisateur) ;
`statut`, `type`, `departement` (id ou `TC`), `filiere`, `promotion`, `module`, `annee`,
`auteur` (matricule numérique id), `q`, `tri`, `page`, `pageSize`.

Chaque résultat est sérialisé avec :

```json
{
  "id": 1, "titre": "Polycopié — Algorithmique avancée",
  "description": "…", "anneeAcademique": "2026-2027",
  "visibilite": "PUBLIC", "statut": "VALIDE", "origine": "IMPORT",
  "motifRejet": null, "supprime": false,
  "dateDepot": "…", "datePublication": "…", "dateSuppression": null,
  "type": {"id": 1, "code": "COURS", "libelle": "Cours (polycopié)", "visibiliteDefaut": "PUBLIC"},
  "departementId": 1,
  "filiere": {"id": 1, "code": "GL", "nom": "Génie Logiciel"},
  "promotion": {"id": 6, "code": "GL-ING3-2026", "niveau": "ING3"},
  "module": {"id": 1, "code": "ALGO", "intitule": "Algorithmique et structures de données"},
  "auteur": {"id": 2, "nomComplet": "Aline Mbarga", "matricule": "ENS-0042", "role": "ENSEIGNANT"},
  "nbVersions": 3, "nbCommentaires": 2,
  "versionActuelle": {"id": 3, "numeroVersion": 3, "dateDepot": "…", "tailleOctets": 361000, "commentaire": "…"},
  "droits": {"telecharger": true, "modifier": false, "restaurer": false,
             "nouvelleVersion": false, "archiver": false, "desarchiver": false,
             "supprimer": false, "restaurerCorbeille": false, "signaler": true}
}
```

### Autres routes documents

| Méthode et route | Description |
|---|---|
| `POST /documents/` | Dépôt — **multipart** : `fichier` **ou** `contenuTexte`, + `titre`, `description`, `typeId`, `filiereId`, `promotionId`, `moduleId?`, `anneeAcademique`, `visibilite`, `commentaire?`, `origine` (`SCAN` pour un scan caméra). Statut initial : `EN_ATTENTE` (étudiant/modérateur) ou `VALIDE` (enseignant). Erreurs : extensions non autorisées pour le type, > 20 Mo, métadonnées. → `201` document sérialisé. |
| `GET /documents/{id}/` | Détail + `versions[]` (numéro, auteur, commentaire, taille, statut, `actif`, empreinte SHA-256). 403 si non visible. |
| `PATCH /documents/{id}/` | Métadonnées (titre, description, type, filière, promotion, module, année, visibilité) — auteur ou admin. |
| `POST /documents/{id}/versions/` | Nouvelle version (multipart `fichier` ou `contenuTexte`, `commentaire` obligatoire) → le document repasse EN_ATTENTE (enseignant : VALIDE). |
| `POST /documents/{id}/versions/{vid}/restaurer/` | Restauration d'une version antérieure (auteur, modérateur du périmètre, admin). |
| `GET /documents/{id}/versions/{vid}/fichier/` | **Téléchargement contrôlé** → `{nom, tailleOctets, dataUrl, texte, indisponible}`. 403 si non autorisé. En production : URL pré-signée courte durée ou streaming. |
| `POST /documents/{id}/signaler/` | `{motif}` → signalement vers l'administration. |
| `POST /documents/{id}/archiver/` · `desarchiver/` | Admin uniquement. |
| `GET/POST /documents/{id}/commentaires/` | Fil de discussion (visibles) ; contenu 2–1000 caractères. |

## 4. Modération (périmètre du modérateur)

| Méthode et route | Description |
|---|---|
| `GET /moderation/utilisateurs/` | Étudiants du périmètre (détail + avertissements récents). |
| `POST /moderation/utilisateurs/{id}/avertir/` | `{motif}` — notifie l'étudiant, trace le journal. |
| `POST /moderation/utilisateurs/{id}/suspendre/` | `{motif}` — **exige ≥ 2 avertissements** (400 sinon). |
| `POST /moderation/utilisateurs/{id}/reactiver/` | Réactivation. |
| `GET /moderation/requetes/` · `POST /moderation/requetes/` | Suggestions : `{type: SUPPRESSION_DOCUMENT|SUPPRESSION_COMPTE, cibleId, motif}` ; doublon en attente → 400 ; notifie l'administration. |
| `POST /moderation/documents/{id}/decision/` | `{decision: VALIDE|REJETE, motif}` ; motif obligatoire (≥ 5 caractères) pour un rejet. VALIDE → publication selon visibilité + notifications (auteur + audience) ; REJETE → motif transmis à l'auteur. |

## 5. Annonces et notifications

| Méthode et route | Description |
|---|---|
| `GET /annonces/?boite=recues|envoyees|toutes` | Annonces ciblées reçues / publiées / toutes (admin). |
| `POST /annonces/` | `{titre, contenu, typeCible: ECOLE|DEPARTEMENT|FILIERE|PROMOTION, idCible}` ; ECOLE réservé à l'admin ; modérateur limité à son périmètre. Notifie tous les destinataires de la cible. |
| `DELETE /annonces/{id}/` | Auteur ou admin. |
| `GET /notifications/` | Liste paginée + `nonLues` ; `?nonLues=1`. |
| `POST /notifications/{id}/lue/` · `POST /notifications/tout-lu/` | Marquage de lecture. |
| `GET /notifications/non-lues/compteur/` | `{total}` (badge de la barre supérieure). |

## 6. Administration

| Méthode et route | Description |
|---|---|
| `GET /admin/comptes/?q&role&statut` | Comptes détaillés (rôle, statut, avertissements, périmètres). |
| `POST /admin/comptes/` | Création de compte (rôle quelconque, mot de passe initial ≥ 8). |
| `PATCH /admin/comptes/{id}/` | `{role?, statutCompte?}` — auto-modification interdite ; livre les périmètres si rôle modérateur retiré. |
| `POST /admin/comptes/{id}/valider-enseignant/` | EN_ATTENTE_VALIDATION → ACTIF + notification. |
| `DELETE /admin/comptes/{id}/` | Suppression (soft). |
| `GET /admin/moderateurs/` · `POST /admin/moderateurs/` · `DELETE /admin/moderateurs/{idUtilisateur}/` | Désignation `{utilisateurId, typePerimetre, idCible}` (rôle précédent conservé) ; révocation → restauration du rôle précédent. |
| `GET /admin/requetes/?statut=` · `POST /admin/requetes/{id}/traiter/` | `{acceptee, motif?}` (motif obligatoire au refus) ; acceptation = **exécution** (document supprimé / compte désactivé) + notification de l'émetteur. |
| `GET /admin/documents/` (scope=admin) · `POST /admin/documents/{id}/supprimer/` · `restaurer/` | Corbeille + restauration. |
| `GET /admin/commentaires/?statut&signale` · `POST …/masquer/` · `demasquer/` · `DELETE` | Modération des commentaires. |
| `GET /admin/signalements/?statut=` · `POST /admin/signalements/{id}/traiter/` | `{action: CLASSER_SANS_SUITE|MASQUER_COMMENTAIRE}`. |
| `POST/PATCH/DELETE /admin/structure/{departements|filieres|promotions|modules|types-documents}/…` | CRUD de la structure ; suppression refusée (400) si des éléments y sont rattachés. Les types portent leur visibilité par défaut et leurs extensions autorisées. |
| `GET /admin/journal/?utilisateur&action&debut&fin` | Journal paginé + `actions` (facettes pour le filtre). |

## 7. Codes d'erreur type (exemples réels du serveur simulé)

```json
// 401 (sans session)
{"detail": "Authentification requise ou session expirée."}
// 403 (document restreint)
{"detail": "Vous n'avez pas le droit de télécharger ce document."}
// 400 (validation dépôt)
{"fichier": ["Extension « txt » non autorisée pour ce type de document. Extensions acceptées : pdf, pptx, docx."]}
// 400 (suspension sans le seuil d'avertissements)
{"detail": "La suspension exige au moins 2 avertissements ; ce compte en compte 0."}
```

## 8. API externes utilisées

**Aucune API externe** n'est requise par le front MVP : tout fonctionne hors ligne avec le
serveur simulé. En production, le back-end pourra brancher : serveur SMTP (e-mails de
réinitialisation), stockage objet S3/MinIO (URL pré-signées), éventuellement un moteur de
recherche (Meilisearch/PostgreSQL full-text) — chacun sera documenté avec ses clés et son
coût dans la documentation finale (phase back-end).
