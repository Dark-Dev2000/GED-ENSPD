# Architecture du front-end — GED ENSPD

## 1. Principes

| Principe | Mise en œuvre |
|---|---|
| Interface ≠ logique | Les pages ne connaissent que la couche `src/api/` ; aucune donnée codée en dur. |
| Le serveur est l'autorité | Droits, visibilité, workflow, plafonds : appliqués par le serveur (réel ou simulé) ; le front masque seulement les actions interdites. |
| Remplacement mock → Django | Un adaptateur Axios ; bascule par `VITE_USE_MOCK=false` + `VITE_API_URL`, zéro changement de code. |
| Mobile-first | Barre inférieure, tiroir latéral, bouton Scanner caméra (capture native), grilles responsives. |
| Accessibilité | Labels liés (`htmlFor`), `aria-label` sur les icônes seules, `role="status"` pour toasts/chargements, focus visible partout. |
| Aucun effet gratuit | Palette plate #00355F, ombres discrètes, transitions 150 ms, aucun dégradé ni glow. |

## 2. Flux d'une requête (identique en mode simulé et réel)

```
Composant
  → src/api/<domaine>.js        (endpoints nommés, renvoie r.data)
    → src/api/client.js         (instance Axios : baseURL, Bearer, intercepteurs)
      ├── VITE_USE_MOCK=true   → src/api/mock/adapter.js → server.js (routes regex)
      │                          ├── db.js (localStorage, seed.js au premier lancement)
      │                          ├── helpers.js (droits, sérialiseurs, pagination DRF)
      │                          └── routes-*.js (auth, documents, admin)
      └── VITE_USE_MOCK=false  → HTTP réel → Django REST Framework (/api/…)
```

**Intercepteurs** (`client.js`) :
- requête : injection du jeton d'accès depuis `authStorage` ;
- réponse : sur **401**, tentative unique de rafraîchissement (`/auth/rafraichir/`) puis
  reprise de la requête ; échec → purge de la session ;
- `extraireErreur()` convertit les erreurs DRF (`{detail}` ou `{champ: []}`) en un objet
  exploitable par les formulaires.

**Session** (`AuthContext`) : `{utilisateur, statut}` ; au démarrage, vérification du
jeton via `GET /auth/profil/` ; `connexion`, `deconnexion`, `majUtilisateur`. Les gardes
`RouteProtegee` / `RouteRoles` redirigent vers `/connexion` ou `/explorateur`.

## 3. Serveur simulé — pourquoi et comment

Objectif : développer et **tester le vrai comportement** (droits, workflow, erreurs)
sans back-end, avec un contrat identique à Django.

- `seed.js` : données de démonstration réalistes (10 départements officiels, 13 filières,
  66 promotions générées, 25 modules, 8 types + règles d'extensions, 14 comptes fictifs
  mot de passe `ged2026`, 27 documents avec versions/validations/commentaires/annonces/
  requêtes/journal). NB : filières hors GIT fictives, marquées comme démo.
- `server.js` + `routes-*.js` : table de routes regex `[méthode, motif, handler]` ;
  latence simulée (110–270 ms) ; persistance `localStorage` (clé `ged_mock_db_v1`,
  réinitialisable) ; fichiers téléversés en data URL (plafond démo 8 Mo, documenté) ;
  échantillons PDF servis depuis `public/samples/` après contrôle des droits.
- `jetons.js` : JWT « de façade » (3 segments, expiration 12 h) — le code client
  (intercepteurs, décodage) est exactement celui qui sera utilisé avec SimpleJWT.

## 4. Matrice pages × rôles (implémentée)

| Route | Public | Étudiant | Enseignant | Modérateur | Admin |
|---|:-:|:-:|:-:|:-:|:-:|
| `/accueil`, `/connexion`, `/inscription`, `/mot-de-passe-oublie` | X | X | X | X | X |
| `/explorateur`, `/recherche`, `/documents/:id`, `/archive` | – | X | X | X | X |
| `/depot`, `/mes-documents` | – | X | X (+ciblage) | X | – |
| `/notifications`, `/profil` | – | X | X | X | X |
| `/moderation/documents`, `/moderation/utilisateurs` | – | – | – | X | – |
| `/annonces` | – | – | X | X | X |
| `/admin/requetes`, `/admin/moderateurs`, `/admin/comptes`, `/admin/documents`, `/admin/commentaires`, `/admin/structure`, `/admin/journal` | – | – | – | – | X |

Navigation : barre latérale (sections dynamiques par rôle) + barre inférieure mobile
(Accueil, Recherche, Déposer selon rôle, Notifications, Plus → tiroir).

## 5. Design system (`components/common/ui.jsx`)

`Bouton` (5 variantes), `BoutonIcone`, `Badge`/`BadgeStatut`/`BadgeVisibilite`, `Carte`,
`Avatar`, `Champ`/`Entree`/`ZoneTexte`/`Liste`/`CaseACocher`, `Onglets`, `Puce`,
`Chargement`/`Squelette`/`EtatVide`/`EtatErreur`, `EnTetePage`, `MenuDeroulant`,
`Tableau` ; `Modale` + `DialogueConfirmation` (`Modal.jsx`) ; toasts via
`ToastContext`.

Palette : `brand` #00355F→#001E36, `surface` #F6F7F9, neutres slate ; statuts
En attente (ambre), Validé (émeraude), Rejeté (rouge), Archivé (gris). Typo Inter
Variable. Tous les états sont couverts : chargement (squelettes/Spinner), vide
(EtatVide avec action), erreur (EtatErreur avec réessai), succès (toast).

## 6. Points de vigilance connus

- `localStorage` du mode simulé : quota navigateur → plafond démo de 8 Mo par fichier
  téléversé (les vrais fichiers passeront par le stockage privé Django/S3).
- Le bundle fait 632 Ko (178 Ko gzip) : un découpage par route (`React.lazy`) est
  recommandé si l'application grossit (phase back-end).
- La suppression de compte côté profil demande le mot de passe pour confirmation ;
  la vérification stricte sera faite par Django (le serveur simulé l'accepte sans
  re-vérification, précisé dans le contrat).
