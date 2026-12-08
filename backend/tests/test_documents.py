"""Tests documents : visibilité, dépôt, versions, téléchargement contrôlé."""
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client

from documents.models import Document, VersionDocument
from tests.conftest import api_login, depot_complet, pdf, valider_par_moderateur

pytestmark = pytest.mark.django_db


def test_statut_initial_selon_le_role(structure_base):
    # étudiant → EN_ATTENTE
    from tests.conftest import creer_utilisateur
    etu = creer_utilisateur('ENSPD-2026-1111', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    doc = depot_complet(etu, structure_base)
    assert doc.statut == 'EN_ATTENTE'
    # enseignant → VALIDE directement
    ens = creer_utilisateur('ENS-2026-1111', role='ENSEIGNANT', departement=structure_base['departement'])
    doc2 = depot_complet(ens, structure_base, titre='Cours enseignant')
    assert doc2.statut == 'VALIDE'
    assert doc2.date_publication is not None


def test_extension_refusee(structure_base):
    from tests.conftest import creer_utilisateur
    etu = creer_utilisateur('ENSPD-2026-2222', filiere=structure_base['filiere'])
    mauvais = SimpleUploadedFile('test.txt', b'pas un pdf', content_type='text/plain')
    client, entetes = (Client(), api_login(etu))
    reponse = client.post('/api/documents/', {
        'fichier': mauvais, 'titre': 'Refus', 'description': 'x',
        'typeId': structure_base['type_cours'].id, 'filiereId': structure_base['filiere'].id,
        'promotionId': structure_base['promotion_ing3'].id, 'anneeAcademique': '2026-2027',
    }, format='multipart', **entetes)
    assert reponse.status_code == 400
    message = reponse.json()['fichier'][0]
    assert 'Extension « txt » non autorisée' in message


def test_visibilite_restreint_reserve_admin(structure_base):
    from tests.conftest import creer_utilisateur
    ens = creer_utilisateur('ENS-2026-3333', role='ENSEIGNANT', departement=structure_base['departement'])
    doc = depot_complet(ens, structure_base, titre='Relevé secret', visibilite='RESTREINT',
                        type_document=structure_base['type_releve'])
    # enseignant qui n'est pas l'auteur : non visible
    autre = creer_utilisateur('ENS-2026-4444', role='ENSEIGNANT', departement=structure_base['departement'])
    client, entetes = (Client(), api_login(autre))
    assert client.get(f'/api/documents/{doc.id}/', **entetes).status_code == 403
    # administration : visible
    admin_client, entetes_admin = (Client(), api_login(creer_utilisateur('ADM-2026-0001', role='ADMINISTRATEUR')))
    assert admin_client.get(f'/api/documents/{doc.id}/', **entetes_admin).status_code == 200


def test_visibilite_filieres(structure_base):
    from tests.conftest import creer_utilisateur
    auteur = creer_utilisateur('ENSPD-2026-5555', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    doc = depot_complet(auteur, structure_base, visibilite='FILIERE', titre='Doc filière')
    valider_par_moderateur(doc, _moderateur(structure_base))
    # même filière : visible
    member = creer_utilisateur('ENSPD-2026-6666', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing2'])
    client, entetes = (Client(), api_login(member))
    assert client.get(f'/api/documents/{doc.id}/', **entetes).status_code == 200
    # autre filière : invisible
    client2, entetes2 = (Client(), api_login(creer_utilisateur('ENSPD-2026-7777', filiere=structure_base['filiere_autre'])))
    assert client2.get(f'/api/documents/{doc.id}/', **entetes2).status_code == 403


def _moderateur(structure_base):
    from comptes.models import PerimetreModeration
    from tests.conftest import creer_utilisateur
    m = creer_utilisateur('MOD-2026-9999', role='MODERATEUR')
    PerimetreModeration.objects.create(utilisateur=m, type_perimetre='DEPARTEMENT', departement=structure_base['departement'])
    return m


def test_bannette_hors_perimetre_interdite(structure_base):
    from comptes.models import PerimetreModeration
    from tests.conftest import creer_utilisateur
    mod_hors = creer_utilisateur('MOD-2026-8888', role='MODERATEUR')
    PerimetreModeration.objects.create(utilisateur=mod_hors, type_perimetre='DEPARTEMENT', departement=structure_base['departement_autre'])
    client, entetes = (Client(), api_login(mod_hors))
    reponse = client.get('/api/documents/?scope=bannette', **entetes)
    assert reponse.status_code == 200
    assert reponse.json()['count'] == 0
    # un compte non modérateur : refus
    etu = creer_utilisateur('ENSPD-2026-8888')
    client2, entetes2 = (Client(), api_login(etu))
    reponse = client2.get('/api/documents/?scope=bannette', **entetes2)
    assert reponse.status_code == 403
    assert 'réservée aux modérateurs' in reponse.json()['detail']


def test_decision_rejete_exige_motif(structure_base):
    from tests.conftest import creer_utilisateur
    etu = creer_utilisateur('ENSPD-2026-1212', filiere=structure_base['filiere'])
    doc = depot_complet(etu, structure_base, titre='À rejeter')
    client, entetes = (Client(), api_login(_moderateur(structure_base)))
    reponse = client.post(f'/api/moderation/documents/{doc.id}/decision/', {'decision': 'REJETE', 'motif': 'abc'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert 'au moins 5 caractères' in reponse.json()['motif'][0]
    reponse = client.post(f'/api/moderation/documents/{doc.id}/decision/', {'decision': 'REJETE', 'motif': 'Scan illisible, merci de recommencer.'}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    doc.refresh_from_db()
    assert doc.statut == 'REJETE' and doc.motif_rejet.startswith('Scan illisible')


def test_nouvelle_version_et_restauration(structure_base):
    from tests.conftest import creer_utilisateur
    etu = creer_utilisateur('ENSPD-2026-1313', filiere=structure_base['filiere'])
    doc = depot_complet(etu, structure_base, titre='Versionné')
    valider_par_moderateur(doc, _moderateur(structure_base))
    client, entetes = (Client(), api_login(etu))
    reponse = client.post(f'/api/documents/{doc.id}/versions/', {'fichier': pdf('v2.pdf'), 'commentaire': 'Corrections'}, format='multipart', **entetes)
    assert reponse.status_code == 201
    doc.refresh_from_db()
    assert doc.statut == 'EN_ATTENTE'  # nouvelle version re-soumise
    assert doc.versions.count() == 2
    version1 = doc.versions.get(numero_version=1)
    reponse = client.post(f'/api/documents/{doc.id}/versions/{version1.id}/restaurer/', **entetes)
    assert reponse.status_code == 200
    doc.refresh_from_db()
    assert doc.version_actuelle_id == version1.id


def test_nouvelle_version_exige_commentaire(structure_base):
    from tests.conftest import creer_utilisateur
    etu = creer_utilisateur('ENSPD-2026-1414', filiere=structure_base['filiere'])
    doc = depot_complet(etu, structure_base, titre='Sans commentaire')
    client, entetes = (Client(), api_login(etu))
    reponse = client.post(f'/api/documents/{doc.id}/versions/', {'fichier': pdf('v2.pdf')}, format='multipart', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['commentaire'] == ['Un commentaire de version est obligatoire (historique).']


def test_telechargement_controle(structure_base):
    from tests.conftest import creer_utilisateur
    auteur = creer_utilisateur('ENSPD-2026-1515', filiere=structure_base['filiere'])
    doc = depot_complet(auteur, structure_base, titre='Téléchargeable')
    version = doc.version_actuelle
    # auteur : autorisé
    client, entetes = (Client(), api_login(auteur))
    reponse = client.get(f'/api/documents/{doc.id}/versions/{version.id}/fichier/', **entetes)
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps['nom'].startswith('telechargeable-v1.pdf') or corps['nom'].endswith('.pdf')
    assert corps['dataUrl'].startswith('data:application/pdf;base64,')
    # autre étudiant d'une autre filière : refus
    outsider = creer_utilisateur('ENSPD-2026-1616', filiere=structure_base['filiere_autre'])
    client2, entetes2 = (Client(), api_login(outsider))
    reponse = client2.get(f'/api/documents/{doc.id}/versions/{version.id}/fichier/', **entetes2)
    assert reponse.status_code == 403
    assert reponse.json()['detail'] == 'Vous n’avez pas le droit de télécharger ce document.'


def test_modification_metadonnees_reservee_auteur(structure_base):
    from tests.conftest import creer_utilisateur
    auteur = creer_utilisateur('ENSPD-2026-1717', filiere=structure_base['filiere'])
    doc = depot_complet(auteur, structure_base, titre='Éditable')
    # un autre étudiant : refus
    client2, entetes2 = (Client(), api_login(creer_utilisateur('ENSPD-2026-1818')))
    reponse = client2.patch(f'/api/documents/{doc.id}/', {'titre': 'Détourné'}, content_type='application/json', **entetes2)
    assert reponse.status_code == 403
    # l'auteur : autorisé (mais titre trop court → validation)
    client, entetes = (Client(), api_login(auteur))
    reponse = client.patch(f'/api/documents/{doc.id}/', {'titre': 'no'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    reponse = client.patch(f'/api/documents/{doc.id}/', {'titre': 'Nouveau titre conforme'}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    assert reponse.json()['titre'] == 'Nouveau titre conforme'


def test_modification_visibilite_restreint_refusee_pour_type_public(structure_base):
    """À la modification, RESTREINT est refusé pour un type à visibilité publique."""
    from tests.conftest import creer_utilisateur
    etu = creer_utilisateur('ENSPD-2026-1919', filiere=structure_base['filiere'])
    doc = depot_complet(etu, structure_base, titre='Visibilité à changer')
    client, entetes = (Client(), api_login(etu))
    reponse = client.patch(f'/api/documents/{doc.id}/', {'visibilite': 'RESTREINT'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert 'RESTREINT est réservée' in reponse.json()['visibilite'][0]


def test_recherche_insensible_accents_casse(structure_base):
    from tests.conftest import creer_utilisateur
    ens = creer_utilisateur('ENS-2026-2020', role='ENSEIGNANT', departement=structure_base['departement'])
    depot_complet(ens, structure_base, titre='Polycopié — Algorithmique avancée')
    client, entetes = (Client(), api_login(creer_utilisateur('ENSPD-2026-2021', filiere=structure_base['filiere'])))
    reponse = client.get('/api/documents/?q=algorithMIQUE', **entetes)
    assert reponse.status_code == 200
    assert reponse.json()['count'] == 1


def test_pagination_contrat(structure_base):
    from tests.conftest import creer_utilisateur
    ens = creer_utilisateur('ENS-2026-3030', role='ENSEIGNANT', departement=structure_base['departement'])
    for i in range(15):
        depot_complet(ens, structure_base, titre=f'Cours numéroté {i:02d}')
    client, entetes = (Client(), api_login(ens))
    reponse = client.get('/api/documents/?scope=mes&pageSize=10', **entetes)
    corps = reponse.json()
    assert set(corps) == {'count', 'next', 'previous', 'results'}
    assert corps['count'] == 15 and corps['next'] == 2 and corps['previous'] is None
    reponse = client.get('/api/documents/?scope=mes&page=2&pageSize=10', **entetes)
    assert reponse.json()['previous'] == 1
