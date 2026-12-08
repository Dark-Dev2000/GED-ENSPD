"""Permission par défaut : toute l'API exige une session valide, sauf les
routes explicitement publiques (inscription, connexion, e-mails de
réinitialisation, rafraîchissement de jeton)."""
from rest_framework.permissions import BasePermission

MESSAGE_SESSION = 'Authentification requise ou session expirée.'


class EstConnecte(BasePermission):
    message = MESSAGE_SESSION

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)
