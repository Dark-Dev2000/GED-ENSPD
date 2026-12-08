"""CRUD de la structure académique (départements, filières, promotions,
modules, types de documents) — suppression refusée si des éléments y sont
rattachés (règle d'intégrité du cahier des charges) + journal d'activités.

Motif : la logique vit dans des fonctions pures (requis = HttpRequest DRF déjà
authentifié), enveloppée par de fines vues @api_view.
"""
import re
from datetime import datetime, time, timezone as tz

from rest_framework import status
from rest_framework.decorators import api_view
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response

from administration.views import _exiger_admin
from core.models import JournalActivite
from core.pagination import PaginationStandard
from core.services import journaliser
from documents.models import Document
from referentiels.models import (
    Departement,
    Extension,
    Filiere,
    Module,
    Promotion,
    RegleExtension,
    TypeDocument,
)

NIVEAUX_PROMOTION = ['CP1', 'CP2', 'ING1', 'ING2', 'ING3', 'M1', 'M2']
VISIBILITES_TYPE = ('PUBLIC', 'FILIERE', 'PROMOTION', 'DEPARTEMENT', 'RESTREINT')


def _nettoyer_code(valeur):
    return str(valeur or '').strip().upper()


# ================================================================ départements
def _departement_creer(request):
    admin = request.user
    corps = request.data or {}
    code = _nettoyer_code(corps.get('code'))
    nom = str(corps.get('nom', '') or '').strip()
    if len(code) < 2:
        raise ValidationError({'code': ['Code du département requis (2 caractères minimum).']})
    if len(nom) < 3:
        raise ValidationError({'nom': ['Nom du département requis.']})
    if Departement.objects.filter(code=code).exists():
        raise ValidationError({'code': ['Ce code de département existe déjà.']})
    departement = Departement.objects.create(code=code, nom=nom, chef_id=corps.get('chefId') or None)
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'DEPARTEMENT', departement.id, f'Création du département {nom}.')
    return Response({'id': departement.id, 'code': departement.code, 'nom': departement.nom, 'chefId': departement.chef_id}, status=status.HTTP_201_CREATED)


def _departement_maj(request, entite_id):
    admin = request.user
    d = Departement.objects.filter(pk=entite_id).first()
    if not d:
        raise NotFound('Département introuvable.')
    corps = request.data or {}
    if corps.get('code'):
        code = _nettoyer_code(corps['code'])
        if Departement.objects.filter(code=code).exclude(id=d.id).exists():
            raise ValidationError({'code': ['Ce code de département existe déjà.']})
        d.code = code
    if corps.get('nom'):
        d.nom = str(corps['nom']).strip()
    if 'chefId' in corps:
        d.chef_id = corps['chefId'] or None
    d.save()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'DEPARTEMENT', d.id, f'Modification du département {d.nom}.')
    return Response({'id': d.id, 'code': d.code, 'nom': d.nom, 'chefId': d.chef_id})


def _departement_suppr(request, entite_id):
    admin = request.user
    d = Departement.objects.filter(pk=entite_id).first()
    if not d:
        raise NotFound('Département introuvable.')
    if Filiere.objects.filter(departement_id=d.id).exists():
        raise ValidationError({'detail': 'Impossible de supprimer : des filières sont rattachées à ce département.'})
    d.delete()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'DEPARTEMENT', entite_id, f'Suppression du département {d.nom}.')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ filières
def _filiere_creer(request):
    admin = request.user
    corps = request.data or {}
    code = _nettoyer_code(corps.get('code'))
    nom = str(corps.get('nom', '') or '').strip()
    if len(code) < 2:
        raise ValidationError({'code': ['Code de la filière requis.']})
    if len(nom) < 3:
        raise ValidationError({'nom': ['Nom de la filière requis.']})
    if Filiere.objects.filter(code=code).exists():
        raise ValidationError({'code': ['Ce code de filière existe déjà.']})
    filiere = Filiere.objects.create(code=code, nom=nom, departement_id=corps.get('departementId') or None)
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'FILIERE', filiere.id, f'Création de la filière {nom}.')
    return Response({'id': filiere.id, 'code': filiere.code, 'nom': filiere.nom, 'departementId': filiere.departement_id}, status=status.HTTP_201_CREATED)


def _filiere_maj(request, entite_id):
    admin = request.user
    f = Filiere.objects.filter(pk=entite_id).first()
    if not f:
        raise NotFound('Filière introuvable.')
    corps = request.data or {}
    if corps.get('code'):
        code = _nettoyer_code(corps['code'])
        if Filiere.objects.filter(code=code).exclude(id=f.id).exists():
            raise ValidationError({'code': ['Ce code de filière existe déjà.']})
        f.code = code
    if corps.get('nom'):
        f.nom = str(corps['nom']).strip()
    if 'departementId' in corps:
        f.departement_id = corps['departementId'] or None
    f.save()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'FILIERE', f.id, f'Modification de la filière {f.nom}.')
    return Response({'id': f.id, 'code': f.code, 'nom': f.nom, 'departementId': f.departement_id})


def _filiere_suppr(request, entite_id):
    admin = request.user
    f = Filiere.objects.filter(pk=entite_id).first()
    if not f:
        raise NotFound('Filière introuvable.')
    if Promotion.objects.filter(filiere_id=f.id).exists() or Document.objects.filter(filiere_id=f.id).exists():
        raise ValidationError({'detail': 'Impossible de supprimer : des promotions ou des documents y sont rattachés.'})
    f.delete()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'FILIERE', entite_id, f'Suppression de la filière {f.nom}.')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ promotions
def _promotion_creer(request):
    admin = request.user
    corps = request.data or {}
    filiere = Filiere.objects.filter(id=corps.get('filiereId') or 0).first()
    if not filiere:
        raise ValidationError({'filiereId': ['Filière inconnue.']})
    niveau = str(corps.get('niveau', '') or '').strip()
    if niveau not in NIVEAUX_PROMOTION:
        raise ValidationError({'niveau': ['Niveau invalide.']})
    annee = str(corps.get('anneeAcademique', '') or '').strip()
    if not re.match(r'^\d{4}-\d{4}$', annee):
        raise ValidationError({'anneeAcademique': ['Format attendu : 2026-2027']})
    if Promotion.objects.filter(filiere=filiere, niveau=niveau, annee_academique=annee).exists():
        raise ValidationError({'detail': 'Cette promotion existe déjà pour cette filière et cette année.'})
    promotion = Promotion.objects.create(
        filiere=filiere, niveau=niveau, annee_academique=annee,
        code=f'{filiere.code}-{niveau}-{annee[:4]}',
    )
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'PROMOTION', promotion.id, f'Création de la promotion {promotion.code}.')
    return Response(
        {'id': promotion.id, 'code': promotion.code, 'niveau': promotion.niveau,
         'anneeAcademique': promotion.annee_academique, 'filiereId': promotion.filiere_id},
        status=status.HTTP_201_CREATED,
    )


def _promotion_maj(request, entite_id):
    admin = request.user
    p = Promotion.objects.select_related('filiere').filter(pk=entite_id).first()
    if not p:
        raise NotFound('Promotion introuvable.')
    corps = request.data or {}
    if corps.get('niveau'):
        if corps['niveau'] not in NIVEAUX_PROMOTION:
            raise ValidationError({'niveau': ['Niveau invalide.']})
        p.niveau = corps['niveau']
    if corps.get('anneeAcademique'):
        if not re.match(r'^\d{4}-\d{4}$', str(corps['anneeAcademique'])):
            raise ValidationError({'anneeAcademique': ['Format attendu : 2026-2027']})
        p.annee_academique = str(corps['anneeAcademique'])
    p.code = f'{p.filiere.code}-{p.niveau}-{p.annee_academique[:4]}'
    p.save()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'PROMOTION', p.id, f'Modification de la promotion {p.code}.')
    return Response(
        {'id': p.id, 'code': p.code, 'niveau': p.niveau,
         'anneeAcademique': p.annee_academique, 'filiereId': p.filiere_id},
    )


def _promotion_suppr(request, entite_id):
    admin = request.user
    p = Promotion.objects.filter(pk=entite_id).first()
    if not p:
        raise NotFound('Promotion introuvable.')
    from comptes.models import Utilisateur
    if Document.objects.filter(promotion_id=p.id).exists() or Utilisateur.objects.filter(promotion_id=p.id).exists():
        raise ValidationError({'detail': 'Impossible de supprimer : des documents ou des comptes y sont rattachés.'})
    p.delete()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'PROMOTION', entite_id, f'Suppression de la promotion {p.code}.')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ modules
def _module_creer(request):
    admin = request.user
    corps = request.data or {}
    filiere = Filiere.objects.filter(id=corps.get('filiereId') or 0).first()
    if not filiere:
        raise ValidationError({'filiereId': ['Filière inconnue.']})
    code = _nettoyer_code(corps.get('code'))
    intitule = str(corps.get('intitule', '') or '').strip()
    if len(code) < 2:
        raise ValidationError({'code': ['Code du module requis.']})
    if len(intitule) < 3:
        raise ValidationError({'intitule': ['Intitulé du module requis.']})
    if Module.objects.filter(code=code, filiere=filiere).exists():
        raise ValidationError({'code': ['Ce code de module existe déjà pour cette filière.']})
    module = Module.objects.create(filiere=filiere, code=code, intitule=intitule)
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'MODULE', module.id, f'Création du module {intitule}.')
    return Response(
        {'id': module.id, 'code': module.code, 'intitule': module.intitule, 'filiereId': module.filiere_id},
        status=status.HTTP_201_CREATED,
    )


def _module_maj(request, entite_id):
    admin = request.user
    m = Module.objects.select_related('filiere').filter(pk=entite_id).first()
    if not m:
        raise NotFound('Module introuvable.')
    corps = request.data or {}
    if corps.get('code'):
        code = _nettoyer_code(corps['code'])
        if Module.objects.filter(code=code, filiere=m.filiere).exclude(id=m.id).exists():
            raise ValidationError({'code': ['Ce code de module existe déjà pour cette filière.']})
        m.code = code
    if corps.get('intitule'):
        m.intitule = str(corps['intitule']).strip()
    if 'filiereId' in corps and corps['filiereId']:
        nouvelle_filiere = Filiere.objects.filter(id=corps['filiereId']).first()
        if not nouvelle_filiere:
            raise ValidationError({'filiereId': ['Filière inconnue.']})
        m.filiere = nouvelle_filiere
    m.save()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'MODULE', m.id, f'Modification du module {m.intitule}.')
    return Response({'id': m.id, 'code': m.code, 'intitule': m.intitule, 'filiereId': m.filiere_id})


def _module_suppr(request, entite_id):
    admin = request.user
    m = Module.objects.filter(pk=entite_id).first()
    if not m:
        raise NotFound('Module introuvable.')
    if Document.objects.filter(module_id=m.id).exists():
        raise ValidationError({'detail': 'Impossible de supprimer : des documents sont rattachés à ce module.'})
    m.delete()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'MODULE', entite_id, f'Suppression du module {m.intitule}.')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ types de documents
def _type_creer(request):
    admin = request.user
    corps = request.data or {}
    code = _nettoyer_code(corps.get('code'))
    libelle = str(corps.get('libelle', '') or '').strip()
    if len(code) < 2:
        raise ValidationError({'code': ['Code du type requis.']})
    if len(libelle) < 3:
        raise ValidationError({'libelle': ['Libellé du type requis.']})
    if TypeDocument.objects.filter(code=code).exists():
        raise ValidationError({'code': ['Ce code de type existe déjà.']})
    visibilite = corps.get('visibiliteDefaut') if corps.get('visibiliteDefaut') in VISIBILITES_TYPE else 'PUBLIC'
    type_doc = TypeDocument.objects.create(code=code, libelle=libelle, visibilite_defaut=visibilite, description=None)
    for code_ext in (corps.get('extensions') or []):
        ext = Extension.objects.filter(code=code_ext).first()
        if ext:
            RegleExtension.objects.create(type_document=type_doc, extension=ext)
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'TYPE_DOCUMENT', type_doc.id, f'Création du type de document {libelle}.')
    return Response({'id': type_doc.id, 'code': type_doc.code, 'libelle': type_doc.libelle, 'visibiliteDefaut': type_doc.visibilite_defaut}, status=status.HTTP_201_CREATED)


def _type_maj(request, entite_id):
    admin = request.user
    t = TypeDocument.objects.filter(pk=entite_id).first()
    if not t:
        raise NotFound('Type de document introuvable.')
    corps = request.data or {}
    if corps.get('libelle'):
        t.libelle = str(corps['libelle']).strip()
    if corps.get('visibiliteDefaut') in VISIBILITES_TYPE:
        t.visibilite_defaut = corps['visibiliteDefaut']
    t.save()
    if 'extensions' in corps:
        RegleExtension.objects.filter(type_document=t).delete()
        for code_ext in (corps.get('extensions') or []):
            ext = Extension.objects.filter(code=code_ext).first()
            if ext:
                RegleExtension.objects.create(type_document=t, extension=ext)
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'TYPE_DOCUMENT', t.id, f'Modification du type de document {t.libelle}.')
    return Response({'id': t.id, 'code': t.code, 'libelle': t.libelle, 'visibiliteDefaut': t.visibilite_defaut})


def _type_suppr(request, entite_id):
    admin = request.user
    t = TypeDocument.objects.filter(pk=entite_id).first()
    if not t:
        raise NotFound('Type de document introuvable.')
    if Document.objects.filter(type_document_id=t.id).exists():
        raise ValidationError({'detail': 'Impossible de supprimer : des documents utilisent ce type.'})
    RegleExtension.objects.filter(type_document=t).delete()
    t.delete()
    journaliser(admin.id, 'MODIFICATION_STRUCTURE', 'TYPE_DOCUMENT', entite_id, f'Suppression du type de document {t.libelle}.')
    return Response(status=status.HTTP_204_NO_CONTENT)


# ================================================================ vues @api_view
@api_view(['POST'])
def creer_departement(request):
    return _departement_creer(request)


@api_view(['PATCH', 'DELETE'])
def departement_detail(request, entite_id):
    if request.method == 'DELETE':
        return _departement_suppr(request, entite_id)
    return _departement_maj(request, entite_id)


@api_view(['POST'])
def creer_filiere(request):
    return _filiere_creer(request)


@api_view(['PATCH', 'DELETE'])
def filiere_detail(request, entite_id):
    if request.method == 'DELETE':
        return _filiere_suppr(request, entite_id)
    return _filiere_maj(request, entite_id)


@api_view(['POST'])
def creer_promotion(request):
    return _promotion_creer(request)


@api_view(['PATCH', 'DELETE'])
def promotion_detail(request, entite_id):
    if request.method == 'DELETE':
        return _promotion_suppr(request, entite_id)
    return _promotion_maj(request, entite_id)


@api_view(['POST'])
def creer_module(request):
    return _module_creer(request)


@api_view(['PATCH', 'DELETE'])
def module_detail(request, entite_id):
    if request.method == 'DELETE':
        return _module_suppr(request, entite_id)
    return _module_maj(request, entite_id)


@api_view(['POST'])
def creer_type(request):
    return _type_creer(request)


@api_view(['PATCH', 'DELETE'])
def type_detail(request, entite_id):
    if request.method == 'DELETE':
        return _type_suppr(request, entite_id)
    return _type_maj(request, entite_id)


# ================================================================ journal d'activités
@api_view(['GET'])
def journal(request):
    admin = _exiger_admin(request.user)
    params = request.query_params
    liste = list(JournalActivite.objects.select_related('utilisateur'))
    if params.get('utilisateur'):
        liste = [e for e in liste if e.utilisateur_id == int(params['utilisateur'])]
    if params.get('action'):
        liste = [e for e in liste if e.action == params['action']]
    if params.get('debut'):
        try:
            debut = _frontiere_date(params['debut'])
            liste = [e for e in liste if e.date >= debut]
        except ValueError:
            pass
    if params.get('fin'):
        try:
            fin = _frontiere_date(params['fin'], fin_de_journee=True)
            liste = [e for e in liste if e.date <= fin]
        except ValueError:
            pass
    liste.sort(key=lambda e: e.date, reverse=True)
    actions = sorted({e.action for e in JournalActivite.objects.all()})
    paginateur = PaginationStandard()
    page = paginateur.paginate_queryset(liste, request)
    entites = [{
        'id': e.id,
        'utilisateurId': e.utilisateur_id,
        'action': e.action,
        'cibleType': e.cible_type,
        'cibleId': e.cible_id,
        'details': e.details,
        'date': e.date,
        'utilisateur': (
            {'id': e.utilisateur.id, 'nomComplet': e.utilisateur.nom_complet, 'role': e.utilisateur.role}
            if e.utilisateur else None
        ),
    } for e in page]
    return paginateur.get_paginated_response(entites, {'actions': actions})


def _frontiere_date(valeur, fin_de_journee=False):
    """Borne du filtre de dates (YYYY-MM-DD) en UTC — même sémantique que le front."""
    jour = datetime.strptime(str(valeur)[:10], '%Y-%m-%d').date()
    if fin_de_journee:
        return datetime.combine(jour, time(23, 59, 59), tzinfo=tz.utc)
    return datetime.combine(jour, time.min, tzinfo=tz.utc)
