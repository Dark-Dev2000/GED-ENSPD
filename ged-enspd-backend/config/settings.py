"""
Paramètres Django de la GED ENSPD (phase back-end).

PostgreSQL en priorité : les accès se configurent par variables d'environnement
(voir .env.example) — DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT — ou par
une URL complète DATABASE_URL (postgresql://utilisateur:motdepasse@hote:port/base).
Par défaut, un PostgreSQL local standard est attendu sur localhost:5432.
"""
import os
import re
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent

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
    """Décompose une URL postgresql://utilisateur:motdepasse@hote:port/base."""
    m = re.match(r'^postgres(?:ql)?://(?P<user>[^:@/]*)(?::(?P<password>[^@/]*))?@(?P<host>[^:/]+)(?::(?P<port>\d+))?/(?P<name>.+)$', url)
    if not m:
        raise ValueError('DATABASE_URL invalide : format attendu postgresql://user:pass@host:port/base')
    return m.groupdict()


_DATABASE_URL = os.environ.get('DATABASE_URL', '')
if _DATABASE_URL.startswith('postgres'):
    pieces = _lire_url_base(_DATABASE_URL)
    DB = {
        'NAME': pieces['name'],
        'USER': pieces['user'] or 'postgres',
        'PASSWORD': pieces['password'] or '',
        'HOST': pieces['host'],
        'PORT': pieces['port'] or '5432',
    }
else:
    DB = {
        'NAME': os.environ.get('DB_NAME', 'ged_enspd'),
        'USER': os.environ.get('DB_USER', 'postgres'),
        'PASSWORD': os.environ.get('DB_PASSWORD', 'postgres'),
        'HOST': os.environ.get('DB_HOST', 'localhost'),
        'PORT': os.environ.get('DB_PORT', '5432'),
    }

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': DB['NAME'],
        'USER': DB['USER'],
        'PASSWORD': DB['PASSWORD'],
        'HOST': DB['HOST'],
        'PORT': DB['PORT'],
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

# ---------------------------------------------------------------- DRF / SimpleJWT
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': ['comptes.authentication.AuthentificationJWT'],
    'DEFAULT_PERMISSION_CLASSES': ['core.permissions.EstConnecte'],
    'DEFAULT_PAGINATION_CLASS': 'core.pagination.PaginationStandard',
    'PAGE_SIZE': 12,
    'UNAUTHENTICATED_USER': None,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': __import__('datetime').timedelta(hours=12),
    'REFRESH_TOKEN_LIFETIME': __import__('datetime').timedelta(days=30),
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
