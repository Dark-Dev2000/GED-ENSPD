"""Modération : bannette (décisions), étudiants du périmètre, requêtes vers l'admin."""
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.response import Response

from comptes.models import (
    ROLE_ADMINISTRATEUR,
    ROLE_ETUDIANT,
    ROLE_MODERATEUR,
    STATUT_ACTIF,
    STATUT_SUSPENDU,
    Avertissement,
    Utilisateur,
)
from communication.models import RequeteModeration
from communication.serializers import serialiser_requete
from comptes.serializers import serialiser_utilisateur
from core.services import journaliser, notifier
from core.utils import SEUIL_AVERTISSEMENTS_SUSPENSION, extrait
from documents.models import Document, Validation
from documents.services import (
    departement_utilisateur,
    notifier_audience_publication,
    perimetres_de,
    perimetre_contient,
    serialiser_document,
)


def _doc_par_id(id_brut):
    return Document.objects.select_related(
        'filiere', 'promotion', 'module', 'type_document', 'auteur', 'version_actuelle',
    ).filter(pk=id_brut).first()


def _exiger_moderateur(u):
    if u.role != ROLE_MODERATEUR:
        raise PermissionDenied('Réservé aux modérateurs.')


# ================================================================ utilisateurs du périmètre
@api_view(['GET'])
def utilisateurs(request):
    u = request.user
    _exiger_moderateur(u)
    peri = perimetres_de(u)
    entites = []
    for x in Utilisateur.objects.filter(role=ROLE_ETUDIANT).exclude(statut_compte='SUPPRIME'):
        dept = departement_utilisateur(x)
        dans_perimetre = any(
            (p.type_perimetre == 'DEPARTEMENT' and dept == p.departement_id)
            or (p.type_perimetre == 'TRONC_COMMUN' and dept is None)
            for p in peri
        )
        if dans_perimetre:
            entites.append(serialiser_utilisateur(x, True))
    return Response({'results': entites, 'count': len(entites)})


@api_view(['POST'])
def avertir(request, utilisateur_id):
    u = request.user
    _exiger_moderateur(u)
    cible = Utilisateur.objects.filter(pk=utilisateur_id, role=ROLE_ETUDIANT).first()
    if not cible:
        raise NotFound('Utilisateur introuvable.')
    motif = str((request.data or {}).get('motif', '') or '').strip()
    if len(motif) < 3:
        raise ValidationError({'motif': ['Indiquez le motif de l’avertissement.']})
    Avertissement.objects.create(utilisateur=cible, auteur=u, motif=motif)
    notifier(cible.id, 'AVERTISSEMENT', 'Avertissement reçu', f'Motif : {extrait(motif, 140)}', '/notifications')
    journaliser(u.id, 'AVERTISSEMENT', 'UTILISATEUR', cible.id, f'Avertissement à {cible.prenom} {cible.nom} : {extrait(motif, 60)}.')
    return Response(serialiser_utilisateur(cible, True))


@api_view(['POST'])
def suspendre(request, utilisateur_id):
    u = request.user
    _exiger_moderateur(u)
    cible = Utilisateur.objects.filter(pk=utilisateur_id, role=ROLE_ETUDIANT).first()
    if not cible:
        raise NotFound('Utilisateur introuvable.')
    nb = cible.avertissements_recus.count()
    if nb < SEUIL_AVERTISSEMENTS_SUSPENSION:
        raise ValidationError({
            'detail': f'La suspension exige au moins {SEUIL_AVERTISSEMENTS_SUSPENSION} avertissements ; '
                      f'ce compte en compte {nb}.'
        })
    motif = str((request.data or {}).get('motif', '') or '').strip()
    if len(motif) < 3:
        raise ValidationError({'motif': ['Indiquez le motif de la suspension.']})
    cible.statut_compte = STATUT_SUSPENDU
    cible.save(update_fields=['statut_compte'])
    journaliser(u.id, 'SUSPENSION', 'UTILISATEUR', cible.id, f'Suspension du compte de {cible.prenom} {cible.nom} ({nb} avertissements).')
    return Response(serialiser_utilisateur(cible, True))


@api_view(['POST'])
def reactiver(request, utilisateur_id):
    u = request.user
    _exiger_moderateur(u)
    cible = Utilisateur.objects.filter(pk=utilisateur_id, role=ROLE_ETUDIANT).first()
    if not cible:
        raise NotFound('Utilisateur introuvable.')
    cible.statut_compte = STATUT_ACTIF
    cible.save(update_fields=['statut_compte'])
    journaliser(u.id, 'REACTIVATION', 'UTILISATEUR', cible.id, f'Réactivation du compte de {cible.prenom} {cible.nom}.')
    return Response(serialiser_utilisateur(cible, True))


# ================================================================ requêtes des modérateurs
@api_view(['GET', 'POST'])
def requetes(request):
    u = request.user
    if request.method == 'GET':
        entites = [serialiser_requete(r) for r in RequeteModeration.objects.filter(emetteur=u).order_by('-date')]
        return Response({'results': entites, 'count': len(entites)})
    _exiger_moderateur(u)
    corps = request.data or {}
    type_requete = str(corps.get('type', '') or '')
    if type_requete not in ('SUPPRESSION_DOCUMENT', 'SUPPRESSION_COMPTE'):
        raise ValidationError({'type': ['Type de requête invalide.']})
    motif = str(corps.get('motif', '') or '').strip()
    if len(motif) < 3:
        raise ValidationError({'motif': ['Indiquez le motif de la suggestion.']})
    cible_id = int(corps.get('cibleId', 0) or 0)
    if type_requete == 'SUPPRESSION_DOCUMENT':
        doc = _doc_par_id(cible_id)
        if not doc or doc.supprime:
            raise NotFound('Document introuvable.')
        if not perimetre_contient(perimetres_de(u), doc):
            raise PermissionDenied('Ce document est hors de votre périmètre.')
    else:
        cible = Utilisateur.objects.filter(pk=cible_id, role=ROLE_ETUDIANT).first()
        if not cible:
            raise NotFound('Utilisateur introuvable.')
    if RequeteModeration.objects.filter(type=type_requete, cible_id=cible_id, statut='EN_ATTENTE').exists():
        raise ValidationError({'detail': 'Une requête similaire est déjà en attente de décision de l’administration.'})
    requete = RequeteModeration.objects.create(
        type=type_requete, cible_id=cible_id, emetteur=u, motif=motif, statut='EN_ATTENTE',
    )
    for admin in Utilisateur.objects.filter(role=ROLE_ADMINISTRATEUR, statut_compte=STATUT_ACTIF):
        notifier(
            admin.id, 'REQUETE_ADMIN', 'Nouvelle requête de modération',
            f'« {extrait(motif, 90)} » attend votre décision.', '/admin/requetes',
        )
    journaliser(
        u.id, 'REQUETE_EMISE', 'REQUETE', requete.id,
        f'Suggestion de {type_requete == "SUPPRESSION_DOCUMENT" and "suppression de document" or "suppression de compte"} : {extrait(motif, 60)}.',
    )
    return Response(serialiser_requete(requete), status=status.HTTP_201_CREATED)


# ================================================================ décision de validation
@api_view(['POST'])
def decision(request, document_id):
    u = request.user
    if u.role not in (ROLE_MODERATEUR, ROLE_ADMINISTRATEUR):
        raise PermissionDenied('Réservé aux modérateurs et à l’administration.')
    doc = _doc_par_id(document_id)
    if not doc or doc.supprime:
        raise NotFound('Document introuvable.')
    if u.role == ROLE_MODERATEUR and not perimetre_contient(perimetres_de(u), doc):
        raise PermissionDenied('Ce document est hors de votre périmètre de modération.')
    if doc.statut != Document.STATUT_EN_ATTENTE:
        raise ValidationError({'detail': 'Ce document n’est pas en attente de validation.'})
    corps = request.data or {}
    decision_val = str(corps.get('decision', '') or '')
    if decision_val not in ('VALIDE', 'REJETE'):
        raise ValidationError({'decision': ['Décision invalide.']})
    version = doc.version_actuelle
    if decision_val == 'REJETE':
        motif = str(corps.get('motif', '') or '').strip()
        if len(motif) < 5:
            raise ValidationError({'motif': ['Le motif de rejet est obligatoire (au moins 5 caractères).']})
        doc.statut = Document.STATUT_REJETE
        doc.motif_rejet = motif
        if version:
            version.statut = Document.STATUT_REJETE
            version.save(update_fields=['statut'])
        Validation.objects.create(document=doc, version=version, moderateur=u, decision='REJETE', motif=motif)
        notifier(
            doc.auteur_id, 'DEPOT_REJETE', 'Dépôt rejeté',
            f'« {extrait(doc.titre, 60)} » a été rejeté : {extrait(motif, 100)}', f'/documents/{doc.id}',
        )
        journaliser(u.id, 'REJET', 'DOCUMENT', doc.id, f'Rejet du document « {doc.titre} » : {extrait(motif, 60)}.')
    else:
        doc.statut = Document.STATUT_VALIDE
        doc.date_publication = timezone.now()
        if version:
            version.statut = Document.STATUT_VALIDE
            version.save(update_fields=['statut'])
        Validation.objects.create(document=doc, version=version, moderateur=u, decision='VALIDE', motif=None)
        notifier(
            doc.auteur_id, 'DEPOT_VALIDE', 'Dépôt validé',
            f'Votre document « {extrait(doc.titre, 60)} » a été validé et publié.', f'/documents/{doc.id}',
        )
        notifier_audience_publication(doc, doc.auteur_id)
        journaliser(u.id, 'VALIDATION', 'DOCUMENT', doc.id, f'Validation du document « {doc.titre} ».')
    doc.save()
    return Response(serialiser_document(doc, u))
