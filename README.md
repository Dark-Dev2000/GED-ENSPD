# GED ENSPD — Plateforme de gestion électronique des documents

Application web complète pour l'École Nationale Supérieure Polytechnique de Douala :
dépôt, validation, recherche et diffusion contrôlée des documents académiques
(cours, TD, annales, rapports, relevés…), avec modération par périmètre,
annonces ciblées et journal d'audit.

- **Front-end** : React 18 + Vite + Tailwind CSS (`frontend/`) — phase 2
- **Back-end** : Django + Django REST Framework + PostgreSQL (`backend/`) — phase 3
- **Documentation** : `documentation/01…05`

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

Connexion : `n.tchoumi@enspd.cm` / `ged2026` (autres comptes de démonstration
dans le guide d'installation). Le livrable est configuré par défaut sur l'**API
réelle** ; le serveur simulé du front reste disponible en remettant
`VITE_USE_MOCK=true` dans `frontend/.env` (utile pour présenter l'application
sans back-end).

## Contenu de la documentation

| Fichier | Contenu |
|---|---|
| `01-ANALYSE-CAHIER-DES-CHARGES.md` | Analyse fonctionnelle, acteurs, règles métier |
| `02-ARCHITECTURE-FRONTEND.md` | Architecture React, conventions, design system |
| `03-CONTRAT-API.md` | Spécification de toutes les routes `/api/` (implémentée par le back-end) |
| `04-ARCHITECTURE-BACKEND.md` | Implémentation Django : modèles, droits, sécurité, tests |
| `05-GUIDE-INSTALLATION.md` | Installation pas à pas, comptes de démo, production, dépannage |

## Garanties de la livraison

- Contrat d'API respecté à l'identique par le back-end (formes, codes, messages).
- Fichiers stockés en privé, téléchargement contrôlé par droits, empreinte SHA-256.
- 48 tests back-end (pytest + PostgreSQL) et 49 tests front-end (vitest) au vert.
- Journal d'audit de toutes les actions sensibles.
