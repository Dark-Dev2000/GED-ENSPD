# GED ENSPD — Back-end Django

API REST de la GED ENSPD (phase 3). Voir `../documentation/04-ARCHITECTURE-BACKEND.md`
pour l'architecture détaillée et `../documentation/05-GUIDE-INSTALLATION.md` pour
l'installation.

```bash
pip install -r requirements.txt
export DB_NAME=ged_enspd DB_USER=postgres DB_PASSWORD=… DB_HOST=localhost DB_PORT=5432
python manage.py migrate
python manage.py seed_demo        # données de démonstration (optionnel)
python manage.py runserver 8000
python -m pytest                  # 48 tests sur PostgreSQL
```

Structure :

```
config/          settings.py (variables d'environnement), urls.py, wsgi/asgi
comptes/         Utilisateur (modèle personnalisé), périmètres, avertissements,
                 authentification JWT avec contrôle du statut du compte
referentiels/    départements, filières, promotions, modules, types de documents,
                 règles d'extensions par type
documents/       documents, versions (fichier privé + SHA-256), validations,
                 commentaires, signalements, modération
communication/   annonces ciblées, notifications, requêtes de modération
core/            journal d'audit, pagination (contrat), utilitaires, commande seed_demo
tests/           48 tests pytest-django (PostgreSQL)
```
