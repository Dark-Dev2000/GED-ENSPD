"""Tests communication : annonces ciblées et notifications."""
import pytest
from django.test import Client

from tests.conftest import api_login, creer_utilisateur

pytestmark = pytest.mark.django_db


def _annonces_publiees(client, entetes, corps):
    return client.post('/api/annonces/', corps, content_type='application/json', **entetes)


def test_annonce_ecole_reservee_admin(structure_base):
    enseignant = creer_utilisateur('ENS-2026-7001', role='ENSEIGNANT', departement=structure_base['departement'])
    client, entetes = (Client(), api_login(enseignant))
    # ECOLE n'est pas dans les cibles autorisées pour un enseignant (comme le mock) → 400
    reponse = _annonces_publiees(client, entetes, {'titre': 'Info générale', 'contenu': 'Message à tous.', 'typeCible': 'ECOLE'})
    assert reponse.status_code == 400
    assert reponse.json()['typeCible'] == ['Cible invalide ou non autorisée pour votre rôle.']


def test_annonce_promotion_cible_ses_destinataires(structure_base):
    admin = creer_utilisateur('ADM-2026-7002', role='ADMINISTRATEUR')
    # destinataires créés AVANT la publication (les notifications sont calculées au dépôt)
    destinataire = creer_utilisateur('ENSPD-2026-7003', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing3'])
    autre = creer_utilisateur('ENSPD-2026-7004', filiere=structure_base['filiere'], promotion=structure_base['promotion_ing2'])
    client, entetes = (Client(), api_login(admin))
    reponse = _annonces_publiees(client, entetes, {
        'titre': 'Emploi du temps à jour',
        'contenu': 'Le nouvel emploi du temps est disponible.',
        'typeCible': 'PROMOTION', 'idCible': structure_base['promotion_ing3'].id,
    })
    assert reponse.status_code == 201
    # destinataire de la promotion → reçoit dans sa boîte + notification
    client2, entetes2 = (Client(), api_login(destinataire))
    reponse = client2.get('/api/annonces/?boite=recues', **entetes2)
    assert reponse.json()['count'] == 1
    assert destinataire.notifications.filter(type='ANNONCE').exists()
    # membre d'une autre promotion → ne reçoit rien
    client3, entetes3 = (Client(), api_login(autre))
    reponse = client3.get('/api/annonces/?boite=recues', **entetes3)
    assert reponse.json()['count'] == 0


def test_annonce_compte_exige_contenu(structure_base):
    admin = creer_utilisateur('ADM-2026-7005', role='ADMINISTRATEUR')
    client, entetes = (Client(), api_login(admin))
    reponse = _annonces_publiees(client, entetes, {'titre': 'ok', 'contenu': '', 'typeCible': 'ECOLE'})
    assert reponse.status_code == 400
    corps = reponse.json()
    assert 'titre' in corps and 'contenu' in corps


def test_suppression_annonce_par_auteur_ou_admin(structure_base):
    auteur = creer_utilisateur('ENS-2026-7006', role='ENSEIGNANT', departement=structure_base['departement'])
    client, entetes = (Client(), api_login(auteur))
    # ECOLE interdit à l'enseignant → cible département
    reponse = _annonces_publiees(client, entetes, {'titre': 'Annonce de test', 'contenu': 'Contenu', 'typeCible': 'DEPARTEMENT', 'idCible': structure_base['departement'].id})
    assert reponse.status_code == 201
    annonce_id = reponse.json()['id']
    # un autre enseignant : refus
    autre = creer_utilisateur('ENS-2026-7007', role='ENSEIGNANT', departement=structure_base['departement'])
    client2, entetes2 = (Client(), api_login(autre))
    assert client2.delete(f'/api/annonces/{annonce_id}/', **entetes2).status_code == 403
    # l'auteur : autorisé
    assert client.delete(f'/api/annonces/{annonce_id}/', **entetes).status_code == 204


def test_notifications_marquage_et_compteur(structure_base):
    from communication.models import Notification
    etudiant = creer_utilisateur('ENSPD-2026-8001', filiere=structure_base['filiere'])
    Notification.objects.create(utilisateur=etudiant, type='ANNONCE', titre='Bienvenue', contenu='Contenu de bienvenue.')
    Notification.objects.create(utilisateur=etudiant, type='ANNONCE', titre='Maintenance', contenu='Contenu maintenance.', lu=True)
    client, entetes = (Client(), api_login(etudiant))
    reponse = client.get('/api/notifications/non-lues/compteur/', **entetes)
    assert reponse.json()['total'] == 1
    reponse = client.get('/api/notifications/?nonLues=1', **entetes)
    corps = reponse.json()
    assert corps['count'] == 1 and corps['nonLues'] == 1
    id_notif = corps['results'][0]['id']
    reponse = client.post(f'/api/notifications/{id_notif}/lue/', **entetes)
    assert reponse.status_code == 200 and reponse.json()['lu'] is True
    reponse = client.post('/api/notifications/tout-lu/', **entetes)
    assert reponse.status_code == 200
    assert client.get('/api/notifications/non-lues/compteur/', **entetes).json()['total'] == 0


def test_commentaires_fil(structure_base):
    from tests.conftest import depot_complet
    auteur = creer_utilisateur('ENSPD-2026-9001', filiere=structure_base['filiere'])
    doc = depot_complet(auteur, structure_base, titre='Document commenté')
    client, entetes = (Client(), api_login(auteur))
    reponse = client.post(f'/api/documents/{doc.id}/commentaires/', {'contenu': 'x'}, content_type='application/json', **entetes)
    assert reponse.status_code == 400
    assert reponse.json()['contenu'] == ['Le commentaire est trop court.']
    reponse = client.post(f'/api/documents/{doc.id}/commentaires/', {'contenu': 'Très utile, merci !'}, content_type='application/json', **entetes)
    assert reponse.status_code == 201
    reponse = client.get(f'/api/documents/{doc.id}/commentaires/', **entetes)
    assert reponse.json()['count'] == 1
