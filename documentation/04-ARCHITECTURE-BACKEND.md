# 04 — Architecture back-end (Django REST Framework + PostgreSQL)

> Ce document décrit l'implémentation réelle du back-end livré dans `backend/`.
> Il complète le contrat d'API (`03-CONTRAT-API.md`), qui reste la référence des
> formes de requêtes et de réponses.

## 1. Vue d'ensemble

```
Navigateur (React + Vite)
        │  JSON / multipart sur /api/…
        ▼
Django + Django REST Framework (backend/, port 8000)
        │  SimpleJWT (Bearer, access 12 h, refresh 30 j)
        │  contrôle des statuts de compte à chaque requête
        ▼
PostgreSQL 16 (structure académique, comptes, documents, journal d'audit)
        ▼
Stockage privé (backend/media/documents/…) — jamais servi publiquement :
tout téléchargement passe par GET /api/documents/{id}/versions/{vid}/fichier/
qui vérifie d'abord les droits, puis renvoie un data-URL base64.
```

Points clés :
- **Aucune URL publique de fichier** : le média n'est ni dans un dossier statique ni
  derrière nginx ; l'unique porte d'entrée est la route contrôlée (droits +
  journalisation `TELECHARGEMENT`).
- **Empreinte SHA-256 réelle** calculée sur les octets du fichier à chaque version.
- **Mots de passe hachés** (PBKDF2-SHA256 de Django) ; aucun mot de passe en clair.
- **Journal d'audit** : chaque action sensible (dépôt, validation, rejet, avertissement,
  suspension, suppression, archivage, connexion…) écrit une ligne dans
  `core_journalactivite`, consultable par l'administration avec filtres et facettes.

## 2. Applications Django

| Application | Responsabilité | Modèles principaux |
|---|---|---|
| `comptes` | Authentification, comptes, périmètres, avertissements | `Utilisateur` (modèle personnalisé), `PerimetreModeration`, `Avertissement`, `JetonReinitialisation` |
| `referentiels` | Structure académique et règles de dépôt | `Departement`, `Filiere`, `Promotion`, `Module`, `TypeDocument`, `Extension`, `RegleExtension` |
| `documents` | Cycle de vie documentaire et modération | `Document`, `VersionDocument`, `Validation`, `Commentaire`, `Signalement` |
| `communication` | Annonces ciblées, notifications, requêtes | `Annonce`, `Notification`, `RequeteModeration` |
| `core` | Journal d'audit, pagination, utilitaires | `JournalActivite` |

`config/` contient `settings.py` (configuration par variables d'environnement),
`urls.py` (montage unique sous `/api/`) et les points d'entrée WSGI/ASGI.

## 3. Comptes, rôles et statuts

- **Rôle porté par le compte** (`Utilisateur.role`) : `ETUDIANT`, `ENSEIGNANT`,
  `MODERATEUR`, `ADMINISTRATEUR` — l'utilisateur ne le choisit jamais (inscription
  = étudiant uniquement ; les autres comptes sont créés par l'administration).
- **Statut de compte** (`Utilisateur.statut_compte`) : `ACTIF`, `SUSPENDU`,
  `EN_ATTENTE_VALIDATION`, `SUPPRIME`. Une classe d'authentification dérivée de
  SimpleJWT (`comptes/authentication.py`) contrôle le statut à **chaque requête** :
  - compte supprimé ou jeton inconnu → `401 « Session invalide. Reconnectez-vous. »`
  - suspendu → `403 « Votre compte est suspendu. … »`
  - en attente → `403 « Votre compte est en attente de validation par l'administration. »`
- **Connexion** par matricule **ou** e-mail (comparaison sans accents ni casse),
  hachage vérifié côté Django.
- **Modérateur** : désigné par l'administration avec un périmètre
  (`DEPARTEMENT`, `FILIERE` ou `TRONC_COMMUN`). Son rôle précédent est mémorisé
  (`role_precedent`) et restauré à la révocation.

## 4. Cycle de vie d'un document

1. **Dépôt** (`POST /documents/`, multipart) : le statut initial dépend du rôle —
   `VALIDE` pour un enseignant (publication directe), `EN_ATTENTE` pour les autres ;
   l'administration ne dépose pas (les relevés/formulaires passent par un compte dédié).
2. **Validation** de la version courante par le modérateur du périmètre :
   `VALIDE` → publication selon la visibilité + notifications (auteur, audience) ;
   `REJETE` → motif obligatoire (≥ 5 caractères), transmis à l'auteur.
3. **Relance** : au-delà de 48 h d'attente, la consultation de la bannette déclenche
   une notification `RELANCE_MODERATEUR` (une seule fois par dépôt).
4. **Versions** : toute nouvelle version re-numérote (`numero_version` + 1),
   ré-initialise le statut du document et remet le compteur de relance à zéro ;
   le commentaire de version est obligatoire (historique). La restauration d'une
   version antérieure ne crée pas de fichier : elle change la version courante.
5. **Archivage / désarchivage** : réservés à l'administration, sur un document validé.
6. **Corbeille** : suppression logique (`supprime=true`, `date_suppression`) —
   invisible pour tous sauf l'administration ; restauration possible.
   La suppression effective peut aussi résulter de l'acceptation d'une requête
   de modération (`SUPPRESSION_DOCUMENT` / `SUPPRESSION_COMPTE`).

## 5. Visibilité et téléchargement

Règle de visibilité (`documents/services.py`, identique au diagramme de classes) :

| Visibilité | Qui voit le document validé |
|---|---|
| `PUBLIC` | tous les comptes connectés |
| `DEPARTEMENT` | membres du département d'indexation (via la filière) |
| `FILIERE` | membres de la filière |
| `PROMOTION` | membres de la promotion |
| `RESTREINT` | auteur + administration uniquement (types sensibles : relevés…) |

Par-dessus : l'**auteur** voit toujours ses dépôts (y compris en attente ou rejetés) ;
l'enseignant voit tous les documents validés ; les documents rejetés ou en attente
ne sont visibles que de leur auteur, de la modération du périmètre (pour examen)
et de l'administration. Le **téléchargement** est un droit distinct
(`peut_telecharger_doc`) : auteur, administration, et toute personne autorisée par la
visibilité du document validé/archivé — sauf `RESTREINT`.

Les métadonnées sont modifiables par l'**auteur ou l'administration**
(`PATCH /documents/{id}/`) avec cohérence filière ↔ promotion ↔ module et contrôle
de la visibilité (la valeur `RESTREINT` reste réservée aux types sensibles).

## 6. Recherche et tri

- `q` : mots séparés par des espaces, **tous** doivent figurer dans l'index
  textuel (`texte_recherche`) : titre + description + libellé du type + intitulé du
  module + nom de l'auteur + année académique, normalisés (minuscules, sans accents).
  Insensible à la casse et aux accents, comme le contrat.
- `tri` : `date` (défaut), `date_asc`, `titre`, et `pertinence` (activé par la
  présence de `q` : +5 titre, +2 description, +1 reste).

## 7. Sécurité

- Jetons SimpleJWT signés (`SECRET_KEY`), `sous` = identifiant du compte ;
  durée 12 h / 30 j.
- CORS limité aux origines du front (`CORS_ALLOWED_ORIGINS`).
- Plafond de dépôt : **20 Mo** ; extensions contrôlées par `RegleExtension`
  (règles par type, maintenues par l'administration).
- Validation d'entrée systématique ; erreurs au format DRF
  (`{detail}` ou `{champ: ["message"]}`).
- Suppression douce partout (comptes, documents) : rien n'est perdu physiquement,
  l'historique des versions est conservé.
- Journalisation complète (`core_journalactivite`) consultable et filtrable.

## 8. Données de démonstration

`python manage.py seed_demo` charge exactement le jeu du serveur simulé du front :
10 départements officiels de l'ENSPD, 13 filières, promotions, modules, 8 types de
documents avec leurs extensions, 14 comptes (mot de passe « ged2026 »), 27 documents
avec de vrais fichiers (échantillons copiés depuis `frontend/public/samples`),
commentaires, annonces, notifications, avertissements, requêtes et journal.
`--force` efface et recharge (identifiants réinitialisés).

## 9. Tests

`tests/` contient 48 tests pytest (pytest-django) sur **PostgreSQL réel** :
authentification (codes 200/201/400/401/403, messages exacts), visibilité
(`PUBLIC`/`FILIERE`/`RESTREINT`…), dépôt et extensions refusées, versions et
restauration, téléchargement contrôlé, bannette et décisions, seuil de suspension
(2 avertissements), requêtes (doublon, périmètre), annonces ciblées, notifications,
corbeille, intégrité structurelle et journal.

```bash
python -m pytest        # depuis backend/
```
