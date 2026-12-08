"""Référentiels en lecture + navigation à niveaux de l'explorateur.

Les listes de structure (départements, filières, promotions) sont lisibles
SANS session : la page d'inscription publique en dépend pour ses listes
déroulantes. Modules et types de documents restent réservés aux comptes
connectés (utilisés uniquement dans les pages protégées)."""
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from documents.models import Document
from referentiels.models import Departement, Extension, Filiere, Module, Promotion, RegleExtension, TypeDocument


def _compteurs_documents():
    """Comptages de documents validés non supprimés, par entité d'indexation."""
    base = Document.objects.filter(supprime=False, statut='VALIDE')
    par_departement = {}
    par_filiere = {}
    par_promotion = {}
    par_module = {}
    par_type = {}
    for d in base.values_list('filiere_id', 'filiere__departement_id', 'promotion_id', 'module_id', 'type_document_id'):
        filiere_id, departement_id, promotion_id, module_id, type_id = d
        if departement_id is not None:
            par_departement[departement_id] = par_departement.get(departement_id, 0) + 1
        else:
            par_departement[None] = par_departement.get(None, 0) + 1  # tronc commun
        par_filiere[filiere_id] = par_filiere.get(filiere_id, 0) + 1
        if promotion_id:
            par_promotion[promotion_id] = par_promotion.get(promotion_id, 0) + 1
        if module_id:
            par_module[module_id] = par_module.get(module_id, 0) + 1
        par_type[type_id] = par_type.get(type_id, 0) + 1
    return {
        'departements': par_departement,
        'filieres': par_filiere,
        'promotions': par_promotion,
        'modules': par_module,
        'types': par_type,
    }


@api_view(['GET'])
@permission_classes([AllowAny])
def departements(request):
    compteurs = _compteurs_documents()['departements']
    entites = []
    for d in Departement.objects.all():
        chef = d.chef
        entites.append({
            'id': d.id, 'code': d.code, 'nom': d.nom,
            'chef': serialiser_utilisateur_court(chef) if chef else None,
            'nbFilieres': d.filieres.count(),
            'nbDocuments': compteurs.get(d.id, 0),
        })
    return Response({'results': entites, 'count': len(entites)})


def serialiser_utilisateur_court(u):
    from comptes.serializers import serialiser_utilisateur
    return serialiser_utilisateur(u)


@api_view(['GET'])
@permission_classes([AllowAny])
def filieres(request):
    departement = request.query_params.get('departement')
    qs = Filiere.objects.all()
    if departement:
        qs = qs.filter(departement_id=None) if departement == 'TC' else qs.filter(departement_id=int(departement))
    compteurs = _compteurs_documents()['filieres']
    entites = [{
        'id': f.id, 'code': f.code, 'nom': f.nom, 'departementId': f.departement_id,
        'nbPromotions': f.promotions.count(),
        'nbDocuments': compteurs.get(f.id, 0),
    } for f in qs]
    return Response({'results': entites, 'count': len(entites)})


@api_view(['GET'])
@permission_classes([AllowAny])
def promotions(request):
    filiere = request.query_params.get('filiere')
    qs = Promotion.objects.all()
    if filiere:
        qs = qs.filter(filiere_id=int(filiere))
    compteurs = _compteurs_documents()['promotions']
    entites = [{
        'id': p.id, 'code': p.code, 'niveau': p.niveau, 'anneeAcademique': p.annee_academique,
        'filiereId': p.filiere_id, 'nbDocuments': compteurs.get(p.id, 0),
    } for p in qs]
    return Response({'results': entites, 'count': len(entites)})


@api_view(['GET'])
def modules(request):
    filiere = request.query_params.get('filiere')
    qs = Module.objects.all()
    if filiere:
        qs = qs.filter(filiere_id=int(filiere))
    compteurs = _compteurs_documents()['modules']
    entites = [{
        'id': m.id, 'code': m.code, 'intitule': m.intitule, 'filiereId': m.filiere_id,
        'nbDocuments': compteurs.get(m.id, 0),
    } for m in qs]
    return Response({'results': entites, 'count': len(entites)})


@api_view(['GET'])
def types_documents(request):
    compteurs = _compteurs_documents()['types']
    regles = {}
    for r in RegleExtension.objects.select_related('extension'):
        regles.setdefault(r.type_document_id, []).append(r.extension.code)
    entites = [{
        'id': t.id, 'code': t.code, 'libelle': t.libelle,
        'visibiliteDefaut': t.visibilite_defaut, 'description': t.description,
        'extensions': regles.get(t.id, []),
        'nbDocuments': compteurs.get(t.id, 0),
    } for t in TypeDocument.objects.all()]
    return Response({'results': entites, 'count': len(entites)})


@api_view(['GET'])
def explorateur_compteurs(request):
    """Navigation à niveaux : départements → filières → promotions → modules."""
    p = request.query_params
    comptes = _compteurs_documents()

    if p.get('promotion'):
        promotion = Promotion.objects.filter(id=int(p['promotion'])).select_related('filiere').first()
        modules_filiere = Module.objects.filter(filiere_id=promotion.filiere_id) if promotion else Module.objects.none()
        entites = [{
            'id': m.id, 'code': m.code, 'nom': m.intitule,
            'nbDocuments': comptes['modules'].get(m.id, 0),
        } for m in modules_filiere]
        return Response({'niveau': 'modules', 'entites': entites})

    if p.get('filiere'):
        promotions_filiere = list(Promotion.objects.filter(filiere_id=int(p['filiere'])))
        promotions_filiere.sort(key=lambda x: x.annee_academique, reverse=True)
        promotions_filiere.sort(key=lambda x: _ordre_niveau(x.niveau))
        entites = [{
            'id': x.id, 'code': x.code, 'nom': f'{x.niveau} — {x.annee_academique}',
            'nbDocuments': comptes['promotions'].get(x.id, 0),
        } for x in promotions_filiere]
        return Response({'niveau': 'promotions', 'entites': entites})

    if p.get('departement'):
        if p['departement'] == 'TC':
            filieres_ciblees = Filiere.objects.filter(departement_id=None)
        else:
            filieres_ciblees = Filiere.objects.filter(departement_id=int(p['departement']))
        entites = [{
            'id': f.id, 'code': f.code, 'nom': f.nom,
            'nbDocuments': comptes['filieres'].get(f.id, 0),
        } for f in filieres_ciblees]
        return Response({'niveau': 'filieres', 'entites': entites})

    entites = [{
        'id': d.id, 'code': d.code, 'nom': d.nom,
        'nbDocuments': comptes['departements'].get(d.id, 0),
    } for d in Departement.objects.all()]
    entites.append({
        'id': 'TC', 'code': 'CP', 'nom': 'Classes préparatoires (tronc commun)',
        'nbDocuments': comptes['departements'].get(None, 0),
    })
    return Response({'niveau': 'departements', 'entites': entites})


def _ordre_niveau(niveau):
    from core.utils import NIVEAUX_ORDRE
    return NIVEAUX_ORDRE.index(niveau) if niveau in NIVEAUX_ORDRE else 99
