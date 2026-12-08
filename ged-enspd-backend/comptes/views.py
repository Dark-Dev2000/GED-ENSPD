"""Routes d'authentification et de profil — conforme au contrat d'API."""
import uuid

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from comptes.models import (
    STATUT_ACTIF,
    STATUT_EN_ATTENTE,
    STATUT_SUSPENDU,
    STATUT_SUPPRIME,
    JetonReinitialisation,
    Utilisateur,
)
from comptes.serializers import serialiser_utilisateur
from core.services import journaliser
from core.utils import normaliser

CHAMPS_INSCRIPTION = ['prenom', 'nom', 'matricule', 'email', 'motDePasse', 'filiereId', 'promotionId']


def _filiere_par_id(id_brut):
    from referentiels.models import Filiere
    try:
        return Filiere.objects.get(pk=int(id_brut))
    except (TypeError, ValueError, Filiere.DoesNotExist):
        return None


def _promotion_par_id(id_brut):
    from referentiels.models import Promotion
    try:
        return Promotion.objects.get(pk=int(id_brut))
    except (TypeError, ValueError, Promotion.DoesNotExist):
        return None


def _utilisateur_requis(request):
    """Doublon de sécurité du mock : contrôle du statut du compte à chaque route."""
    u = request.user
    if not u or not u.is_authenticated:
        raise AuthenticationFailed('Authentification requise ou session expirée.')
    if u.statut_compte == STATUT_SUPPRIME:
        raise AuthenticationFailed('Session invalide. Reconnectez-vous.')
    if u.statut_compte == STATUT_SUSPENDU:
        raise PermissionDenied('Votre compte est suspendu. Contactez l’administration de l’école.')
    if u.statut_compte == STATUT_EN_ATTENTE:
        raise PermissionDenied('Votre compte est en attente de validation par l’administration.')
    return u


# ============================================================ inscription
@api_view(['POST'])
@permission_classes([AllowAny])
def inscription(request):
    corps = request.data or {}
    erreurs = {}
    for champ in CHAMPS_INSCRIPTION:
        if corps.get(champ) is None or str(corps[champ]).strip() == '':
            erreurs[champ] = ['Ce champ est obligatoire.']
    if 'email' not in erreurs and not _email_valide(corps.get('email', '')):
        erreurs['email'] = ['Adresse e-mail invalide.']
    if 'motDePasse' not in erreurs and len(str(corps.get('motDePasse', ''))) < 8:
        erreurs['motDePasse'] = ['Le mot de passe doit contenir au moins 8 caractères.']
    matricule = str(corps.get('matricule', '')).strip()
    if 'matricule' not in erreurs and Utilisateur.objects.filter(matricule__iexact=matricule).exists():
        erreurs['matricule'] = ['Ce matricule est déjà utilisé.']
    email = str(corps.get('email', '')).strip().lower()
    if 'email' not in erreurs and Utilisateur.objects.filter(email__iexact=email).exists():
        erreurs['email'] = ['Cette adresse e-mail est déjà utilisée.']
    filiere = None
    if 'filiereId' not in erreurs:
        filiere = _filiere_par_id(corps.get('filiereId'))
        if not filiere:
            erreurs['filiereId'] = ['Filière inconnue.']
    promotion = None
    if 'promotionId' not in erreurs:
        promotion = _promotion_par_id(corps.get('promotionId'))
        if not promotion:
            erreurs['promotionId'] = ['Promotion inconnue.']
    if filiere and promotion and promotion.filiere_id != filiere.id:
        erreurs['promotionId'] = ['Cette promotion ne appartient pas à la filière choisie.']
    if erreurs:
        raise ValidationError(erreurs)

    utilisateur = Utilisateur.objects.create_user(
        matricule=matricule,
        email=email,
        password=str(corps['motDePasse']),
        prenom=str(corps['prenom']).strip(),
        nom=str(corps['nom']).strip(),
        role='ETUDIANT',
        statut_compte=STATUT_ACTIF,
        filiere=filiere,
        promotion=promotion,
        departement=None,
        role_precedent=None,
    )
    journaliser(
        None, 'CREATION_COMPTE', 'UTILISATEUR', utilisateur.id,
        f'Inscription de l’étudiant {utilisateur.prenom} {utilisateur.nom} ({matricule}).',
    )
    return Response(
        {'detail': 'Compte créé avec succès. Vous pouvez maintenant vous connecter.'},
        status=status.HTTP_201_CREATED,
    )


def _email_valide(email):
    import re
    return bool(re.match(r'^\S+@\S+\.\S+$', str(email)))


# ============================================================ connexion
@api_view(['POST'])
@permission_classes([AllowAny])
def connexion(request):
    corps = request.data or {}
    identifiant = normaliser(corps.get('identifiant', ''))
    mot_de_passe = str(corps.get('motDePasse', ''))
    if not identifiant or not mot_de_passe:
        raise ValidationError({'detail': 'Identifiant et mot de passe requis.'})

    utilisateurs = list(Utilisateur.objects.filter(
        matricule__iexact=identifiant
    )) or list(Utilisateur.objects.filter(email__iexact=identifiant))
    # Le matricule/e-mail sont comparés sans accents ni casse, comme le mock.
    if not utilisateurs:
        candidats = Utilisateur.objects.all()
        utilisateurs = [
            u for u in candidats
            if normaliser(u.matricule) == identifiant or normaliser(u.email) == identifiant
        ][:1]
    u = utilisateurs[0] if utilisateurs else None
    if not u or not u.check_password(mot_de_passe):
        raise AuthenticationFailed('Identifiant ou mot de passe incorrect.')
    if u.statut_compte == STATUT_SUPPRIME:
        reponse = Response({'detail': 'Ce compte a été supprimé.'}, status=status.HTTP_401_UNAUTHORIZED)
        return reponse
    if u.statut_compte == STATUT_SUSPENDU:
        raise PermissionDenied('Votre compte est suspendu. Contactez l’administration de l’école.')
    if u.statut_compte == STATUT_EN_ATTENTE:
        raise PermissionDenied('Votre compte est en attente de validation par l’administration.')
    journaliser(u.id, 'CONNEXION', 'SESSION', None, 'Connexion réussie.')
    jetons = RefreshToken.for_user(u)
    return Response({'access': str(jetons.access_token), 'refresh': str(jetons), 'utilisateur': serialiser_utilisateur(u, True)})


# ============================================================ rafraîchissement
@api_view(['POST'])
@permission_classes([AllowAny])
def rafraichir(request):
    corps = request.data or {}
    try:
        jeton = RefreshToken(str(corps.get('refresh', '') or ''))
    except Exception:  # TokenError, DecodeError, ValueError — tout jeton illisible
        return Response({'detail': 'Jeton de rafraîchissement invalide ou expiré.'}, status=status.HTTP_401_UNAUTHORIZED)
    u = Utilisateur.objects.filter(pk=jeton.payload.get('sous')).first()
    if not u or u.statut_compte == STATUT_SUPPRIME:
        return Response({'detail': 'Session invalide.'}, status=status.HTTP_401_UNAUTHORIZED)
    return Response({'access': str(jeton.access_token)})


# ============================================================ mots de passe
@api_view(['POST'])
@permission_classes([AllowAny])
def mot_de_passe_oublie(request):
    corps = request.data or {}
    email = str(corps.get('email', '') or '').strip()
    if not email:
        raise ValidationError({'email': ['Ce champ est obligatoire.']})
    u = Utilisateur.objects.filter(email__iexact=email).exclude(statut_compte=STATUT_SUPPRIME).first()
    if u:
        jeton = JetonReinitialisation.objects.create(
            utilisateur=u,
            jeton=uuid.uuid4().hex,
            expire_le=timezone.now() + timezone.timedelta(hours=24),
        )
        lien = f'{getattr(settings, "GED_URL_FRONTEND", "http://localhost:3000")}/reinitialiser-mot-de-passe?jeton={jeton.jeton}'
        send_mail(
            'La Ruche (GED ENSPD) — réinitialisation de votre mot de passe',
            f'Bonjour {u.prenom},\n\nCliquez sur ce lien pour choisir un nouveau mot de passe (valable 24 h) :\n{lien}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message.',
            settings.DEFAULT_FROM_EMAIL,
            [u.email],
            fail_silently=True,
        )
    return Response({'detail': 'Si cette adresse existe dans le système, un lien de réinitialisation vient d’être envoyé.'})


@api_view(['POST'])
@permission_classes([AllowAny])
def mot_de_passe_reinitialiser(request):
    corps = request.data or {}
    jeton = JetonReinitialisation.objects.filter(jeton=str(corps.get('token', '') or '')).first()
    if not jeton or not jeton.valide:
        raise ValidationError({'detail': 'Jeton invalide ou expiré. Demandez un nouveau lien.'})
    mot_de_passe = str(corps.get('motDePasse', '') or '')
    if len(mot_de_passe) < 8:
        raise ValidationError({'motDePasse': ['Le mot de passe doit contenir au moins 8 caractères.']})
    jeton.utilisateur.set_password(mot_de_passe)
    jeton.utilisateur.save(update_fields=['password'])
    jeton.utilise = True
    jeton.save(update_fields=['utilise'])
    return Response({'detail': 'Mot de passe réinitialisé. Vous pouvez maintenant vous connecter.'})


# ============================================================ profil
@api_view(['GET', 'PATCH', 'DELETE'])
def profil(request):
    u = _utilisateur_requis(request)
    if request.method == 'GET':
        return Response(serialiser_utilisateur(u, True))
    if request.method == 'PATCH':
        corps = request.data or {}
        if corps.get('prenom'):
            u.prenom = str(corps['prenom']).strip()
        if corps.get('nom'):
            u.nom = str(corps['nom']).strip()
        u.save(update_fields=['prenom', 'nom'])
        return Response(serialiser_utilisateur(u, True))
    # DELETE : suppression douce du propre compte
    u.statut_compte = STATUT_SUPPRIME
    u.save(update_fields=['statut_compte'])
    journaliser(u.id, 'SUPPRESSION_COMPTE', 'UTILISATEUR', u.id, 'L’utilisateur a supprimé son propre compte.')
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
def changer_mot_de_passe(request):
    u = _utilisateur_requis(request)
    corps = request.data or {}
    if not u.check_password(str(corps.get('ancien', '') or '')):
        raise ValidationError({'ancien': ['Mot de passe actuel incorrect.']})
    if len(str(corps.get('nouveau', '') or '')) < 8:
        raise ValidationError({'nouveau': ['Le nouveau mot de passe doit contenir au moins 8 caractères.']})
    if corps.get('nouveau') != corps.get('confirmation'):
        raise ValidationError({'confirmation': ['La confirmation ne correspond pas.']})
    u.set_password(str(corps['nouveau']))
    u.save(update_fields=['password'])
    journaliser(u.id, 'CHANGEMENT_MOT_DE_PASSE', 'UTILISATEUR', u.id, 'Changement du mot de passe.')
    return Response({'detail': 'Mot de passe mis à jour.'})
