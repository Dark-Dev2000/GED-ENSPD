"""Tests modération : avertissements, suspension, requêtes, décisions."""
import pytest
from django.test import Client

from comptes.models import Avertissement, PerimetreModeration, STATUT_SUSPENDU, Utilisateur
from communication.models import RequeteModeration
from tests.conftest import api_login, creer_utilisateur, depot_complet, valider_par_moderateur

pytestmark = pytest.mark.django_db


def _moderateur(structure_base):
    m = creer_utilisateur('MOD-2026-0001', role='MODERATEUR')
    PerimetreModeration.objects.create(utilisateur=m, type_perimetre='DEPARTEMENT', departement=structure_base['departement'])
    return m


def test_utilisateurs_du_perimetre(structure_base):
    mod = _moderateur(structure_base)
    etudiant_git = creer_utilisateur('ENSPD-2026-0101', filiere=structure_base['filiere'])
    creer_utilisateur('ENSPD-2026-0102', filiere=structure_base['filiere_autre'])  # hors périmètre
    client, entetes = (Client(), api_login(mod))
    reponse = client.get('/api/moderation/utilisateurs/', **entetes)
    assert reponse.status_code == 200
    matricules = {u['matricule'] for u in reponse.json()['results']}
    assert 'ENSPD-2026-0101' in matricules
    assert 'ENSPD-2026-0102' not in matricules


def test_suspension_exige_deux_avertissements(structure_base):
    mod = _moderateur(structure_base)
    etudiant = creer_utilisateur('ENSPD-2026-0202', filiere=structure_base['filiere'])
    client, entetes = (Client(), api_login(mod))
    reponse = client.post(f'/api/moderation/utilisateurs/{etudiant.id}/suspendre/', {'motif': 'Abus'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['detail'].startswith('La suspension exige au moins 2 avertissements ; ce compte en compte 0.')
    Avertissement.objects.create(utilisateur=etudiant, auteur=mod, motif='Premier motif suffisant')
    reponse = client.post(f'/api/moderation/utilisateurs/{etudiant.id}/suspendre/', {'motif': 'Abus répété'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert 'ce compte en compte 1' in reponse.json()['detail']
    Avertissement.objects.create(utilisateur=etudiant, auteur=mod, motif='Deuxième motif')
    reponse = client.post(f'/api/moderation/utilisateurs/{etudiant.id}/suspendre/', {'motif': 'Abus répété'}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    assert reponse.json()['statutCompte'] == 'SUSPENDU'
    etudiant.refresh_from_db()
    assert etudiant.statut_compte == STATUT_SUSPENDU


def test_avertir_notifie_et_journalise(structure_base):
    mod = _moderateur(structure_base)
    etudiant = creer_utilisateur('ENSPD-2026-0303', filiere=structure_base['filiere'])
    client, entetes = (Client(), api_login(mod))
    reponse = client.post(f'/api/moderation/utilisateurs/{etudiant.id}/avertir/', {'motif': 'Contenu hors sujet'}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    assert etudiant.avertissements_recus.count() == 1
    assert etudiant.notifications.filter(type='AVERTISSEMENT').exists()


def test_requete_doublon_refusee(structure_base):
    mod = _moderateur(structure_base)
    etudiant = creer_utilisateur('ENSPD-2026-0404', filiere=structure_base['filiere'])
    RequeteModeration.objects.create(type='SUPPRESSION_COMPTE', cible_id=etudiant.id, emetteur=mod, motif='Déjà en attente')
    client, entetes = (Client(), api_login(mod))
    reponse = client.post('/api/moderation/requetes/', {'type': 'SUPPRESSION_COMPTE', 'cibleId': etudiant.id, 'motif': 'Dernier avertissement'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['detail'] == 'Une requête similaire est déjà en attente de décision de l’administration.'


def test_requete_document_hors_perimetre(structure_base):
    mod_hors = creer_utilisateur('MOD-2026-0505', role='MODERATEUR')
    PerimetreModeration.objects.create(utilisateur=mod_hors, type_perimetre='DEPARTEMENT', departement=structure_base['departement_autre'])
    ens = creer_utilisateur('ENS-2026-0506', role='ENSEIGNANT', departement=structure_base['departement'])
    # dépôt d'un enseignant : directement VALIDÉ, il est donc visible et ciblable
    doc = depot_complet(ens, structure_base, titre='Doc du GIT')
    client, entetes = (Client(), api_login(mod_hors))
    reponse = client.post('/api/moderation/requetes/', {'type': 'SUPPRESSION_DOCUMENT', 'cibleId': doc.id, 'motif': 'Sans valeur'}, content_type='application/json', **entetes)
    assert reponse.status_code == 403
    assert reponse.json()['detail'] == 'Ce document est hors de votre périmètre.'


def test_decision_valide_publie_et_notifie(structure_base):
    etudiant = creer_utilisateur('ENSPD-2026-0606', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    doc = depot_complet(etudiant, structure_base, titre='À valider', visibilite='PROMOTION')
    client, entetes = (Client(), api_login(_moderateur(structure_base)))
    reponse = client.post(f'/api/moderation/documents/{doc.id}/decision/', {'decision': 'VALIDE'}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    doc.refresh_from_db()
    assert doc.statut == 'VALIDE' and doc.date_publication is not None
    assert etudiant.notifications.filter(type='DEPOT_VALIDE').exists()
    # re-décision : refusée
    reponse = client.post(f'/api/moderation/documents/{doc.id}/decision/', {'decision': 'VALIDE'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
