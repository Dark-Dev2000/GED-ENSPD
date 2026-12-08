# GED ENSPD — Back-end Django

API REST de la GED ENSPD (phase 3). Voir `../documentation/04-ARCHITECTURE-BACKEND.md`
pour l'architecture détaillée, `../documentation/05-GUIDE-INSTALLATION.md` pour
l'installation et `../documentation/06-GUIDE-DEPLOIEMENT.md` pour la mise en
production (Render, Vercel, Docker).

## Développement

```bash
pip install -r requirements.txt          # production (gunicorn, whitenoise inclus)
pip install -r requirements-dev.txt      # si tests : ajoute pytest + pytest-django
cp .env.example .env                     # puis ajuster (chargé automatiquement au démarrage)
python manage.py migrate
python manage.py seed_demo               # données de démonstration (optionnel)
python manage.py runserver 8000
python -m pytest                         # 48 tests sur PostgreSQL
```

Sans `.env`, exporter les variables `DB_*` (ou `DATABASE_URL`) avant les
commandes. Un PostgreSQL local standard sur `localhost:5432` est attendu.

## Production

- Serveur **Gunicorn** (`Procfile` fourni pour Render/Railway ; image
  `Dockerfile` pour Docker) — jamais `runserver` en production.
- Fichiers statiques compressés par **Whitenoise** (`collectstatic`).
- Point de contrôle **`GET /api/sante/`** (health check hébergeur).
- En `DJANGO_DEBUG=false` : cookies sûrs, `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, en-tête de proxy TLS, HSTS configurable.
- `DATABASE_URL` avec paramètres `?sslmode=require` (Neon, Supabase, Render…)
  gérée automatiquement.

## Structure

```
config/          settings.py (variables d'environnement), urls.py, wsgi/asgi
comptes/         Utilisateur (modèle personnalisé), périmètres, avertissements,
                 authentification JWT avec contrôle du statut du compte
referentiels/    départements, filières, promotions, modules, types de documents,
                 règles d'extensions par type
documents/       documents, versions (fichier privé + SHA-256), validations,
                 commentaires, signalements, modération
communication/   annonces ciblées, notifications, requêtes de modération
administration/  comptes, structure académique, requêtes, journal
core/            journal d'audit, pagination (contrat), utilitaires, commande seed_demo
tests/           48 tests pytest-django (PostgreSQL)
```
