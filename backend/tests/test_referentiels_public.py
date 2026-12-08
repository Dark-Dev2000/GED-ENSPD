"""Les référentiels de structure (départements, filières, promotions) sont
lisibles SANS session : la page d'inscription publique en dépend pour ses
listes déroulantes. Modules et types de documents restent protégés."""
import pytest
from django.test import Client

pytestmark = pytest.mark.django_db


def test_filieres_sans_session(structure_base):
    reponse = Client().get('/api/referentiels/filieres/')
    assert reponse.status_code == 200
    corps = reponse.json()
    assert corps['count'] == 2
    assert {f['code'] for f in corps['results']} == {'GL', 'GCI2'}


def test_filtrage_filieres_par_departement_sans_session(structure_base):
    departement = structure_base['departement']
    reponse = Client().get(f'/api/referentiels/filieres/?departement={departement.id}')
    assert reponse.status_code == 200
    assert [f['code'] for f in reponse.json()['results']] == ['GL']


def test_promotions_sans_session(structure_base):
    reponse = Client().get('/api/referentiels/promotions/')
    assert reponse.status_code == 200
    assert reponse.json()['count'] == 3


def test_departements_sans_session(structure_base):
    reponse = Client().get('/api/referentiels/departements/')
    assert reponse.status_code == 200
    assert reponse.json()['count'] == 2


def test_modules_toujours_proteges(structure_base):
    assert Client().get('/api/referentiels/modules/').status_code == 401


def test_types_documents_toujours_proteges(structure_base):
    assert Client().get('/api/referentiels/types-documents/').status_code == 401
