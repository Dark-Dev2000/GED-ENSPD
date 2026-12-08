"""Routes documents : liste, dépôt, détail, métadonnées, versions,
téléchargement contrôlé, signalement, archivage, commentaires."""
import base64
import hashlib

from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from comptes.models import ROLE_ADMINISTRATEUR
from core.pagination import PaginationStandard
from core.services import journaliser, notifier
from core.utils import PLAFOND_TAILLE_OCTETS, extrait, slugifier
from documents.models import Commentaire, Document, Signalement, VersionDocument
from documents.services import (
    departement_du_doc,
    extensions_autorisees,
    filtrer_documents,
    notifier_audience_publication,
    notifier_moderateurs_perimetre,
    perimetres_de,
    perimetre_contient,
    peut_telecharger_doc,
    peut_voir_doc,
    q_perimetre,
    serialiser_document,
    serialiser_version,
    statut_initial_pour,
    valider_metadonnees,
)

MIME_PAR_EXT = {
    'pdf': 'application/pdf',
    'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'pptx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.presentation',
    'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'png': 'image/png',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'txt': 'text/plain',
}


def _doc_par_id(id_brut):
    doc = Document.objects.select_related(
        'filiere', 'promotion', 'module', 'type_document', 'auteur', 'version_actuelle',
    ).filter(pk=id_brut).first()
    return doc


def _peut_deposer(u):
    return u.role in ('ETUDIANT', 'ENSEIGNANT', 'MODERATEUR')


def _verifier_fichier(fichier, type_id, erreurs=None):
    """Extension autorisée pour le type + plafond de 20 Mo (cahier des charges)."""
    autorisees = extensions_autorisees(type_id)
    nom = fichier.name or ''
    ext = nom.rsplit('.', 1)[-1].lower() if '.' in nom else ''
    if ext not in autorisees:
        raise ValidationError({
            'fichier': [
                f'Extension « {ext or "inconnue"} » non autorisée pour ce type de document. '
                f'Extensions acceptées : {", ".join(autorisees)}.'
            ]
        })
    if fichier.size > PLAFOND_TAILLE_OCTETS:
        raise ValidationError({'fichier': ['Le fichier dépasse le plafond de 20 Mo.']})
    return ext


def _creer_version(doc, u, fichier, contenu_texte, commentaire, numero=None):
    """Crée la version (fichier privé ou contenu texte) et son empreinte SHA-256."""
    if numero is None:
        dernier = doc.versions.order_by('-numero_version').values_list('numero_version', flat=True).first()
        numero = (dernier or 0) + 1
    version = VersionDocument(
        document=doc, numero_version=numero, auteur=u, commentaire=commentaire,
        statut=doc.statut, date_depot=doc.date_depot if numero == 1 else timezone.now(),
    )
    if contenu_texte:
        donnees = contenu_texte.encode('utf-8')
        version.contenu_texte = contenu_texte
        version.taille_octets = len(donnees)
        version.hash_sha256 = hashlib.sha256(donnees).hexdigest()
        version.save()
        return version
    # Fichier : lecture en mémoire d'abord (empreinte), puis écriture en stockage privé.
    donnees = fichier.read()
    version.taille_octets = len(donnees)
    version.hash_sha256 = hashlib.sha256(donnees).hexdigest()
    version.nom_original = fichier.name
    extension = fichier.name.rsplit('.', 1)[-1].lower() if '.' in (fichier.name or '') else 'bin'
    fichier.seek(0)
    version.fichier.save(f'{slugifier(doc.titre)}.{extension}', fichier, save=False)
    version.save()
    return version


# ================================================================ liste + dépôt
@api_view(['GET', 'POST'])
def documents_racine(request):
    if request.method == 'POST':
        return _deposer(request)
    return _liste_documents(request)


def _liste_documents(request):
    u = request.user
    params = request.query_params

    # Relance des modérateurs (diagramme d'activité : examen sous 48 h).
    if params.get('scope') == 'bannette' and params.get('statut') == 'EN_ATTENTE':
        seuil = timezone.now() - timezone.timedelta(hours=48)
        a_relancer = Document.objects.filter(
            supprime=False, statut=Document.STATUT_EN_ATTENTE, relance_notifiee=False,
            date_depot__lt=seuil,
        ).exclude(auteur=u).filter(q_perimetre(perimetres_de(u)))
        for d in a_relancer:
            d.relance_notifiee = True
            d.save(update_fields=['relance_notifiee'])
            notifier(
                u.id, 'RELANCE_MODERATEUR', 'Relance — documents en attente',
                f'« {extrait(d.titre, 60)} » attend votre examen depuis plus de 48 heures.',
                '/moderation/documents',
            )

    liste = filtrer_documents(u, params)
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    return paginateur.get_paginated_response([serialiser_document(d, u) for d in page])


# ================================================================ dépôt
def _deposer(request):
    u = request.user
    if not _peut_deposer(u):
        raise ValidationError({
            'detail': 'Le dépôt n’est pas disponible pour le compte administrateur. '
                      'Les relevés et formulaires officiels sont déposés par la scolarité via un compte dédié.'
        })
    corps = request.data
    fichier = request.FILES.get('fichier')
    contenu_texte = str(corps.get('contenuTexte', '') or '').strip()

    if not fichier and not contenu_texte:
        raise ValidationError({'fichier': ['Joignez un fichier ou rédigez le contenu du document.']})
    if fichier and contenu_texte:
        raise ValidationError({'fichier': ['Choisissez soit un fichier, soit une création directe, pas les deux.']})

    valider_metadonnees({
        'titre': corps.get('titre'),
        'description': corps.get('description'),
        'typeId': corps.get('typeId'),
        'filiereId': corps.get('filiereId'),
        'promotionId': corps.get('promotionId'),
        'moduleId': corps.get('moduleId'),
        'anneeAcademique': corps.get('anneeAcademique'),
        'visibilite': corps.get('visibilite'),
    })

    from referentiels.models import Filiere, TypeDocument
    type_doc = TypeDocument.objects.filter(id=_int(corps.get('typeId'))).first()
    filiere = Filiere.objects.filter(id=_int(corps.get('filiereId'))).first()
    visibilite = corps.get('visibilite') or (type_doc.visibilite_defaut if type_doc else None) or 'PUBLIC'

    if fichier:
        _verifier_fichier(fichier, type_doc.id)

    doc = Document(
        titre=str(corps.get('titre')).strip(),
        description=str(corps.get('description', '') or '').strip(),
        type_document=type_doc,
        filiere=filiere,
        promotion_id=_int(corps.get('promotionId')) if corps.get('promotionId') else None,
        module_id=_int(corps.get('moduleId')) if corps.get('moduleId') else None,
        annee_academique=str(corps.get('anneeAcademique')),
        visibilite=visibilite,
        statut=statut_initial_pour(u.role),
        auteur=u,
        origine='CREATION' if contenu_texte else ('SCAN' if corps.get('origine') == 'SCAN' else 'IMPORT'),
    )
    doc.save()
    doc.recomputer_texte_recherche()
    doc.save(update_fields=['texte_recherche'])

    version = _creer_version(
        doc, u, fichier, contenu_texte,
        str(corps.get('commentaire', '') or '').strip() or 'Première version.',
        numero=1,
    )
    doc.version_actuelle = version
    doc.save(update_fields=['version_actuelle'])

    if doc.statut == Document.STATUT_VALIDE:
        doc.date_publication = doc.date_depot
        doc.save(update_fields=['date_publication'])
        notifier_audience_publication(doc, u.id)
    else:
        notifier_moderateurs_perimetre(doc, u.id)
    journaliser(u.id, 'DEPOT_DOCUMENT', 'DOCUMENT', doc.id, f'Dépôt du document « {doc.titre} ».')
    return Response(serialiser_document(doc, u), status=status.HTTP_201_CREATED)


def _int(valeur):
    try:
        return int(valeur)
    except (TypeError, ValueError):
        return None


# ================================================================ détail + métadonnées
@api_view(['GET', 'PATCH'])
def detail_document(request, document_id):
    if request.method == 'PATCH':
        return _maj_metadonnees(request, document_id)
    u = request.user
    doc = _doc_par_id(document_id)
    if not doc or (doc.supprime and u.role != ROLE_ADMINISTRATEUR):
        raise NotFound('Document introuvable.')
    if not peut_voir_doc(doc, u):
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied('Vous n’avez pas accès à ce document.')
    versions = doc.versions.select_related('auteur').order_by('-numero_version')
    return Response({
        **serialiser_document(doc, u),
        'versions': [serialiser_version(v, doc) for v in versions],
    })


# ================================================================ métadonnées
def _maj_metadonnees(request, document_id):
    u = request.user
    doc = _doc_par_id(document_id)
    if not doc or doc.supprime:
        raise NotFound('Document introuvable.')
    if not (doc.auteur_id == u.id or u.role == ROLE_ADMINISTRATEUR):
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied('Seul l’auteur ou l’administration peut modifier ce document.')
    corps = request.data or {}
    valider_metadonnees(corps, partiel=True)
    if corps.get('titre'):
        doc.titre = str(corps['titre']).strip()
    if corps.get('description') is not None:
        doc.description = str(corps['description']).strip()
    if corps.get('typeId'):
        doc.type_document_id = _int(corps['typeId'])
    if corps.get('filiereId'):
        doc.filiere_id = _int(corps['filiereId'])
    if 'promotionId' in corps:
        doc.promotion_id = _int(corps['promotionId']) if corps.get('promotionId') else None
    if 'moduleId' in corps:
        doc.module_id = _int(corps['moduleId']) if corps.get('moduleId') else None
    if corps.get('anneeAcademique'):
        doc.annee_academique = str(corps['anneeAcademique'])
    if corps.get('visibilite'):
        doc.visibilite = str(corps['visibilite'])
    doc.recomputer_texte_recherche()
    doc.save()
    journaliser(u.id, 'MODIFICATION_METADONNEES', 'DOCUMENT', doc.id, f'Modification des métadonnées de « {doc.titre} ».')
    return Response(serialiser_document(doc, u))


# ================================================================ nouvelle version
@api_view(['POST'])
def nouvelle_version(request, document_id):
    u = request.user
    doc = _doc_par_id(document_id)
    if not doc or doc.supprime:
        raise NotFound('Document introuvable.')
    if not (doc.auteur_id == u.id or u.role == ROLE_ADMINISTRATEUR):
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied('Seul l’auteur peut ajouter une version.')
    corps = request.data
    fichier = request.FILES.get('fichier')
    contenu_texte = str(corps.get('contenuTexte', '') or '').strip()
    commentaire = str(corps.get('commentaire', '') or '').strip()
    erreurs = {}
    if not commentaire:
        erreurs['commentaire'] = ['Un commentaire de version est obligatoire (historique).']
    if not fichier and not contenu_texte:
        erreurs['fichier'] = ['Joignez le nouveau fichier (ou le contenu).']
    if fichier and contenu_texte:
        erreurs['fichier'] = ['Choisissez soit un fichier, soit une création directe, pas les deux.']
    if erreurs:
        raise ValidationError(erreurs)
    if fichier:
        _verifier_fichier(fichier, doc.type_document_id)

    numero = (doc.versions.order_by('-numero_version').values_list('numero_version', flat=True).first() or 0) + 1
    statut = statut_initial_pour(u.role)
    version = VersionDocument(
        document=doc, numero_version=numero, auteur=u, commentaire=commentaire,
        statut=statut, date_depot=timezone.now(),
    )
    if contenu_texte:
        version.contenu_texte = contenu_texte
        version.taille_octets = len(contenu_texte.encode('utf-8'))
        version.hash_sha256 = hashlib.sha256(contenu_texte.encode('utf-8')).hexdigest()
        version.save()
    else:
        donnees = fichier.read()
        version.taille_octets = len(donnees)
        version.hash_sha256 = hashlib.sha256(donnees).hexdigest()
        version.nom_original = fichier.name
        extension = fichier.name.rsplit('.', 1)[-1].lower() if '.' in (fichier.name or '') else 'bin'
        fichier.seek(0)
        version.fichier.save(f'{slugifier(doc.titre)}.{extension}', fichier, save=False)
        version.save()

    doc.version_actuelle = version
    doc.statut = statut
    doc.motif_rejet = None
    doc.relance_notifiee = False
    if statut == Document.STATUT_VALIDE:
        doc.date_publication = version.date_depot
        notifier_audience_publication(doc, u.id)
    else:
        notifier_moderateurs_perimetre(doc, u.id)
    doc.save()
    journaliser(u.id, 'NOUVELLE_VERSION', 'DOCUMENT', doc.id, f'Version {numero} du document « {doc.titre} ».')
    return Response(serialiser_document(doc, u), status=status.HTTP_201_CREATED)


# ================================================================ restauration
@api_view(['POST'])
def restaurer_version(request, document_id, version_id):
    u = request.user
    doc = _doc_par_id(document_id)
    version = VersionDocument.objects.filter(pk=version_id, document=doc).first() if doc else None
    if not doc or not version or doc.supprime:
        raise NotFound('Version introuvable.')
    autorise = (
        doc.auteur_id == u.id
        or u.role == ROLE_ADMINISTRATEUR
        or (u.role == 'MODERATEUR' and perimetre_contient(perimetres_de(u), doc))
    )
    if not autorise:
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied('Vous n’êtes pas autorisé à restaurer une version de ce document.')
    doc.version_actuelle = version
    doc.save(update_fields=['version_actuelle'])
    journaliser(u.id, 'RESTAURATION_VERSION', 'DOCUMENT', doc.id, f'Restauration de la version {version.numero_version} de « {doc.titre} ».')
    return Response(serialiser_document(doc, u))


# ================================================================ fichier contrôlé
@api_view(['GET'])
def fichier_version(request, document_id, version_id):
    u = request.user
    doc = _doc_par_id(document_id)
    version = VersionDocument.objects.filter(pk=version_id, document=doc).first() if doc else None
    if not doc or not version:
        raise NotFound('Version introuvable.')
    if not peut_telecharger_doc(doc, u):
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied('Vous n’avez pas le droit de télécharger ce document.')
    nom = f'{slugifier(doc.titre)}-v{version.numero_version}.{version.extension}'
    if version.contenu_texte:
        return Response({'nom': nom, 'tailleOctets': version.taille_octets, 'dataUrl': None, 'texte': version.contenu_texte, 'indisponible': False})
    if not version.fichier:
        return Response({'nom': nom, 'tailleOctets': version.taille_octets, 'dataUrl': None, 'texte': None, 'indisponible': True})
    mime = MIME_PAR_EXT.get(version.extension, 'application/octet-stream')
    donnees = version.fichier.read()
    data_url = f'data:{mime};base64,{base64.b64encode(donnees).decode("ascii")}'
    journaliser(u.id, 'TELECHARGEMENT', 'DOCUMENT', doc.id, f'Téléchargement de « {doc.titre} » (v{version.numero_version}).')
    return Response({'nom': nom, 'tailleOctets': version.taille_octets, 'dataUrl': data_url, 'texte': None, 'indisponible': False})


# ================================================================ signalement
@api_view(['POST'])
def signaler(request, document_id):
    u = request.user
    doc = _doc_par_id(document_id)
    if not doc or doc.supprime or not peut_voir_doc(doc, u):
        raise NotFound('Document introuvable.')
    motif = str((request.data or {}).get('motif', '') or '').strip()
    if len(motif) < 3:
        raise ValidationError({'motif': ['Indiquez le motif du signalement.']})
    Signalement.objects.create(
        cible_type='DOCUMENT', cible_id=doc.id, signaleur=u, motif=motif,
        statut='EN_ATTENTE', decision=None,
    )
    journaliser(u.id, 'SIGNALEMENT', 'DOCUMENT', doc.id, f'Signalement du document « {doc.titre} ».')
    return Response({'detail': 'Signalement transmis à l’administration.'}, status=status.HTTP_201_CREATED)


# ================================================================ archivage
@api_view(['POST'])
def archiver(request, document_id):
    u = request.user
    if u.role != ROLE_ADMINISTRATEUR:
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied('Archivage réservé à l’administration.')
    doc = _doc_par_id(document_id)
    if not doc or doc.supprime:
        raise NotFound('Document introuvable.')
    if doc.statut != Document.STATUT_VALIDE:
        raise ValidationError({'detail': 'Seul un document validé peut être archivé.'})
    doc.statut = Document.STATUT_ARCHIVE
    doc.save(update_fields=['statut'])
    journaliser(u.id, 'ARCHIVAGE', 'DOCUMENT', doc.id, f'Archivage de « {doc.titre} ».')
    return Response(serialiser_document(doc, u))


@api_view(['POST'])
def desarchiver(request, document_id):
    u = request.user
    if u.role != ROLE_ADMINISTRATEUR:
        from rest_framework.exceptions import PermissionDenied
        raise PermissionDenied('Désarchivage réservé à l’administration.')
    doc = _doc_par_id(document_id)
    if not doc or doc.supprime:
        raise NotFound('Document introuvable.')
    if doc.statut != Document.STATUT_ARCHIVE:
        raise ValidationError({'detail': 'Ce document n’est pas archivé.'})
    doc.statut = Document.STATUT_VALIDE
    doc.save(update_fields=['statut'])
    journaliser(u.id, 'DESARCHIVAGE', 'DOCUMENT', doc.id, f'Désarchivage de « {doc.titre} ».')
    return Response(serialiser_document(doc, u))


# ================================================================ commentaires
@api_view(['GET', 'POST'])
def commentaires(request, document_id):
    u = request.user
    doc = _doc_par_id(document_id)
    if request.method == 'GET':
        if not doc or not peut_voir_doc(doc, u):
            raise NotFound('Document introuvable.')
        visibles = doc.commentaires.select_related('auteur')
        if u.role != ROLE_ADMINISTRATEUR:
            visibles = visibles.filter(statut_moderation='VALIDE')
        entites = [{
            'id': c.id,
            'documentId': doc.id,
            'auteur': {'id': c.auteur.id, 'nomComplet': c.auteur.nom_complet, 'role': c.auteur.role} if c.auteur_id else None,
            'contenu': c.contenu,
            'statutModeration': c.statut_moderation,
            'date': c.date,
        } for c in visibles.order_by('date')]
        return Response({'results': entites, 'count': len(entites)})
    # POST
    if not doc or doc.supprime or not peut_voir_doc(doc, u):
        raise NotFound('Document introuvable.')
    contenu = str((request.data or {}).get('contenu', '') or '').strip()
    if len(contenu) < 2:
        raise ValidationError({'contenu': ['Le commentaire est trop court.']})
    if len(contenu) > 1000:
        raise ValidationError({'contenu': ['Le commentaire ne peut pas dépasser 1000 caractères.']})
    Commentaire.objects.create(document=doc, auteur=u, contenu=contenu, statut_moderation='VALIDE')
    journaliser(u.id, 'COMMENTAIRE', 'DOCUMENT', doc.id, f'Commentaire sur « {doc.titre} ».')
    return Response({'detail': 'Commentaire publié.'}, status=status.HTTP_201_CREATED)
