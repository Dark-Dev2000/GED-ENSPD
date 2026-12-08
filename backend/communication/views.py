"""Annonces ciblées et notifications."""
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from comptes.models import ROLE_ADMINISTRATEUR, ROLE_ENSEIGNANT, ROLE_MODERATEUR, STATUT_ACTIF
from communication.models import Annonce, Notification
from communication.serializers import serialiser_annonce
from core.pagination import PaginationStandard
from core.services import journaliser, notifier
from core.utils import extrait
from documents.services import destinataires_cible, departement_utilisateur
from referentiels.models import Filiere, Promotion


def _annonce_cible_utilisateur(annonce, u):
    """L'annonce s'adresse-t-elle à cet utilisateur ? (boîte « reçues »)"""
    if annonce.type_cible == 'ECOLE':
        return True
    if annonce.type_cible == 'DEPARTEMENT':
        return departement_utilisateur(u) == annonce.id_cible
    if annonce.type_cible == 'FILIERE':
        return u.filiere_id == annonce.id_cible
    if annonce.type_cible == 'PROMOTION':
        return u.promotion_id == annonce.id_cible
    return False


def _cible_dans_perimetre(u, type_cible, id_cible):
    peri = u.perimetres.all()
    if type_cible == 'DEPARTEMENT':
        return any(p.type_perimetre == 'DEPARTEMENT' and p.departement_id == id_cible for p in peri)
    if type_cible == 'FILIERE':
        filiere = Filiere.objects.filter(id=id_cible).first()
        return any(
            (p.type_perimetre == 'DEPARTEMENT' and filiere and filiere.departement_id == p.departement_id)
            or (p.type_perimetre == 'FILIERE' and p.filiere_id == id_cible)
            for p in peri
        )
    if type_cible == 'PROMOTION':
        promotion = Promotion.objects.filter(id=id_cible).select_related('filiere').first()
        return any(
            (p.type_perimetre == 'DEPARTEMENT' and promotion and promotion.filiere.departement_id == p.departement_id)
            or (p.type_perimetre == 'FILIERE' and promotion and promotion.filiere_id == p.filiere_id)
            for p in peri
        )
    return False


@api_view(['GET', 'POST'])
def annonces(request):
    u = request.user
    if request.method == 'POST':
        if u.role not in (ROLE_ENSEIGNANT, ROLE_MODERATEUR, ROLE_ADMINISTRATEUR):
            raise PermissionDenied('Réservé aux enseignants, modérateurs et à l’administration.')
        corps = request.data or {}
        titre = str(corps.get('titre', '') or '').strip()
        contenu = str(corps.get('contenu', '') or '').strip()
        type_cible = str(corps.get('typeCible', '') or '')
        erreurs = {}
        if len(titre) < 3:
            erreurs['titre'] = ['Le titre doit contenir au moins 3 caractères.']
        if len(contenu) < 3:
            erreurs['contenu'] = ['Le contenu de l’annonce est obligatoire.']
        cibles_autorisees = (
            ['ECOLE', 'DEPARTEMENT', 'FILIERE', 'PROMOTION']
            if u.role == ROLE_ADMINISTRATEUR
            else ['DEPARTEMENT', 'FILIERE', 'PROMOTION']
        )
        if type_cible not in cibles_autorisees:
            erreurs['typeCible'] = ['Cible invalide ou non autorisée pour votre rôle.']
        if erreurs:
            raise ValidationError(erreurs)
        id_cible = None if type_cible == 'ECOLE' else int(corps.get('idCible', 0) or 0)
        if type_cible != 'ECOLE' and not id_cible:
            raise ValidationError({'idCible': ['Sélectionnez la cible de l’annonce.']})
        if u.role == ROLE_MODERATEUR and not _cible_dans_perimetre(u, type_cible, id_cible):
            raise PermissionDenied('Cette cible est hors de votre périmètre de modération.')
        annonce = Annonce.objects.create(
            auteur=u, titre=titre, contenu=contenu, type_cible=type_cible, id_cible=id_cible,
        )
        for x in destinataires_cible(type_cible, id_cible, u.id):
            notifier(x.id, 'ANNONCE', f'Annonce — {extrait(titre, 70)}', extrait(contenu, 160), '/notifications')
        journaliser(u.id, 'ANNONCE', 'ANNONCE', annonce.id, f'Publication de l’annonce « {extrait(titre, 60)} ».')
        return Response(serialiser_annonce(annonce), status=status.HTTP_201_CREATED)

    # GET
    boite = request.query_params.get('boite') or 'recues'
    if boite == 'envoyees':
        liste = list(Annonce.objects.filter(auteur=u))
    elif boite == 'toutes':
        if u.role != ROLE_ADMINISTRATEUR:
            raise PermissionDenied('Réservé à l’administration.')
        liste = list(Annonce.objects.all())
    else:
        liste = [a for a in Annonce.objects.all() if _annonce_cible_utilisateur(a, u)]
    liste.sort(key=lambda a: a.date_publication, reverse=True)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    return paginateur.get_paginated_response([serialiser_annonce(a) for a in page])


@api_view(['DELETE'])
def supprimer_annonce(request, annonce_id):
    u = request.user
    annonce = Annonce.objects.filter(pk=annonce_id).first()
    if not annonce:
        raise NotFound('Annonce introuvable.')
    if u.role != ROLE_ADMINISTRATEUR and annonce.auteur_id != u.id:
        raise PermissionDenied('Seul l’auteur ou l’administration peut supprimer cette annonce.')
    annonce.delete()
    journaliser(u.id, 'SUPPRESSION_ANNONCE', 'ANNONCE', annonce_id, f'Suppression de l’annonce « {extrait(annonce.titre, 60)} ».')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ notifications
@api_view(['GET'])
def notifications(request):
    u = request.user
    liste = Notification.objects.filter(utilisateur=u)
    if request.query_params.get('nonLues') == '1':
        liste = liste.filter(lu=False)
    liste = list(liste)
    non_lues = sum(1 for n in liste if not n.lu)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    entites = [{
        'id': n.id, 'utilisateurId': n.utilisateur_id, 'type': n.type, 'titre': n.titre,
        'contenu': n.contenu, 'lien': n.lien, 'lu': n.lu, 'date': n.date,
    } for n in page]
    return paginateur.get_paginated_response(entites, {'nonLues': non_lues})


@api_view(['POST'])
def marquer_lue(request, notification_id):
    n = Notification.objects.filter(pk=notification_id, utilisateur=request.user).first()
    if not n:
        raise NotFound('Notification introuvable.')
    n.lu = True
    n.save(update_fields=['lu'])
    return Response({
        'id': n.id, 'utilisateurId': n.utilisateur_id, 'type': n.type, 'titre': n.titre,
        'contenu': n.contenu, 'lien': n.lien, 'lu': n.lu, 'date': n.date,
    })


@api_view(['POST'])
def tout_marquer_lu(request):
    Notification.objects.filter(utilisateur=request.user, lu=False).update(lu=True)
    return Response({'detail': 'Toutes les notifications ont été marquées comme lues.'})


@api_view(['GET'])
def compteur_non_lues(request):
    total = Notification.objects.filter(utilisateur=request.user, lu=False).count()
    return Response({'total': total})
