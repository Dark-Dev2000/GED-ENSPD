# 06 — Guide de déploiement GED ENSPD

Mettre la plateforme en production : front React sur **Vercel** (ou statique),
API Django sur **Render** / **Railway** / **VPS avec Docker**, base **PostgreSQL**
managée, fichiers déposés sur un disque persistant et servis uniquement par
l'API (jamais d'URL publique).

L'ensemble du projet est **prêt à déployer** : tous les fichiers nécessaires
sont inclus (`render.yaml`, `docker-compose.yml`, `Dockerfile` ×2, `Procfile`,
`.gitignore`). Deux tests valident l'état livré : 48 tests API côté back-end,
49 tests composants côté front-end, plus un contrôle automatique de cohérence
des 52 endpoints appelés par le front contre les routes Django réelles.

---

## 1. Architecture cible

```
navigateur
   │  HTTPS
   ▼
Front React (Vercel / statique)            API Django (Gunicorn)
   │  requêtes /api/* (JWT Bearer)  ────▶   Render / Railway / VPS
                                           │            │
                                           ▼            ▼
                                    PostgreSQL      Disque média
                                    managée         (GED_MEDIA_ROOT)
                                    (Neon, Render,  fichiers privés :
                                    Supabase…)      accès via API + JWT
```

- Le front est une application statique : aucun serveur Node en production.
- L'API vit sous `/api/…` ; le point de contrôle `/api/sante/` répond
  `{"statut": "ok"}` et sert de health check aux hébergeurs.
- Les fichiers déposés ne sont **jamais** exposés publiquement : le
  téléchargement passe par `GET /api/documents/{id}/versions/{vid}/fichier/`,
  protégé par les mêmes droits que la consultation du document.

## 2. Variables d'environnement

### Back-end (API Django)

| Variable | Exemple | Rôle |
|---|---|---|
| `DJANGO_SECRET_KEY` | `python -c "import secrets; print(secrets.token_urlsafe(64))"` | Clé cryptographique (JWT, sessions). **≥ 32 octets**, unique par environnement. |
| `DJANGO_DEBUG` | `false` | **Toujours `false` en production** (active cookies sûrs, nosniff, X-Frame-Options DENY…). |
| `DJANGO_ALLOWED_HOSTS` | `ged-enspd-api.onrender.com` | Domaines servant l'API, séparés par des virgules. |
| `DATABASE_URL` | fournie par l'hébergeur | `postgresql://user:pass@hote:port/base?sslmode=require` — les paramètres `?sslmode=` / `?connect_timeout=` sont gérés automatiquement. |
| `DB_NAME` / `DB_USER` / `DB_PASSWORD` / `DB_HOST` / `DB_PORT` | — | Alternative à `DATABASE_URL` (variables séparées). |
| `GED_DB_SSLMODE` | `require` | TLS PostgreSQL si l'hôte l'exige sans `DATABASE_URL` (Neon en externe). |
| `CORS_ALLOWED_ORIGINS` | `https://ged-enspd.vercel.app` | Origines du front autorisées à appeler l'API. |
| `GED_MEDIA_ROOT` | `/data/media` | Dossier des fichiers déposés — **monter un disque persistant** sur ce chemin. |
| `DJANGO_SECURE_SSL_REDIRECT` | `true` | Redirection HTTP → HTTPS (si l'hébergeur termine le TLS). |
| `DJANGO_HSTS_SECONDS` | `31536000` | HSTS 1 an (production HTTPS). |
| `EMAIL_BACKEND` | SMTP réel en prod | Réinitialisation de mot de passe (console sinon). |
| `GED_URL_FRONTEND` | `https://ged-enspd.vercel.app` | URL du front insérée dans les e-mails. |

### Front-end (build Vite)

| Variable | Exemple | Rôle |
|---|---|---|
| `VITE_USE_MOCK` | `false` | `false` = API réelle ; `true` = démonstration autonome (données dans le navigateur). |
| `VITE_API_URL` | `https://ged-enspd-api.onrender.com/api` | Base de l'API. En local, `/api` suffit (proxy Vite → port 8000). |

Ces variables sont publiques par nature (côté navigateur) et ne contiennent
aucun secret.

## 3. Option A — Render (recommandé : le plus rapide)

Le fichier `render.yaml` à la racine décrit les trois services : l'API, sa base
PostgreSQL et le front statique.

1. Pousser le projet sur GitHub (le `.gitignore` fourni exclut `.env`,
   `node_modules`, `__pycache__`, `media/`…).
2. Sur <https://dashboard.render.com> : « New → Blueprint », sélectionner le
   dépôt → Render lit `render.yaml` et crée l'API + la base + le front.
3. Renseigner les variables marquées `sync: false` :
   - `CORS_ALLOWED_ORIGINS` = URL publique du front (ex.
     `https://ged-enspd.onrender.com`) ;
   - `GED_URL_FRONTEND` = même URL ;
   - `VITE_API_URL` (service front) = URL publique de l'API + `/api` (ex.
     `https://ged-enspd-api.onrender.com/api`).
4. « Apply » : Render construit, exécute les migrations (`releaseCommand`),
   lance Gunicorn et vérifie `/api/sante/`.
5. Se connecter ensuite avec les comptes de démonstration (voir § 7).

> Utiliser Vercel pour le front plutôt que le service statique Render ? Déployer
> le dossier `frontend/` sur Vercel (voir § 4) puis définir `CORS_ALLOWED_ORIGINS`
> sur l'URL Vercel — rien d'autre ne change.

## 4. Option B — Front sur Vercel (mode démonstration ou API réelle)

1. Pousser `frontend/` sur GitHub, puis vercel.com : « Add New → Project ».
2. Réglages par défaut (Vite détecté automatiquement) ; le `vercel.json`
   fourni redirige toutes les routes vers `index.html` (SPA).
3. Variables d'environnement (« Settings → Environment Variables ») :
   - démonstration sans back-end : `VITE_USE_MOCK=true` ;
   - API réelle : `VITE_USE_MOCK=false` et
     `VITE_API_URL=https://<domaine-api>/api`.
4. « Deploy ». L'URL obtenue doit être ajoutée à `CORS_ALLOWED_ORIGINS` de l'API.

## 5. Option C — VPS (OVH, Contabo…) avec Docker

Le `docker-compose.yml` à la racine lance les trois briques
(PostgreSQL + API + Nginx/front) :

```bash
cd ged-enspd
export DJANGO_SECRET_KEY=$(python3 -c "import secrets; print(secrets.token_urlsafe(64))")
docker compose up --build -d      # front : http://localhost:8080 · API : :8000
docker compose exec backend python manage.py seed_demo   # données de démo (optionnel)
```

- Le volume `media` conserve les fichiers déposés ; le volume `pgdata` la base.
- Pour le HTTPS public : un reverse proxy Caddy (certificat automatique) ou
  Nginx + certbot devant les ports 8080/8000, puis compléter
  `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `GED_URL_FRONTEND`,
  `DJANGO_SECURE_SSL_REDIRECT=true`, `DJANGO_HSTS_SECONDS=31536000`.

## 6. Liste de vérification avant la mise en production

- [ ] `DJANGO_SECRET_KEY` unique et ≥ 32 octets (`secrets.token_urlsafe(64)`).
- [ ] `DJANGO_DEBUG=false` et `DJANGO_ALLOWED_HOSTS` limité au domaine réel.
- [ ] `CORS_ALLOWED_ORIGINS` = uniquement l'URL publique du front.
- [ ] HTTPS actif partout (`DJANGO_SECURE_SSL_REDIRECT`, HSTS) ; sans HTTPS,
      le navigateur refuse l'appareil photo (scan) et les navigateurs marquent
      les mots de passe en clair.
- [ ] Disque persistant monté sur `GED_MEDIA_ROOT` (sinon les fichiers déposés
      disparaissent au redémarrage du conteneur).
- [ ] SMTP réel configuré (`EMAIL_BACKEND=smtp`, `EMAIL_HOST`… ) — la sortie
      console ne délivre aucun e-mail.
- [ ] `GED_URL_FRONTEND` pointe sur le front déployé (liens des e-mails).
- [ ] Health check configuré sur `/api/sante/`.
- [ ] Ne **pas** exécuter `seed_demo` sur une instance réelle — il crée des
      comptes avec le mot de passe public `ged2026` (voir § 7).

## 7. Premiers comptes et données de démonstration

- **Démonstration / recette** : `python manage.py seed_demo` crée 14 comptes
  (mot de passe unique `ged2026`) dont l'administrateur `ADM-0001`
  (`admin@enspd.cm`), 27 documents et leurs fichiers. Réinitialisation :
  `python manage.py seed_demo --force` (efface les données existantes puis
  recharge). À réserver aux environnements de démonstration.
- **Production réelle** : déployer **sans** seed, puis créer le premier
  administrateur en base :

  ```bash
  python manage.py shell -c "
  from comptes.models import Utilisateur
  Utilisateur.objects.create_user(
      matricule='ADM-0001', email='admin@enspd.cm',
      password='ChoisirUnMotDePasseFort2026!',
      prenom='Admin', nom='ENSPD', role='ADMINISTRATEUR')"
  ```

  puis se connecter et créer les comptes réels depuis l'interface
  (Administration → Comptes). Le mot de passe doit être changé à la première
  connexion.

## 8. Mises à jour

- **Render/Railway (git)** : `git push` → build + `migrate` (release) +
  redémarrage automatiques.
- **Docker** : `git pull && docker compose up --build -d`
  (les migrations s'exécutent au démarrage du conteneur API).
- Les migrations sont réversibles et les fichiers restent sur le disque média ;
  sauvegarder régulièrement la base (`pg_dump`) et le volume média.

## 9. Supervision

- `/api/sante/` → 200 JSON : à utiliser comme sonde (uptime, health check).
- Journal d'audit métier : chaque action sensible (dépôt, validation,
  téléchargement, suspension…) est tracée dans la table `journal` — consultable
  dans l'application (Administration → Journal).
- Gunicorn : 2 workers par défaut (à augmenter selon le trafic ;
  `--workers 4` par exemple).
