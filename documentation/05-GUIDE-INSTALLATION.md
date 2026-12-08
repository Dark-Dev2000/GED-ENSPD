# 05 — Guide d'installation et d'exécution

> Public : équipe technique ENSPD. Temps estimé : 15 minutes.
> Prérequis : Python 3.10+ avec `pip`, Node.js 18+ avec `npm`, PostgreSQL 14+ en service.

## 1. Récupération et arborescence

Après décompression de `GED-ENSPD-FINAL.zip` :

```
ged-enspd/
├── frontend/          # Application React (Vite + Tailwind)
├── backend/           # API Django REST Framework + PostgreSQL
└── documentation/     # Analyse, architecture, contrat d'API, guides
```

## 2. Base de données PostgreSQL

```sql
-- dans psql, en tant que superutilisateur
CREATE DATABASE ged_enspd;
-- utilisateur dédié recommandé en production :
CREATE USER ged_app WITH PASSWORD 'motdepasse-fort';
GRANT ALL PRIVILEGES ON DATABASE ged_enspd TO ged_app;
```

Toute la configuration se fait par variables d'environnement (voir
`backend/.env.example`). Deux écritures possibles :

```bash
# soit une URL complète :
export DATABASE_URL=postgresql://ged_app:motdepasse-fort@localhost:5432/ged_enspd
# soit des variables séparées :
export DB_NAME=ged_enspd DB_USER=ged_app DB_PASSWORD=motdepasse-fort
export DB_HOST=localhost DB_PORT=5432
```

## 3. Back-end Django

```bash
cd backend
python3 -m venv .venv && source .venv/bin/activate   # Windows : .venv\Scripts\activate
pip install -r requirements.txt

# configuration (au minimum la base + une clé secrète en production)
cp .env.example .env    # puis ajuster ; exporter les variables ou utiliser un outil dotenv

python manage.py migrate            # crée les 20 tables
python manage.py seed_demo          # jeu de démonstration (10 départements, 14 comptes, 27 documents)
python manage.py runserver 0.0.0.0:8000
```

Vérification : `curl http://localhost:8000/api/auth/connexion/ -H 'Content-Type: application/json' -d '{"identifiant":"n.tchoumi@enspd.cm","motDePasse":"ged2026"}'`
doit renvoyer `{"access": "…", "refresh": "…", "utilisateur": {…}}`.

Comptes de démonstration (mot de passe **ged2026**) :

| Rôle | Matricule | E-mail |
|---|---|---|
| Étudiante (Génie Logiciel ING3) | ENSPD-2023-0154 | n.tchoumi@enspd.cm |
| Enseignante (GIT) | ENS-0042 | a.mbarga@enspd.cm |
| Modérateur (département GIT) | MOD-0017 | s.nkengli@enspd.cm |
| Administrateur | ADM-0001 | admin@enspd.cm |
| Enseignant en attente de validation | ENS-0043 | jp.etoundi@enspd.cm |
| Étudiant suspendu | ENSPD-2023-0163 | p.etoundi@enspd.cm |

Tests automatiques (PostgreSQL requis) : `python -m pytest`.

## 4. Front-end React

```bash
cd frontend
npm install
cp .env.example .env     # par défaut : API réelle sur http://localhost:8000/api
npm run dev              # http://localhost:3000
```

- **Mode API réelle** (défaut du livrable) : `.env` contient
  `VITE_USE_MOCK=false` et `VITE_API_URL=http://localhost:8000/api`.
  Le back-end doit être démarré (CORS déjà configuré pour localhost:3000/5173/4173).
- **Mode démonstration hors ligne** (sans back-end) : remettre
  `VITE_USE_MOCK=true`. Les données vivent alors dans le navigateur.
- Tests : `npx vitest run` (49 tests, toujours en mode simulé).
- Build de production : `npm run build` → `dist/`.

## 5. E-mails (réinitialisation de mot de passe)

Par défaut, les e-mails partent en **console** (visibles dans le terminal Django).
Pour un vrai envoi SMTP :

```bash
export EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
export EMAIL_HOST=smtp.ecole.cm EMAIL_PORT=587
export EMAIL_HOST_USER=ged-enspd@enspd.cm EMAIL_HOST_PASSWORD=…
export GED_URL_FRONTEND=https://ged.enspd.cm
```

## 6. Production (check-list)

- `DJANGO_DEBUG=false`, `DJANGO_SECRET_KEY` unique et secrète,
  `DJANGO_ALLOWED_HOSTS=ged.enspd.cm`.
- PostgreSQL avec utilisateur dédié et sauvegardes (`pg_dump` quotidien).
- Serveur WSGI : `gunicorn config.wsgi` derrière nginx (le dossier `media/`
  doit rester **non servi** : seul Django peut délivrer les fichiers).
- HTTPS obligatoire (accès caméra de la page Scanner sur navigateurs modernes).
- `python manage.py seed_demo` ne doit **pas** être exécuté en production
  (jeu de démonstration fictif).

## 7. Dépannage

| Symptôme | Cause probable | Correctif |
|---|---|---|
| `connection refused` au migrate | PostgreSQL arrêté ou mauvais `DB_HOST` | démarrer le service PostgreSQL, vérifier les variables |
| `401` immédiat dans le front | `.env` du front pointant sur l'API alors que Django est arrêté | démarrer `runserver` ou repasser en `VITE_USE_MOCK=true` |
| `CORS policy` dans la console | origine du front absente de `CORS_ALLOWED_ORIGINS` | ajouter l'origine puis redémarrer Django |
| Extensions refusées au dépôt | règle du type de document (administration) | ajuster les extensions du type dans Structure académique |
