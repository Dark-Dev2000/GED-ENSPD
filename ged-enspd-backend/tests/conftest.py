"""Fixtures partagées : structure académique minimale, comptes et documents."""
import io
from pathlib import Path

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client

from comptes.models import PerimetreModeration, Utilisateur
from documents.models import Document, VersionDocument
from referentiels.models import Departement, Extension, Filiere, Promotion, RegleExtension, TypeDocument


def pdf(nom='test.pdf', contenu=b'%PDF-1.4\n% faux document de test'):
    return SimpleUploadedFile(nom, contenu, content_type='application/pdf')


@pytest.fixture(autouse=True)
def media_tmp(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path / 'media'
    settings.MEDIA_ROOT.mkdir(parents=True, exist_ok=True)
    return settings.MEDIA_ROOT


@pytest.fixture(autouse=True)
def structure_base(db):
    departement = Departement.objects.create(code='GIT', nom='Génie Informatique et Télécommunications')
    departement_autre = Departement.objects.create(code='GCI', nom='Génie Civil')
    filiere = Filiere.objects.create(code='GL', nom='Génie Logiciel', departement=departement)
    filiere_autre = Filiere.objects.create(code='GCI2', nom='Génie Civil Appliqué', departement=departement_autre)
    promotion_ing3 = Promotion.objects.create(filiere=filiere, niveau='ING3', annee_academique='2026-2027', code='GL-ING3-2026')
    promotion_ing2 = Promotion.objects.create(filiere=filiere, niveau='ING2', annee_academique='2026-2027', code='GL-ING2-2026')
    promotion_autre = Promotion.objects.create(filiere=filiere_autre, niveau='ING2', annee_academique='2026-2027', code='GCI2-ING2-2026')
    for code, mime in [('pdf', 'application/pdf'), ('png', 'image/png'), ('docx', 'application/docx')]:
        Extension.objects.get_or_create(code=code, defaults={'mime': mime})
    pdf_ext = Extension.objects.get(code='pdf')
    png_ext = Extension.objects.get(code='png')
    type_cours = TypeDocument.objects.create(code='COURS', libelle='Cours (polycopié)', visibilite_defaut='PUBLIC')
    type_releve = TypeDocument.objects.create(code='RELEVE', libelle='Relevé de notes', visibilite_defaut='RESTREINT')
    RegleExtension.objects.create(type_document=type_cours, extension=pdf_ext)
    RegleExtension.objects.create(type_document=type_cours, extension=png_ext)
    RegleExtension.objects.create(type_document=type_releve, extension=pdf_ext)
    return {
        'departement': departement,
        'departement_autre': departement_autre,
        'filiere': filiere,
        'filiere_autre': filiere_autre,
        'promotion_ing3': promotion_ing3,
        'promotion_ing2': promotion_ing2,
        'promotion_autre': promotion_autre,
        'type_cours': type_cours,
        'type_releve': type_releve,
    }


def creer_utilisateur(matricule, role='ETUDIANT', filiere=None, promotion=None, departement=None, statut='ACTIF', email=None):
    return Utilisateur.objects.create_user(
        matricule=matricule,
        email=email or f'{matricule.lower()}@enspd.cm',
        password='MotDePasse2026',
        prenom='Prénom', nom=matricule.split('-')[-1].capitalize(),
        role=role, statut_compte=statut,
        filiere=filiere, promotion=promotion, departement=departement,
    )


@pytest.fixture
def admin(db, structure_base):
    return creer_utilisateur('ADM-0001', role='ADMINISTRATEUR')


@pytest.fixture
def enseignant(db, structure_base):
    return creer_utilisateur('ENS-0042', role='ENSEIGNANT', departement=structure_base['departement'])


@pytest.fixture
def moderateur(db, structure_base):
    u = creer_utilisateur('MOD-0017', role='MODERATEUR', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    PerimetreModeration.objects.create(utilisateur=u, type_perimetre='DEPARTEMENT', departement=structure_base['departement'])
    return u


@pytest.fixture
def etudiant(db, structure_base):
    return creer_utilisateur('ENSPD-2023-0154', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])


@pytest.fixture
def etudiant_autre(db, structure_base):
    return creer_utilisateur('ENSPD-2024-0287', filiere=structure_base['filiere_autre'], promotion=structure_base['promotion_autre'])


def api_login(utilisateur):
    client = Client()
    identifiant = utilisateur.matricule
    reponse = client.post('/api/auth/connexion/', {'identifiant': identifiant, 'motDePasse': 'MotDePasse2026'}, content_type='application/json')
    assert reponse.status_code == 200, reponse.content
    return {'HTTP_AUTHORIZATION': f'Bearer {reponse.json()["access"]}'}


@pytest.fixture
def client_admin(admin):
    return (Client(), api_login(admin))


@pytest.fixture
def client_enseignant(enseignant):
    return (Client(), api_login(enseignant))


@pytest.fixture
def client_moderateur(moderateur):
    return (Client(), api_login(moderateur))


@pytest.fixture
def client_etudiant(etudiant):
    return (Client(), api_login(etudiant))


@pytest.fixture
def client_autre(etudiant_autre):
    return (Client(), api_login(etudiant_autre))


def depot_complet(etudiant, structure_base, titre='Cours de test', visibilite='PUBLIC', fichier=None, type_document=None):
    fichier = fichier or pdf()
    client = Client()
    entetes = api_login(etudiant)
    reponse = client.post('/api/documents/', {
        'fichier': fichier,
        'titre': titre,
        'description': 'Description suffisamment utile pour la recherche.',
        'typeId': (type_document or structure_base['type_cours']).id,
        'filiereId': structure_base['filiere'].id,
        'promotionId': structure_base['promotion_ing3'].id,
        'anneeAcademique': '2026-2027',
        'visibilite': visibilite,
    }, format='multipart', **entetes)
    assert reponse.status_code == 201, reponse.content
    return Document.objects.get(id=reponse.json()['id'])


def valider_par_moderateur(doc, moderateur, decision='VALIDE', motif=None):
    client = Client()
    entetes = api_login(moderateur)
    corps = {'decision': decision}
    if motif:
        corps['motif'] = motif
    reponse = client.post(f'/api/moderation/documents/{doc.id}/decision/', corps, content_type='application/json', **entetes)
    assert reponse.status_code == 200, reponse.content
    doc.refresh_from_db()
    return doc
