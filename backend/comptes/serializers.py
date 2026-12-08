"""Sérialisation des comptes — formes identiques au serveur simulé du front."""
from rest_framework import serializers


def serialiser_utilisateur(u, detail=False):
    """Sérialiseur aligné sur `serialiserUtilisateur` du mock (clés camelCase)."""
    filiere = u.filiere
    promotion = u.promotion
    departement = u.departement
    base = {
        'id': u.id,
        'prenom': u.prenom,
        'nom': u.nom,
        'nomComplet': u.nom_complet,
        'matricule': u.matricule,
        'email': u.email,
        'role': u.role,
        'statutCompte': u.statut_compte,
        'filiere': (
            {'id': filiere.id, 'code': filiere.code, 'nom': filiere.nom, 'departementId': filiere.departement_id}
            if filiere else None
        ),
        'promotion': (
            {'id': promotion.id, 'code': promotion.code, 'niveau': promotion.niveau,
             'anneeAcademique': promotion.annee_academique}
            if promotion else None
        ),
        'departement': (
            {'id': departement.id, 'code': departement.code, 'nom': departement.nom}
            if departement else None
        ),
    }
    if detail:
        avertissements = list(
            u.avertissements_recus.all().order_by('id').values('id', 'motif', 'date')
        )[:5]
        base['nbAvertissements'] = u.avertissements_recus.count()
        base['dateInscription'] = u.date_inscription
        base['avertissements'] = [
            {'id': a['id'], 'motif': a['motif'], 'date': a['date']} for a in avertissements
        ]
        base['perimetres'] = [
            {'typePerimetre': p.type_perimetre, 'idCible': p.id_cible, 'libelle': p.libelle}
            for p in u.perimetres.all()
        ]
    return base


class ProfilSerializer(serializers.Serializer):
    """Corps de PATCH /auth/profil/ : prénom et nom facultatifs."""

    prenom = serializers.CharField(required=False, allow_blank=True, max_length=60)
    nom = serializers.CharField(required=False, allow_blank=True, max_length=60)


class ChangerMotDePasseSerializer(serializers.Serializer):
    ancien = serializers.CharField()
    nouveau = serializers.CharField()
    confirmation = serializers.CharField()
