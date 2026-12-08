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
| `npm test` | 43 tests Vitest (utilitaires, serveur simulé, gardes de routes, composants). |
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
│   ├── context/          AuthContext (session) · ToastContext (notifications)
│   ├── hooks/            useApi (chargement) · useDebounce
│   ├── pages/            public/ · etudiant/ · moderateur/ · admin/  (22 routes)
│   ├── routes/           RouteProtegee / RouteRoles (par rôle)
│   ├── styles/           index.css (Tailwind + focus visible + défilement discret)
│   ├── utils/            formats (dates, accents, tailles) · roles (droits, libellés)
│   └── App.jsx           routage global
└── documentation/        rapport d'analyse, architecture, contrat d'API
```

## 4. Passage au back-end Django (phase suivante)

1. Mettre `VITE_USE_MOCK=false` dans `.env` et `VITE_API_URL=/api` (le proxy Vite
   transfère `/api` vers `http://localhost:8000` — voir `vite.config.js`).
2. Lancer Django sur le port 8000 : le front appelle exactement les endpoints du
   `documentation/03-CONTRAT-API.md`.
3. En production : `VITE_API_URL=https://<domaine-api>/api` (build Vercel).

## 5. Notes

- **Données de démonstration** : les utilisateurs, filières hors GIT et contenus sont
  fictifs ; les 10 départements reprennent l'organisation officielle de l'ENSPD.
  Réinitialiser les données : depuis la console du navigateur,
  `localStorage.removeItem('ged_mock_db_v1')` puis recharger.
- **PWA** : manifeste et thème institutionnel déjà en place ; le service worker
  (consultation hors connexion) est prévu avec la phase back-end.
- **Sécurité** : aucune clé secrète dans le code ; les variables d'environnement `VITE_*`
  sont publiques par nature (side client) et ne contiennent que des URL.
