# GED ENSPD — Front-end

Plateforme de gestion électronique des documents de l'École Nationale Supérieure
Polytechnique de Douala — **application React (Vite) connectée à une API Django REST**
(par contrat ; en attendant le back-end, un serveur simulé complet fournit les mêmes
comportements).

- Rapport d'analyse : `documentation/01-ANALYSE-CAHIER-DES-CHARGES.md`
- Architecture : `documentation/02-ARCHITECTURE-FRONTEND.md`
- Contrat d'API : `documentation/03-CONTRAT-API.md`

---

## 1. Démarrage rapide

### Prérequis

- **Node.js 18 ou supérieur** (testé avec Node 24) — télécharger sur
  <https://nodejs.org> (version LTS). Vérifier : `node -v` et `npm -v`.
- Un éditeur : **Visual Studio Code** recommandé (extension officielle
  « ESLint » optionnelle).

### Installation et lancement (2 minutes)

```bash
# 1. ouvrir le dossier du projet dans VS Code (Fichier → Ouvrir le dossier…)

# 2. installer les dépendances (une seule fois)
npm install

# 3. créer le fichier d'environnement (optionnel : les défauts suffisent en mode démo)
cp .env.example .env

# 4. lancer le serveur de développement
npm run dev
```

Ouvrir <http://localhost:3000>. L'application démarre en **mode simulé**
(`VITE_USE_MOCK=true`) : toutes les fonctionnalités fonctionnent sans back-end, avec
persistance locale (localStorage).

### Commandes

| Commande | Effet |
|---|---|
| `npm run dev` | Serveur de développement (port 3000, rechargement à chaud). |
| `npm run build` | Build de production dans `dist/`. |
| `npm run preview` | Sert le build de production (port 3000). |
| `npm test` | 49 tests Vitest (utilitaires, serveur simulé, gardes de routes, composants, thème et langue). |
| `npm run test:watch` | Tests en mode surveillance. |

## 2. Comptes de démonstration

Mot de passe unique : **`ged2026`** — un clic sur un compte de la page de connexion
remplit le formulaire.

| Identifiant | Rôle | Points à tester |
|---|---|---|
| `ENSPD-2023-0154` | Étudiante (Génie Logiciel ING3) | Explorateur « Pour vous », dépôt, suivi de ses dépôts (dont un rejet avec motif) |
| `ENS-0042` | Enseignante (GIT) | Dépôt publié directement, ciblage de diffusion, annonces |
| `MOD-0017` | Modérateur (département GIT) | Bannette de validation, avertissements/suspension, périmètre |
| `ADM-0001` | Administrateur | Requêtes, comptes, structure académique, journal (sans page Dépôt) |

## 3. Structure du projet

```
frontend/
├── public/samples/       échantillons PDF/PNG des documents de démonstration
├── src/
│   ├── api/              couche de services (client Axios + endpoints par domaine)
│   │   └── mock/         serveur simulé : routes, droits, seed, jetons, adaptateur
│   ├── components/       common/ (UI kit) · layout/ (AppShell) · documents/
│   ├── context/          AuthContext (session) · ToastContext · ThemeContext (clair/sombre/système) · LangueContext (FR/EN)
│   ├── hooks/            useApi (chargement) · useDebounce
│   ├── i18n/             dictionnaires français et anglais de l'interface
│   ├── pages/            public/ · etudiant/ · moderateur/ · admin/  (23 routes)
│   ├── routes/           RouteProtegee / RouteRoles (par rôle)
│   ├── styles/           index.css (Tailwind + focus visible + défilement discret)
│   ├── utils/            formats (dates, accents, tailles) · roles (droits, libellés)
│   └── App.jsx           routage global
└── documentation/        rapport d'analyse, architecture, contrat d'API
```

## 4. Branchement sur l’API Django (phase 3 — réalisée)

1. Copier `.env.example` en `.env` (il contient déjà `VITE_USE_MOCK=false` et
   `VITE_API_URL=/api`) ; le proxy Vite
   transfère `/api` vers `http://localhost:8000` — voir `vite.config.js`).
2. Lancer Django sur le port 8000 : le front appelle exactement les endpoints du
   `documentation/03-CONTRAT-API.md`.
3. En production : `VITE_API_URL=https://<domaine-api>/api` (build Vercel).

### Déploiement du front-end sur Vercel (mode démo, dès maintenant)

1. Pousser le dossier `frontend/` sur GitHub, puis sur <https://vercel.com> :
   « Add New → Project », importer le dépôt.
2. Vercel détecte Vite automatiquement (build `npm run build`, sortie `dist/`) —
   laisser les réglages par défaut et cliquer « Deploy ».
3. Le fichier `vercel.json` inclus redirige toutes les routes vers `index.html` :
   indispensable pour le routage React (sinon rafraîchir une page comme
   `/documents` renvoie une erreur 404).
4. Aucune variable d'environnement à définir en mode démo : `VITE_USE_MOCK` vaut
   `true` par défaut, l'application tourne avec le serveur simulé et les données
   sont stockées dans le navigateur de chaque visiteur (non partagées entre
   visiteurs — c'est une démo, pas encore la GED connectée).
5. Quand le back-end sera hébergé (Render, Railway, VPS…) : définir dans
   « Project → Settings → Environment Variables » `VITE_USE_MOCK=false` et
   `VITE_API_URL=https://<domaine-api>/api`, puis redéployer. Le back-end Django
   lui-même ne peut pas tourner sur Vercel (processus Python + stockage privé).

## 5. Notes

- **Données de démonstration** : les utilisateurs, filières hors GIT et contenus sont
  fictifs ; les 10 départements reprennent l'organisation officielle de l'ENSPD.
  Réinitialiser les données : depuis la console du navigateur,
  `localStorage.removeItem('ged_mock_db_v1')` puis recharger.
- **PWA** : manifeste et thème institutionnel déjà en place ; le service worker
  (consultation hors connexion) est prévu avec la phase back-end.
- **Sécurité** : aucune clé secrète dans le code ; les variables d'environnement `VITE_*`
  sont publiques par nature (side client) et ne contiennent que des URL.

## 6. Paramètres, thème sombre et langue

La page **Paramètres** (`/parametres`) regroupe les réglages prévus par l'arborescence
de navigation : thème, langue, changement de mot de passe, déconnexion et suppression
du compte (avec confirmation par mot de passe). La page **Profil** (`/profil`) reste
consacrée aux informations du compte.

- **Thème** (ThemeContext) : clair, sombre ou synchronisé avec le système ; la classe
  `dark` est posée sur `<html>` avant le premier rendu (aucun flash au démarrage) et
  le choix est conservé (`ged_theme`). Le rendu sombre remappe les teintes utilisées
  dans `styles/index.css` (bloc `.dark`), sans dégradé ni effet lumineux.
- **Langue** (LangueContext) : français (défaut) ou anglais ; conservée (`ged_langue`),
  appliquée sur `<html lang>`. L'anglais couvre les pages principales (accueil publique,
  connexion, inscription, mot de passe oublié, navigation, profil, paramètres) ; les
  pages métier restent provisoirement en français — la note est affichée sur la page
  Paramètres.
- **Mobile** : barre de navigation inférieure flottante (zones tactiles généreuses,
  pastille d'état actif, respect de `env(safe-area-inset-bottom)`), tiroir latéral
  animé, recherche accessible depuis la barre supérieure, champs à 16 px minimum sur
  petits écrans (évite le zoom automatique iOS), modales en feuille inférieure avec
  poignée.
- **Accueil publique** : scène animée du parcours d'un document (dépôt → attente →
  validation et diffusion), apparitions progressives au chargement et au défilement
  (désactivées si `prefers-reduced-motion`), compteurs statistiques animés avec format
  localisé (virgule française / point anglais).
