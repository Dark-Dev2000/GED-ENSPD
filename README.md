# GED ENSPD — Plateforme de gestion électronique des documents

Application web complète pour l'École Nationale Supérieure Polytechnique de Douala :
dépôt, validation, recherche et diffusion contrôlée des documents académiques
(cours, TD, annales, rapports, relevés…), avec modération par périmètre,
annonces ciblées et journal d'audit.

- **Front-end** : React 18 + Vite + Tailwind CSS (`frontend/`) — phase 2
- **Back-end** : Django + Django REST Framework + PostgreSQL (`backend/`) — phase 3
- **Documentation** : `documentation/01…06` (analyse, architecture, contrat d’API,
  installation, **déploiement**)
- **Déploiement** : prêt pour Vercel / Render / Docker — voir
  `documentation/06-GUIDE-DEPLOIEMENT.md` (Blueprint `render.yaml`, pile
  `docker-compose.yml`, `Dockerfile` front et back, `Procfile`)

## Démarrage rapide

```bash
# 1) back-end (PostgreSQL requis — voir documentation/05-GUIDE-INSTALLATION.md)
cd backend
pip install -r requirements.txt
python manage.py migrate && python manage.py seed_demo
python manage.py runserver 8000

# 2) front-end (second terminal)
cd frontend
npm install && npm run dev      # http://localhost:3000
```

Connexion : `ADM-0001` (ou `admin@enspd.cm`) / `ged2026` (autres comptes de
démonstration dans le guide d’installation). Sans fichier `.env`, le front
démarre en **mode simulé** (`VITE_USE_MOCK=true`) : toutes les fonctionnalités
sont présentables sans back-end. Pour brancher l’API Django réelle, copier
`frontend/.env.example` en `frontend/.env` (`VITE_USE_MOCK=false`,
`VITE_API_URL=/api`) — le proxy Vite transfère `/api` vers le port 8000.

## Déploiement en production

Le projet est prêt à héberger : front sur **Vercel** (ou statique), API sur
**Render** (Blueprint `render.yaml` : API + PostgreSQL + disque média),
**Railway** ou un **VPS avec Docker** (`docker compose up --build`).
Variables d’environnement, procédures pas à pas, premiers comptes et
liste de vérification : `documentation/06-GUIDE-DEPLOIEMENT.md`.

## Contenu de la documentation

| Fichier | Contenu |
|---|---|
| `01-ANALYSE-CAHIER-DES-CHARGES.md` | Analyse fonctionnelle, acteurs, règles métier |
| `02-ARCHITECTURE-FRONTEND.md` | Architecture React, conventions, design system |
| `03-CONTRAT-API.md` | Spécification de toutes les routes `/api/` (implémentée par le back-end) |
| `04-ARCHITECTURE-BACKEND.md` | Implémentation Django : modèles, droits, sécurité, tests |
| `05-GUIDE-INSTALLATION.md` | Installation pas à pas, comptes de démo, production, dépannage |
| `06-GUIDE-DEPLOIEMENT.md` | Mise en production : Render, Vercel, Docker/VPS, variables, checklist |

## Garanties de la livraison

- Contrat d'API respecté à l'identique par le back-end (formes, codes, messages) :
  vérification automatique des 52 endpoints appelés par le front contre les
  routes Django réelles.
- Fichiers stockés en privé, téléchargement contrôlé par droits, empreinte SHA-256.
- 48 tests back-end (pytest + PostgreSQL) et 49 tests front-end (vitest) au vert.
- Servi en production par **Gunicorn** + **Whitenoise** ; point de contrôle
  `/api/sante/` ; cookies sûrs, nosniff et `X-Frame-Options: DENY` actifs dès
  `DJANGO_DEBUG=false`.
- Journal d'audit de toutes les actions sensibles.
