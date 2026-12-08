"""
Paramètres Django de La Ruche (GED ENSPD) (phase back-end).

PostgreSQL en priorité : les accès se configurent par variables d'environnement
(voir .env.example) — DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT — ou par
une URL complète DATABASE_URL (postgresql://utilisateur:motdepasse@hote:port/base).
Par défaut, un PostgreSQL local standard est attendu sur localhost:5432.

Déploiement : un fichier .env présent à la racine du back-end est chargé
automatiquement s'il existe ; sur Render / Railway / Docker, les variables
d'environnement de la plateforme ont la priorité (chargées avant le .env).
"""
import os
import re
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Le .env local ne doit jamais écraser les variables déjà posées par la plateforme.
load_dotenv(BASE_DIR / '.env', override=False)

# ---------------------------------------------------------------- sécurité
SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', 'cle-de-developpement-a-changer-en-production')
DEBUG = os.environ.get('DJANGO_DEBUG', 'true').lower() == 'true'
ALLOWED_HOSTS = [h for h in os.environ.get('DJANGO_ALLOWED_HOSTS', '*').split(',') if h]

# ---------------------------------------------------------------- applications
INSTALLED_APPS = [
    'django.contrib.contenttypes',
    'django.contrib.auth',
    'django.contrib.staticfiles',
    'core',
    'comptes',
    'referentiels',
    'documents',
    'communication',
    'rest_framework',
    'corsheaders',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {'context_processors': []},
    },
]

WSGI_APPLICATION = 'config.wsgi.application'

# ---------------------------------------------------------------- base de données


def _lire_url_base(url):
    """Décompose une URL postgresql://utilisateur:motdepasse@hote:port/base?sslmode=…

    Les hébergeurs (Neon, Supabase, Render…) fournissent des URLs avec des
    paramètres de requête (sslmode=require, etc.) : ils sont séparés du nom de
    base et convertis en OPTIONS psycopg (sslmode, connect_timeout…).
    """
    m = re.match(
        r'^postgres(?:ql)?://(?P<user>[^:@/]*)(?::(?P<password>[^@/]*))?'
        r'@(?P<host>[^:/]+)(?::(?P<port>\d+))?/(?P<name>[^?]+)'
        r'(?:\?(?P<query>.*))?$',
        url,
    )
    if not m:
        raise ValueError('DATABASE_URL invalide : format attendu postgresql://user:pass@host:port/base')
    pieces = m.groupdict()
    options = {}
    from urllib.parse import parse_qsl
    for cle, valeur in parse_qsl(pieces.pop('query') or ''):
        if cle == 'sslmode':
            options['sslmode'] = valeur
        elif cle == 'connect_timeout':
            options['connect_timeout'] = int(valeur)
    pieces['options'] = options
    return pieces


_DATABASE_URL = os.environ.get('DATABASE_URL', '')
if _DATABASE_URL.startswith('postgres'):
    pieces = _lire_url_base(_DATABASE_URL)
    DB = {
        'NAME': pieces['name'],
        'USER': pieces['user'] or 'postgres',
        'PASSWORD': pieces['password'] or '',
        'HOST': pieces['host'],
        'PORT': pieces['port'] or '5432',
        'OPTIONS': pieces['options'],
    }
else:
    DB = {
        'NAME': os.environ.get('DB_NAME', 'ged_enspd'),
        'USER': os.environ.get('DB_USER', 'postgres'),
        'PASSWORD': os.environ.get('DB_PASSWORD', 'postgres'),
        'HOST': os.environ.get('DB_HOST', 'localhost'),
        'PORT': os.environ.get('DB_PORT', '5432'),
        'OPTIONS': ({'sslmode': v} if (v := os.environ.get('GED_DB_SSLMODE', '')) else {}),
    }

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': DB['NAME'],
        'USER': DB['USER'],
        'PASSWORD': DB['PASSWORD'],
        'HOST': DB['HOST'],
        'PORT': DB['PORT'],
        'OPTIONS': DB['OPTIONS'],
        'CONN_MAX_AGE': 60,
    }
}

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

AUTH_USER_MODEL = 'comptes.Utilisateur'

AUTH_PASSWORD_VALIDATORS = []

# ---------------------------------------------------------------- internationalisation
LANGUAGE_CODE = 'fr'
TIME_ZONE = os.environ.get('DJANGO_TIME_ZONE', 'Africa/Douala')
USE_I18N = True
USE_TZ = True

# ---------------------------------------------------------------- fichiers
# Les fichiers déposés ne sont jamais servis publiquement : le téléchargement
# passe uniquement par la route contrôlée GET /api/documents/{id}/versions/{vid}/fichier/.
MEDIA_ROOT = Path(os.environ.get('GED_MEDIA_ROOT', BASE_DIR / 'media'))
MEDIA_URL = '/media/'
FILE_UPLOAD_MAX_MEMORY_SIZE = 25 * 1024 * 1024
DATA_UPLOAD_MAX_MEMORY_SIZE = 25 * 1024 * 1024
FILE_UPLOAD_PERMISSIONS = 0o644
STATIC_URL = 'static/'
STATIC_ROOT = Path(os.environ.get('DJANGO_STATIC_ROOT', BASE_DIR / 'staticfiles'))
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
}

# ---------------------------------------------------------------- e-mails
# En développement : sortie console. En production : serveur SMTP (voir .env.example).
EMAIL_BACKEND = os.environ.get('EMAIL_BACKEND', 'django.core.mail.backends.console.EmailBackend')
EMAIL_HOST = os.environ.get('EMAIL_HOST', 'localhost')
EMAIL_PORT = int(os.environ.get('EMAIL_PORT', '587'))
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', '')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')
EMAIL_USE_TLS = os.environ.get('EMAIL_USE_TLS', 'true').lower() == 'true'
DEFAULT_FROM_EMAIL = os.environ.get('DEFAULT_FROM_EMAIL', 'ged-enspd@enspd.cm')
GED_URL_FRONTEND = os.environ.get('GED_URL_FRONTEND', 'http://localhost:3000')

# ---------------------------------------------------------------- sécurité en production
# Ces réglages ne s'activent que lorsque DEBUG=false (l'herbergeur termine le TLS
# derrière un reverse proxy ; SECURE_PROXY_SSL_HEADER l'indique à Django).
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = os.environ.get('DJANGO_SECURE_SSL_REDIRECT', 'false').lower() == 'true'
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = int(os.environ.get('DJANGO_HSTS_SECONDS', '0'))
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'

# ---------------------------------------------------------------- DRF / SimpleJWT
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': ['comptes.authentication.AuthentificationJWT'],
    'DEFAULT_PERMISSION_CLASSES': ['core.permissions.EstConnecte'],
    'DEFAULT_PAGINATION_CLASS': 'core.pagination.PaginationStandard',
    'PAGE_SIZE': 12,
    'UNAUTHENTICATED_USER': None,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(hours=12),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=30),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'sous',
    'SIGNING_KEY': SECRET_KEY,
    'AUTH_HEADER_TYPES': ('Bearer',),
}

# ---------------------------------------------------------------- CORS
# Origines autorisées à appeler l'API (Vite en développement).
CORS_ALLOWED_ORIGINS = [
    o for o in os.environ.get(
        'CORS_ALLOWED_ORIGINS',
        'http://localhost:3000,http://localhost:5173,http://localhost:4173',
    ).split(',') if o
]
CORS_ALLOW_CREDENTIALS = False
# En production, l'API est presque toujours derrière un domaine différent du
# front : les en-têtes de pré-vérification (OPTIONS) doivent répondre correctement.
CORS_PREFLIGHT_MAX_AGE = 86400

# ---------------------------------------------------------------- journalisation
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {'standard': {'format': '{levelname} {asctime} {name} : {message}', 'style': '{'}},
    'handlers': {
        'console': {'class': 'logging.StreamHandler', 'formatter': 'standard'},
    },
    'loggers': {
        'django.request': {'handlers': ['console'], 'level': 'WARNING'},
        'ged': {'handlers': ['console'], 'level': 'INFO'},
    },
}
