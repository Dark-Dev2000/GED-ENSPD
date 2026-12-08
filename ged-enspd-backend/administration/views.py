"""Routes d'administration : comptes, modérateurs, requêtes, corbeille,
commentaires, signalements, structure académique et journal d'activités."""
import re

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
    STATUT_EN_ATTENTE,
    STATUT_SUSPENDU,
    STATUT_SUPPRIME,
    PerimetreModeration,
    Utilisateur,
)
from communication.models import RequeteModeration
from communication.serializers import serialiser_requete
from comptes.serializers import serialiser_utilisateur
from core.models import JournalActivite
from core.pagination import PaginationStandard
from core.services import journaliser, notifier
from core.utils import extrait
from documents.models import Commentaire, Document, Signalement
from documents.services import filtrer_documents, serialiser_document
from referentiels.models import (
    Departement,
    Extension,
    Filiere,
    Module,
    Promotion,
    RegleExtension,
    TypeDocument,
)

STATUTS_COMPTE_MODIFIABLES = [STATUT_ACTIF, STATUT_SUSPENDU, STATUT_EN_ATTENTE]
ROLES_VALIDES = ['ETUDIANT', 'ENSEIGNANT', 'MODERATEUR', 'ADMINISTRATEUR']


def _exiger_admin(u):
    if u.role != ROLE_ADMINISTRATEUR:
        raise PermissionDenied('Accès réservé à l’administration.')
    return u


# ================================================================ comptes
@api_view(['GET', 'POST'])
def comptes(request):
    _exiger_admin(request.user)
    if request.method == 'POST':
        return _creer_compte(request)
    params = request.query_params
    liste = list(Utilisateur.objects.all())
    if params.get('role'):
        liste = [x for x in liste if x.role == params['role']]
    if params.get('statut'):
        liste = [x for x in liste if x.statut_compte == params['statut']]
    if params.get('q'):
        q = params['q'].lower()
        liste = [x for x in liste if q in f'{x.prenom} {x.nom} {x.matricule} {x.email}'.lower()]
    liste.sort(key=lambda x: x.nom)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    return paginateur.get_paginated_response([serialiser_utilisateur(x, True) for x in page])


def _creer_compte(request):
    corps = request.data or {}
    erreurs = {}
    for champ in ['prenom', 'nom', 'matricule', 'email', 'motDePasse', 'role']:
        if corps.get(champ) is None or str(corps[champ]).strip() == '':
            erreurs[champ] = ['Ce champ est obligatoire.']
    if 'role' not in erreurs and corps.get('role') not in ROLES_VALIDES:
        erreurs['role'] = ['Rôle invalide.']
    matricule = str(corps.get('matricule', '') or '').strip()
    if 'matricule' not in erreurs and Utilisateur.objects.filter(matricule__iexact=matricule).exists():
        erreurs['matricule'] = ['Ce matricule est déjà utilisé.']
    email = str(corps.get('email', '') or '').strip().lower()
    if 'email' not in erreurs and not re.match(r'^\S+@\S+\.\S+$', email):
        erreurs['email'] = ['Adresse e-mail invalide.']
    if 'email' not in erreurs and Utilisateur.objects.filter(email__iexact=email).exists():
        erreurs['email'] = ['Cette adresse e-mail est déjà utilisée.']
    if 'motDePasse' not in erreurs and len(str(corps.get('motDePasse', '') or '')) < 8:
        erreurs['motDePasse'] = ['Le mot de passe doit contenir au moins 8 caractères.']
    est_etudiant = corps.get('role') == ROLE_ETUDIANT
    filiere = Filiere.objects.filter(id=corps.get('filiereId') or 0).first()
    if est_etudiant and not filiere:
        erreurs['filiereId'] = ['Filière obligatoire pour un compte étudiant.']
    promotion = Promotion.objects.filter(id=corps.get('promotionId') or 0).first()
    if est_etudiant and not promotion:
        erreurs['promotionId'] = ['Promotion obligatoire pour un compte étudiant.']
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
        role=corps['role'],
        statut_compte=STATUT_ACTIF,
        filiere=filiere if est_etudiant else None,
        promotion=promotion if (est_etudiant and promotion) else None,
        departement_id=corps.get('departementId') if not est_etudiant else None,
        role_precedent=None,
    )
    journaliser(
        request.user.id, 'CREATION_COMPTE', 'UTILISATEUR', utilisateur.id,
        f'Création du compte {corps["role"]} de {utilisateur.prenom} {utilisateur.nom} ({matricule}).',
    )
    return Response(serialiser_utilisateur(utilisateur, True), status=status.HTTP_201_CREATED)


@api_view(['PATCH', 'DELETE'])
def maj_compte(request, compte_id):
    admin = request.user
    _exiger_admin(admin)
    if request.method == 'DELETE':
        return _supprimer_compte(admin, compte_id)
    cible = Utilisateur.objects.filter(pk=compte_id).exclude(statut_compte=STATUT_SUPPRIME).first()
    if not cible:
        raise NotFound('Compte introuvable.')
    if cible.id == admin.id:
        raise ValidationError({'detail': 'Un administrateur ne peut pas modifier son propre rôle ou statut.'})
    corps = request.data or {}
    if corps.get('role') and corps['role'] != cible.role:
        if corps['role'] not in ROLES_VALIDES:
            raise ValidationError({'role': ['Rôle invalide.']})
        if corps['role'] == ROLE_MODERATEUR and cible.role != ROLE_MODERATEUR and not cible.role_precedent:
            cible.role_precedent = cible.role
        cible.role = corps['role']
        if corps['role'] != ROLE_MODERATEUR:
            PerimetreModeration.objects.filter(utilisateur=cible).delete()
        journaliser(
            admin.id, 'MODIFICATION_ROLE', 'UTILISATEUR', cible.id,
            f'Rôle de {cible.prenom} {cible.nom} changé en {dict(Utilisateur.ROLES)[corps["role"]]}.',
        )
    if corps.get('statutCompte') and corps['statutCompte'] != cible.statut_compte:
        if corps['statutCompte'] not in STATUTS_COMPTE_MODIFIABLES:
            raise ValidationError({'statutCompte': ['Statut invalide.']})
        cible.statut_compte = corps['statutCompte']
        journaliser(
            admin.id,
            'SUSPENSION' if corps['statutCompte'] == STATUT_SUSPENDU else 'REACTIVATION',
            'UTILISATEUR', cible.id,
            f'{"Suspension" if corps["statutCompte"] == STATUT_SUSPENDU else "Réactivation"} du compte de {cible.prenom} {cible.nom}.',
        )
    cible.save()
    return Response(serialiser_utilisateur(cible, True))


@api_view(['POST'])
def valider_enseignant(request, compte_id):
    admin = request.user
    _exiger_admin(admin)
    cible = Utilisateur.objects.filter(pk=compte_id, role='ENSEIGNANT').first()
    if not cible:
        raise NotFound('Compte enseignant introuvable.')
    if cible.statut_compte != STATUT_EN_ATTENTE:
        raise ValidationError({'detail': 'Ce compte n’est pas en attente de validation.'})
    cible.statut_compte = STATUT_ACTIF
    cible.save(update_fields=['statut_compte'])
    notifier(
        cible.id, 'COMPTE_VALIDE', 'Compte enseignant validé',
        'Votre compte a été validé par l’administration. Vous pouvez maintenant déposer des documents.', '/depot',
    )
    journaliser(admin.id, 'VALIDATION_ENSEIGNANT', 'UTILISATEUR', cible.id, f'Validation du compte enseignant de {cible.prenom} {cible.nom}.')
    return Response(serialiser_utilisateur(cible, True))


@api_view(['DELETE'])
def supprimer_compte(request, compte_id):
    return _supprimer_compte(request.user, compte_id)


def _supprimer_compte(admin, compte_id):
    cible = Utilisateur.objects.filter(pk=compte_id).exclude(statut_compte=STATUT_SUPPRIME).first()
    if not cible:
        raise NotFound('Compte introuvable.')
    if cible.id == admin.id:
        raise ValidationError({'detail': 'Un administrateur ne peut pas supprimer son propre compte.'})
    cible.statut_compte = STATUT_SUPPRIME
    cible.save(update_fields=['statut_compte'])
    journaliser(admin.id, 'SUPPRESSION_COMPTE', 'UTILISATEUR', cible.id, f'Suppression du compte de {cible.prenom} {cible.nom} ({cible.matricule}).')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ modérateurs
@api_view(['GET', 'POST'])
def moderateurs(request):
    _exiger_admin(request.user)
    if request.method == 'GET':
        entites = [
            serialiser_utilisateur(x, True)
            for x in Utilisateur.objects.filter(role=ROLE_MODERATEUR)
        ]
        return Response({'results': entites, 'count': len(entites)})
    corps = request.data or {}
    cible = Utilisateur.objects.filter(pk=corps.get('utilisateurId') or 0).exclude(statut_compte=STATUT_SUPPRIME).first()
    if not cible:
        raise NotFound('Utilisateur introuvable.')
    if cible.role == ROLE_ADMINISTRATEUR:
        raise ValidationError({'detail': 'Un administrateur ne peut pas être désigné modérateur.'})
    type_perimetre = str(corps.get('typePerimetre', '') or '')
    if type_perimetre not in ('DEPARTEMENT', 'FILIERE', 'TRONC_COMMUN'):
        raise ValidationError({'typePerimetre': ['Type de périmètre invalide.']})
    id_cible = None
    if type_perimetre == 'DEPARTEMENT':
        departement = Departement.objects.filter(id=corps.get('idCible') or 0).first()
        if not departement:
            raise ValidationError({'idCible': ['Département inconnu.']})
        id_cible = departement.id
    elif type_perimetre == 'FILIERE':
        filiere = Filiere.objects.filter(id=corps.get('idCible') or 0).first()
        if not filiere:
            raise ValidationError({'idCible': ['Filière inconnue.']})
        id_cible = filiere.id
    if cible.role != ROLE_MODERATEUR:
        cible.role_precedent = cible.role
        cible.role = ROLE_MODERATEUR
    cible.save()
    PerimetreModeration.objects.filter(utilisateur=cible).delete()
    perimetre = PerimetreModeration(utilisateur=cible, type_perimetre=type_perimetre)
    if type_perimetre == 'DEPARTEMENT':
        perimetre.departement_id = id_cible
    elif type_perimetre == 'FILIERE':
        perimetre.filiere_id = id_cible
    perimetre.save()
    notifier(
        cible.id, 'COMPTE_VALIDE', 'Modérateur désigné',
        'Vous avez été désigné modérateur. La bannette de validation est disponible dans votre menu.',
        '/moderation/documents',
    )
    journaliser(
        request.user.id, 'DESIGNATION_MODERATEUR', 'UTILISATEUR', cible.id,
        f'Désignation de {cible.prenom} {cible.nom} comme modérateur '
        f'(périmètre : {"tronc commun" if type_perimetre == "TRONC_COMMUN" else f"cible n° {id_cible}"}).',
    )
    return Response(serialiser_utilisateur(cible, True), status=status.HTTP_201_CREATED)


@api_view(['DELETE'])
def revoquer_moderateur(request, utilisateur_id):
    admin = request.user
    _exiger_admin(admin)
    cible = Utilisateur.objects.filter(pk=utilisateur_id, role=ROLE_MODERATEUR).first()
    if not cible:
        raise NotFound('Modérateur introuvable.')
    cible.role = cible.role_precedent or ROLE_ETUDIANT
    cible.role_precedent = None
    cible.save()
    PerimetreModeration.objects.filter(utilisateur=cible).delete()
    notifier(
        cible.id, 'COMPTE_VALIDE', 'Rôle modérateur retiré',
        'Votre rôle de modérateur a été retiré par l’administration.', '/profil',
    )
    journaliser(admin.id, 'REVOCATION_MODERATEUR', 'UTILISATEUR', cible.id, f'Révocation du rôle de modérateur de {cible.prenom} {cible.nom}.')
    return Response(serialiser_utilisateur(cible, True))


# ================================================================ requêtes
@api_view(['GET'])
def requetes(request):
    _exiger_admin(request.user)
    liste = list(RequeteModeration.objects.all())
    if request.query_params.get('statut'):
        liste = [r for r in liste if r.statut == request.query_params['statut']]
    liste.sort(key=lambda r: r.date, reverse=True)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    return paginateur.get_paginated_response([serialiser_requete(r) for r in page])


@api_view(['POST'])
def traiter_requete(request, requete_id):
    admin = request.user
    _exiger_admin(admin)
    requete = RequeteModeration.objects.filter(pk=requete_id).first()
    if not requete:
        raise NotFound('Requête introuvable.')
    if requete.statut != 'EN_ATTENTE':
        raise ValidationError({'detail': 'Cette requête a déjà été traitée.'})
    corps = request.data or {}
    acceptee = bool(corps.get('acceptee'))
    if not acceptee and len(str(corps.get('motif', '') or '').strip()) < 3:
        raise ValidationError({'motif': ['Un motif est obligatoire pour refuser une requête.']})
    requete.statut = 'TRAITEE' if acceptee else 'REJETEE'
    requete.decision_admin = 'ACCEPTA' if acceptee else 'REFUSA'
    requete.decision_motif = str(corps.get('motif', '') or '').strip() or None
    requete.traitee_par = admin
    detail_journal = ''
    if acceptee:
        if requete.type == 'SUPPRESSION_DOCUMENT':
            doc = Document.objects.filter(id=requete.cible_id).first()
            if doc and not doc.supprime:
                doc.supprime = True
                doc.date_suppression = timezone.now()
                doc.save(update_fields=['supprime', 'date_suppression'])
                detail_journal = f' ; document « {doc.titre} » supprimé'
                journaliser(admin.id, 'SUPPRESSION_DOCUMENT', 'DOCUMENT', doc.id, f'Suppression suite à la requête n° {requete.id} : « {doc.titre} ».')
        else:
            cible = Utilisateur.objects.filter(id=requete.cible_id).first()
            if cible and cible.statut_compte != STATUT_SUPPRIME:
                cible.statut_compte = STATUT_SUPPRIME
                cible.save(update_fields=['statut_compte'])
                detail_journal = f' ; compte de {cible.prenom} {cible.nom} supprimé'
                journaliser(admin.id, 'SUPPRESSION_COMPTE', 'UTILISATEUR', cible.id, f'Suppression suite à la requête n° {requete.id}.')
    notifier(
        requete.emetteur_id, 'REQUETE_TRAITEE',
        'Requête acceptée' if acceptee else 'Requête refusée',
        (
            f'Votre suggestion a été acceptée et appliquée.{f" Motif : {extrait(requete.decision_motif, 90)}" if requete.decision_motif else ""}'
            if acceptee
            else f'Votre suggestion a été refusée. Motif : {extrait(requete.decision_motif, 120)}'
        ),
        '/notifications',
    )
    journaliser(
        admin.id, 'REQUETE_TRAITEE', 'REQUETE', requete.id,
        f'Requête n° {requete.id} {"acceptée" if acceptee else "refusée"}{detail_journal}.',
    )
    return Response(serialiser_requete(requete))


# ================================================================ documents (corbeille)
@api_view(['GET'])
def documents(request):
    admin = request.user
    _exiger_admin(admin)
    params = {k: v for k, v in request.query_params.items()}
    params['scope'] = 'admin'
    liste = filtrer_documents(admin, params)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    return paginateur.get_paginated_response([serialiser_document(d, admin) for d in page])


@api_view(['POST'])
def supprimer_document(request, document_id):
    admin = request.user
    _exiger_admin(admin)
    doc = Document.objects.filter(pk=document_id, supprime=False).first()
    if not doc:
        raise NotFound('Document introuvable.')
    doc.supprime = True
    doc.date_suppression = timezone.now()
    doc.save(update_fields=['supprime', 'date_suppression'])
    journaliser(admin.id, 'SUPPRESSION_DOCUMENT', 'DOCUMENT', doc.id, f'Suppression de « {doc.titre} ».')
    return Response(serialiser_document(doc, admin))


@api_view(['POST'])
def restaurer_document(request, document_id):
    admin = request.user
    _exiger_admin(admin)
    doc = Document.objects.filter(pk=document_id, supprime=True).first()
    if not doc:
        raise NotFound('Document introuvable dans la corbeille.')
    doc.supprime = False
    doc.date_suppression = None
    doc.save(update_fields=['supprime', 'date_suppression'])
    journaliser(admin.id, 'RESTAURATION_DOCUMENT', 'DOCUMENT', doc.id, f'Restauration de « {doc.titre} ».')
    return Response(serialiser_document(doc, admin))


# ================================================================ commentaires
@api_view(['GET'])
def commentaires(request):
    _exiger_admin(request.user)
    liste = list(Commentaire.objects.select_related('auteur', 'document'))
    if request.query_params.get('statut'):
        liste = [c for c in liste if c.statut_moderation == request.query_params['statut']]
    if request.query_params.get('signale') == '1':
        ids_signales = set(
            Signalement.objects.filter(cible_type='COMMENTAIRE', statut='EN_ATTENTE').values_list('cible_id', flat=True)
        )
        liste = [c for c in liste if c.id in ids_signales]
    liste.sort(key=lambda c: c.date, reverse=True)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    entites = [{
        'id': c.id,
        'documentId': c.document_id,
        'documentTitre': c.document.titre if c.document else '—',
        'auteur': {'id': c.auteur.id, 'nomComplet': c.auteur.nom_complet} if c.auteur_id else None,
        'contenu': c.contenu,
        'statutModeration': c.statut_moderation,
        'nbSignalements': Signalement.objects.filter(cible_type='COMMENTAIRE', cible_id=c.id, statut='EN_ATTENTE').count(),
        'date': c.date,
    } for c in page]
    return paginateur.get_paginated_response(entites)


@api_view(['POST'])
def masquer_commentaire(request, commentaire_id):
    admin = request.user
    _exiger_admin(admin)
    c = Commentaire.objects.filter(pk=commentaire_id).first()
    if not c:
        raise NotFound('Commentaire introuvable.')
    c.statut_moderation = 'REJETE'
    c.save(update_fields=['statut_moderation'])
    journaliser(admin.id, 'MASQUAGE_COMMENTAIRE', 'COMMENTAIRE', c.id, 'Masquage d’un commentaire.')
    return Response({'detail': 'Commentaire masqué.'})


@api_view(['POST'])
def demasquer_commentaire(request, commentaire_id):
    admin = request.user
    _exiger_admin(admin)
    c = Commentaire.objects.filter(pk=commentaire_id).first()
    if not c:
        raise NotFound('Commentaire introuvable.')
    c.statut_moderation = 'VALIDE'
    c.save(update_fields=['statut_moderation'])
    journaliser(admin.id, 'DEMASQUAGE_COMMENTAIRE', 'COMMENTAIRE', c.id, 'Démasquage d’un commentaire.')
    return Response({'detail': 'Commentaire de nouveau visible.'})


@api_view(['DELETE'])
def supprimer_commentaire(request, commentaire_id):
    admin = request.user
    _exiger_admin(admin)
    c = Commentaire.objects.filter(pk=commentaire_id).first()
    if not c:
        raise NotFound('Commentaire introuvable.')
    Signalement.objects.filter(cible_type='COMMENTAIRE', cible_id=c.id).delete()
    c.delete()
    journaliser(admin.id, 'SUPPRESSION_COMMENTAIRE', 'COMMENTAIRE', commentaire_id, 'Suppression d’un commentaire.')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ signalements
def _serialiser_signalement(s):
    signaleur = s.signaleur
    cible_label = '—'
    if s.cible_type == 'DOCUMENT':
        doc = Document.objects.filter(id=s.cible_id).first()
        cible_label = doc.titre if doc else '—'
    else:
        c = Commentaire.objects.filter(id=s.cible_id).first()
        cible_label = (c.contenu[:80] if c and c.contenu else '—')
    return {
        'id': s.id, 'cibleType': s.cible_type, 'cibleId': s.cible_id, 'cibleLabel': cible_label,
        'signaleur': {'id': signaleur.id, 'nomComplet': signaleur.nom_complet} if signaleur else None,
        'motif': s.motif, 'statut': s.statut, 'decision': s.decision, 'date': s.date,
    }


@api_view(['GET'])
def signalements(request):
    _exiger_admin(request.user)
    liste = list(Signalement.objects.select_related('signaleur'))
    if request.query_params.get('statut'):
        liste = [s for s in liste if s.statut == request.query_params['statut']]
    liste.sort(key=lambda s: s.date, reverse=True)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    return paginateur.get_paginated_response([_serialiser_signalement(s) for s in page])


@api_view(['POST'])
def traiter_signalement(request, signalement_id):
    admin = request.user
    _exiger_admin(admin)
    s = Signalement.objects.filter(pk=signalement_id).first()
    if not s:
        raise NotFound('Signalement introuvable.')
    if s.statut != 'EN_ATTENTE':
        raise ValidationError({'detail': 'Ce signalement a déjà été traité.'})
    action = str((request.data or {}).get('action', '') or '')
    if action not in ('CLASSER_SANS_SUITE', 'MASQUER_COMMENTAIRE'):
        raise ValidationError({'action': ['Action invalide.']})
    if action == 'MASQUER_COMMENTAIRE':
        if s.cible_type != 'COMMENTAIRE':
            raise ValidationError({'detail': 'Cette action ne s’applique qu’à un commentaire.'})
        c = Commentaire.objects.filter(id=s.cible_id).first()
        if c:
            c.statut_moderation = 'REJETE'
            c.save(update_fields=['statut_moderation'])
    s.statut = 'TRAITEE'
    s.decision = 'Commentaire masqué' if action == 'MASQUER_COMMENTAIRE' else 'Classé sans suite'
    s.save(update_fields=['statut', 'decision'])
    journaliser(admin.id, 'SIGNALEMENT_TRAITE', s.cible_type, s.cible_id, f'Signalement traité : {s.decision}.')
    return Response({
        'id': s.id, 'cibleType': s.cible_type, 'cibleId': s.cible_id, 'signaleurId': s.signaleur_id,
        'motif': s.motif, 'statut': s.statut, 'decision': s.decision, 'date': s.date,
    })
