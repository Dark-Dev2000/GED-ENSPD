"""Authentification JWT : contrôle du statut du compte à chaque requête.

Messages alignés sur le contrat d'API :
- compte supprimé ou jeton inconnu → 401 « Session invalide. Reconnectez-vous. »
- compte suspendu → 403 « Votre compte est suspendu. … »
- compte en attente → 403 « Votre compte est en attente de validation… »
"""
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.exceptions import InvalidToken

from comptes.models import STATUT_EN_ATTENTE, STATUT_SUSPENDU, STATUT_SUPPRIME


class AuthentificationJWT(JWTAuthentication):
    def get_user(self, validated_token):
        try:
            utilisateur_id = validated_token['sous']
        except KeyError:
            raise InvalidToken('Session invalide. Reconnectez-vous.')
        try:
            utilisateur = self.user_model.objects.get(pk=utilisateur_id)
        except self.user_model.DoesNotExist:
            raise AuthenticationFailed('Session invalide. Reconnectez-vous.', code='user_not_found')
        if utilisateur.statut_compte == STATUT_SUPPRIME:
            raise AuthenticationFailed('Session invalide. Reconnectez-vous.', code='user_deleted')
        if utilisateur.statut_compte == STATUT_SUSPENDU:
            raise PermissionDenied(
                'Votre compte est suspendu. Contactez l’administration de l’école.',
                code='user_suspended',
            )
        if utilisateur.statut_compte == STATUT_EN_ATTENTE:
            raise PermissionDenied(
                'Votre compte est en attente de validation par l’administration.',
                code='user_pending',
            )
        return utilisateur
