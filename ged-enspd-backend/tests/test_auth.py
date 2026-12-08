"""Tests d'authentification et de profil."""
import pytest
from django.test import Client

from comptes.models import STATUT_EN_ATTENTE, STATUT_SUSPENDU, Utilisateur
from tests.conftest import creer_utilisateur

pytestmark = pytest.mark.django_db


def test_sans_jeton_401():
    reponse = Client().get('/api/documents/')
    assert reponse.status_code == 401
    assert reponse.json()['detail'] == 'Authentification requise ou session expirée.'


def test_inscription_valide_cree_etudiant(structure_base):
    reponse = Client().post('/api/auth/inscription/', {
        'prenom': 'Nouveau', 'nom': 'Étudiant', 'matricule': 'ENSPD-2026-9999',
        'email': 'nouveau@enspd.cm', 'motDePasse': '12345678',
        'filiereId': structure_base['filiere'].id,
        'promotionId': structure_base['promotion_ing3'].id,
    }, content_type='application/json')
    assert reponse.status_code == 201
    assert Utilisateur.objects.filter(matricule='ENSPD-2026-9999', role='ETUDIANT').exists()


def test_inscription_erreurs_champ_par_champ(structure_base):
    reponse = Client().post('/api/auth/inscription/', {
        'prenom': '', 'nom': 'X', 'matricule': 'ENSPD-2023-0154', 'email': 'invalide',
        'motDePasse': 'court', 'filiereId': 9999, 'promotionId': 9999,
    }, content_type='application/json')
    assert reponse.status_code == 400
    corps = reponse.json()
    assert 'prenom' in corps and 'email' in corps
    assert corps['motDePasse'][0].startswith('Le mot de passe doit contenir')
    assert corps['filiereId'] == ['Filière inconnue.']


def test_inscription_promotion_hors_filiere(structure_base):
    reponse = Client().post('/api/auth/inscription/', {
        'prenom': 'A', 'nom': 'B', 'matricule': 'ENSPD-2026-8888', 'email': 'ab@enspd.cm',
        'motDePasse': '12345678',
        'filiereId': structure_base['filiere'].id,
        'promotionId': structure_base['promotion_autre'].id,
    }, content_type='application/json')
    assert reponse.status_code == 400
    assert reponse.json()['promotionId'] == ['Cette promotion ne appartient pas à la filière choisie.']


def test_connexion_par_email_et_par_matricule(structure_base):
    u = creer_utilisateur('ENSPD-2026-7777', email='connexion77@enspd.cm')
    client = Client()
    par_email = client.post('/api/auth/connexion/', {'identifiant': 'CONnexion77@enspd.cm', 'motDePasse': 'MotDePasse2026'}, content_type='application/json')
    par_matricule = client.post('/api/auth/connexion/', {'identifiant': 'enspd-2026-7777', 'motDePasse': 'MotDePasse2026'}, content_type='application/json')
    assert par_email.status_code == 200 and par_matricule.status_code == 200
    corps = par_email.json()
    assert set(corps) == {'access', 'refresh', 'utilisateur'}
    assert corps['utilisateur']['matricule'] == 'ENSPD-2026-7777'
    assert 'nomComplet' in corps['utilisateur']


def test_connexion_invalide_401():
    reponse = Client().post('/api/auth/connexion/', {'identifiant': 'inconnu', 'motDePasse': 'x'}, content_type='application/json')
    assert reponse.status_code == 401
    assert reponse.json()['detail'] == 'Identifiant ou mot de passe incorrect.'


def test_connexion_compte_suspendu_403(structure_base):
    u = creer_utilisateur('ENSPD-2026-6666', statut=STATUT_SUSPENDU)
    reponse = Client().post('/api/auth/connexion/', {'identifiant': u.matricule, 'motDePasse': 'MotDePasse2026'}, content_type='application/json')
    assert reponse.status_code == 403
    assert 'suspendu' in reponse.json()['detail']


def test_connexion_compte_en_attente_403(structure_base):
    u = creer_utilisateur('ENS-0043', role='ENSEIGNANT', statut=STATUT_EN_ATTENTE)
    reponse = Client().post('/api/auth/connexion/', {'identifiant': u.matricule, 'motDePasse': 'MotDePasse2026'}, content_type='application/json')
    assert reponse.status_code == 403
    assert 'en attente de validation' in reponse.json()['detail']


def test_rafraichissement_emet_un_nouvel_access(structure_base):
    u = creer_utilisateur('ENSPD-2026-5555')
    client = Client()
    jetons = client.post('/api/auth/connexion/', {'identifiant': u.matricule, 'motDePasse': 'MotDePasse2026'}, content_type='application/json').json()
    reponse = client.post('/api/auth/rafraichir/', {'refresh': jetons['refresh']}, content_type='application/json')
    assert reponse.status_code == 200
    assert 'access' in reponse.json()


def test_rafraichissement_invalide_401():
    reponse = Client().post('/api/auth/rafraichir/', {'refresh': 'jeton.fait.main'}, content_type='application/json')
    assert reponse.status_code == 401
    assert reponse.json()['detail'] == 'Jeton de rafraîchissement invalide ou expiré.'


def test_profil_consultation_et_mise_a_jour(client_etudiant):
    client, entetes = client_etudiant
    reponse = client.get('/api/auth/profil/', **entetes)
    assert reponse.status_code == 200
    reponse = client.patch('/api/auth/profil/', {'prenom': 'Nadège'}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    assert reponse.json()['prenom'] == 'Nadège'


def test_changer_mot_de_passe_verifie_ancien(client_etudiant):
    client, entetes = client_etudiant
    reponse = client.post('/api/changer-mot-de-passe/', {}, content_type='application/json', **entetes)  # route réelle /auth/
    # la route est /api/auth/changer-mot-de-passe/
    reponse = client.post('/api/auth/changer-mot-de-passe/', {'ancien': 'faux', 'nouveau': '12345678', 'confirmation': '12345678'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['ancien'] == ['Mot de passe actuel incorrect.']
    reponse = client.post('/api/auth/changer-mot-de-passe/', {'ancien': 'MotDePasse2026', 'nouveau': 'NouveauMot2026', 'confirmation': 'NouveauMot2026'}, content_type='application/json', **entetes)
    assert reponse.status_code == 200
    u = Utilisateur.objects.get(matricule='ENSPD-2023-0154')
    assert u.check_password('NouveauMot2026')


def test_suppression_de_son_compte(client_etudiant):
    client, entetes = client_etudiant
    reponse = client.delete('/api/auth/profil/', **entetes)
    assert reponse.status_code == 204
    assert Utilisateur.objects.get(matricule='ENSPD-2023-0154').statut_compte == 'SUPPRIME'
    # le jeton ne suffit plus
    reponse = client.get('/api/auth/profil/', **entetes)
    assert reponse.status_code == 401


def test_reinitialisation_mot_de_passe_avec_jeton(structure_base):
    from comptes.models import JetonReinitialisation
    from django.utils import timezone
    u = creer_utilisateur('ENSPD-2026-4444')
    jeton = JetonReinitialisation.objects.create(
        utilisateur=u, jeton='jetondetest123', expire_le=timezone.now() + timezone.timedelta(hours=1),
    )
    client = Client()
    reponse = client.post('/api/auth/mot-de-passe/reinitialiser/', {'token': 'jetondetest123', 'motDePasse': 'Nouveau2026'}, content_type='application/json')
    assert reponse.status_code == 200
    u.refresh_from_db()
    assert u.check_password('NouveauMot2026') is False
    assert u.check_password('Nouveau2026') is True
    assert not jeton.__class__.objects.get(pk=jeton.pk).valide
