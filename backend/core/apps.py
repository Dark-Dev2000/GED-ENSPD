from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'core'
    verbose_name = 'Noyau (journal d’audit, utilitaires)'

    def ready(self):
        # Message 401 exact du contrat d'API pour toute route protégée sans jeton
        # (DRF émet sinon sa propre chaîne traduite, différente du contrat).
        from rest_framework.exceptions import NotAuthenticated
        NotAuthenticated.default_detail = 'Authentification requise ou session expirée.'
