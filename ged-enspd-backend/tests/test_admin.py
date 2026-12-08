"""Tests administration : comptes, modérateurs, requêtes, corbeille, structure, journal."""
import pytest
from django.test import Client

from comptes.models import PerimetreModeration, Utilisateur
from communication.models import RequeteModeration
from documents.models import Document
from tests.conftest import api_login, creer_utilisateur, depot_complet, valider_par_moderateur

pytestmark = pytest.mark.django_db


def test_acces_admin_reserve(client_etudiant):
    client, entetes = client_etudiant
    reponse = client.get('/api/admin/comptes/', **entetes)
    assert reponse.status_code == 403
    assert reponse.json()['detail'] == 'Accès réservé à l’administration.'


def test_creation_compte_par_admin(client_admin, structure_base):
    client, entetes = client_admin
    reponse = client.post('/api/admin/comptes/', {
        'prenom': 'Claire', 'nom': 'Ngo', 'matricule': 'ENS-2026-1001', 'email': 'claire@enspd.cm',
        'motDePasse': 'MotDePasse2026', 'role': 'ENSEIGNANT', 'departementId': structure_base['departement'].id,
    }, content_type='application/json', **entetes)
    assert reponse.status_code == 201
    assert reponse.json()['role'] == 'ENSEIGNANT'


def test_admin_ne_peut_pas_se_modifier_lui_meme(client_admin):
    client, entetes = client_admin
    id_admin = entetes_id(client, entetes)
    reponse = client.patch(f'/api/admin/comptes/{id_admin}/', {'statutCompte': 'SUSPENDU'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['detail'] == 'Un administrateur ne peut pas modifier son propre rôle ou statut.'


def entetes_id(client, entetes):
    return client.get('/api/auth/profil/', **entetes).json()['id']


def test_designation_et_revocation_moderateur(client_admin, structure_base):
    client, entetes = client_admin
    cible = creer_utilisateur('ENS-2026-2001', role='ENSEIGNANT')
    reponse = client.post('/api/admin/moderateurs/', {
        'utilisateurId': cible.id, 'typePerimetre': 'DEPARTEMENT', 'idCible': structure_base['departement'].id,
    }, content_type='application/json', **entetes)
    assert reponse.status_code == 201
    assert reponse.json()['role'] == 'MODERATEUR'
    assert reponse.json()['perimetres'][0]['libelle'] == f'Département {structure_base["departement"].code}'
    reponse = client.delete(f'/api/admin/moderateurs/{cible.id}/', **entetes)
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps['role'] == 'ENSEIGNANT'  # rôle précédent restauré
    assert corps['perimetres'] == []


def test_requete_traitee_execute_la_suppression(client_admin, structure_base):
    client, entetes = client_admin
    etudiant = creer_utilisateur('ENSPD-2026-3101', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    doc = depot_complet(etudiant, structure_base, titre='À supprimer')
    mod = _moderateur(structure_base)
    valider_par_moderateur(doc, mod)
    requete = RequeteModeration.objects.create(type='SUPPRESSION_DOCUMENT', cible_id=doc.id, emetteur=mod, motif='Doublon officiel')
    # refus sans motif → 400
    reponse = client.post(f'/api/admin/requetes/{requete.id}/traiter/', {'acceptee': False}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    # acceptation → suppression effective + notification
    reponse = client.post(f'/api/admin/requetes/{requete.id}/traiter/', {'acceptee': True}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    doc.refresh_from_db()
    assert doc.supprime is True
    assert mod.notifications.filter(type='REQUETE_TRAITEE').exists()


def _moderateur(structure_base):
    m = creer_utilisateur('MOD-2026-0707', role='MODERATEUR')
    PerimetreModeration.objects.get_or_create(
        utilisateur=m, type_perimetre='DEPARTEMENT', defaults={'departement': structure_base['departement']})
    return m


def test_corbeille_et_restauration(client_admin, structure_base):
    client, entetes = client_admin
    etudiant = creer_utilisateur('ENSPD-2026-4101', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    doc = depot_complet(etudiant, structure_base, titre='En corbeille')
    valider_par_moderateur(doc, _moderateur(structure_base))
    reponse = client.post(f'/api/admin/documents/{doc.id}/supprimer/', **entetes)
    assert reponse.status_code == 200
    doc.refresh_from_db()
    assert doc.supprime
    # invisible pour l'auteur dans le détail
    client_ens, entetes_ens = (Client(), api_login(etudiant))
    assert client_ens.get(f'/api/documents/{doc.id}/', **entetes_ens).status_code == 404
    reponse = client.post(f'/api/admin/documents/{doc.id}/restaurer/', **entetes)
    assert reponse.status_code == 200
    doc.refresh_from_db()
    assert not doc.supprime


def test_suppression_structure_protegee(client_admin, structure_base):
    client, entetes = client_admin
    reponse = client.delete(f'/api/admin/structure/filieres/{structure_base["filiere"].id}/', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['detail'].startswith('Impossible de supprimer')
    # un type utilisé par un document ne peut pas être supprimé
    auteur = creer_utilisateur('ENSPD-2026-5101', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    depot_complet(auteur, structure_base, titre='Doc lié au type')
    reponse = client.delete(f'/api/admin/structure/types-documents/{structure_base["type_cours"].id}/', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['detail'] == 'Impossible de supprimer : des documents utilisent ce type.'


def test_journal_filtres_et_facettes(client_admin, structure_base):
    client, entetes = client_admin
    ens = creer_utilisateur('ENS-2026-5001', role='ENSEIGNANT', departement=structure_base['departement'])
    doc = depot_complet(ens, structure_base, titre='Tracé au journal')
    reponse = client.get('/api/admin/journal/', **entetes)
    corps = reponse.json()
    assert reponse.status_code == 200
    assert 'actions' in corps and 'DEPOT_DOCUMENT' in corps['actions']
    reponse = client.get('/api/admin/journal/?action=DEPOT_DOCUMENT', **entetes)
    assert all(e['action'] == 'DEPOT_DOCUMENT' for e in reponse.json()['results'])


def test_valider_enseignant(client_admin, structure_base):
    client, entetes = client_admin
    cible = creer_utilisateur('ENS-2026-6001', role='ENSEIGNANT', statut='EN_ATTENTE_VALIDATION')
    reponse = client.post(f'/api/admin/comptes/{cible.id}/valider-enseignant/', **entetes)
    assert reponse.status_code == 200
    assert reponse.json()['statutCompte'] == 'ACTIF'
    assert cible.notifications.filter(type='COMPTE_VALIDE').exists()
