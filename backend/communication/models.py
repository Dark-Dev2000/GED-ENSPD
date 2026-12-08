"""Annonces ciblées, notifications et requêtes de modération."""
from django.db import models


class Annonce(models.Model):
    TYPE_CIBLES = [
        ('ECOLE', 'Toute l’école'), ('DEPARTEMENT', 'Département'),
        ('FILIERE', 'Filière'), ('PROMOTION', 'Promotion'),
    ]

    auteur = models.ForeignKey('comptes.Utilisateur', on_delete=models.CASCADE, related_name='annonces_publiees')
    titre = models.CharField(max_length=120)
    contenu = models.TextField()
    type_cible = models.CharField(max_length=12, choices=TYPE_CIBLES)
    id_cible = models.PositiveIntegerField(null=True, blank=True)
    date_publication = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date_publication']


class Notification(models.Model):
    utilisateur = models.ForeignKey('comptes.Utilisateur', on_delete=models.CASCADE, related_name='notifications')
    type = models.CharField(max_length=24)
    titre = models.CharField(max_length=160)
    contenu = models.TextField()
    lien = models.CharField(max_length=200, default='/notifications')
    lu = models.BooleanField(default=False)
    date = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date', '-id']


class RequeteModeration(models.Model):
    """Suggestion d'un modérateur soumise à la décision de l'administration."""

    TYPES = [
        ('SUPPRESSION_DOCUMENT', 'Suppression de document'),
        ('SUPPRESSION_COMPTE', 'Suppression de compte'),
    ]
    STATUTS = [('EN_ATTENTE', 'En attente'), ('TRAITEE', 'Acceptée'), ('REJETEE', 'Refusée')]

    type = models.CharField(max_length=24, choices=TYPES)
    cible_id = models.PositiveIntegerField()
    emetteur = models.ForeignKey('comptes.Utilisateur', on_delete=models.CASCADE, related_name='requetes_emises')
    motif = models.TextField()
    statut = models.CharField(max_length=12, choices=STATUTS, default='EN_ATTENTE')
    decision_admin = models.CharField(max_length=8, null=True, blank=True)
    decision_motif = models.TextField(null=True, blank=True)
    traitee_par = models.ForeignKey('comptes.Utilisateur', null=True, blank=True, on_delete=models.SET_NULL, related_name='requetes_traitees')
    date = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-date']
