"""Structure académique de l'ENSPD et types de documents."""
from django.db import models

NIVEAUX_PROMOTION = ['CP1', 'CP2', 'ING1', 'ING2', 'ING3', 'M1', 'M2']


class Departement(models.Model):
    code = models.CharField(max_length=12, unique=True)
    nom = models.CharField(max_length=120)
    chef = models.ForeignKey('comptes.Utilisateur', null=True, blank=True, on_delete=models.SET_NULL, related_name='departements_diriges')

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f'{self.code} — {self.nom}'


class Filiere(models.Model):
    code = models.CharField(max_length=12, unique=True)
    nom = models.CharField(max_length=120)
    departement = models.ForeignKey(Departement, null=True, blank=True, on_delete=models.SET_NULL, related_name='filieres')

    class Meta:
        ordering = ['code']

    def __str__(self):
        return f'{self.code} — {self.nom}'


class Promotion(models.Model):
    filiere = models.ForeignKey(Filiere, on_delete=models.CASCADE, related_name='promotions')
    niveau = models.CharField(max_length=8, choices=[(n, n) for n in NIVEAUX_PROMOTION])
    annee_academique = models.CharField(max_length=9)
    code = models.CharField(max_length=32)

    class Meta:
        ordering = ['code']
        constraints = [
            models.UniqueConstraint(fields=['filiere', 'niveau', 'annee_academique'], name='promotion_unique'),
        ]

    def __str__(self):
        return self.code


class Module(models.Model):
    filiere = models.ForeignKey(Filiere, on_delete=models.CASCADE, related_name='modules')
    code = models.CharField(max_length=16)
    intitule = models.CharField(max_length=120)

    class Meta:
        ordering = ['code']
        constraints = [
            models.UniqueConstraint(fields=['filiere', 'code'], name='module_unique_par_filiere'),
        ]

    def __str__(self):
        return f'{self.code} — {self.intitule}'


class TypeDocument(models.Model):
    VISIBILITES = [
        ('PUBLIC', 'Public'), ('FILIERE', 'Filière'), ('PROMOTION', 'Promotion'),
        ('DEPARTEMENT', 'Département'), ('RESTREINT', 'Restreint'),
    ]

    code = models.CharField(max_length=16, unique=True)
    libelle = models.CharField(max_length=80)
    visibilite_defaut = models.CharField(max_length=16, choices=VISIBILITES, default='PUBLIC')
    description = models.TextField(null=True, blank=True)

    class Meta:
        ordering = ['code']

    def __str__(self):
        return self.libelle


class Extension(models.Model):
    code = models.CharField(max_length=8, unique=True)
    mime = models.CharField(max_length=120)

    class Meta:
        ordering = ['code']

    def __str__(self):
        return self.code


class RegleExtension(models.Model):
    """Extension autorisée pour un type de document (diagramme d'activité du dépôt)."""

    type_document = models.ForeignKey(TypeDocument, on_delete=models.CASCADE, related_name='regles')
    extension = models.ForeignKey(Extension, on_delete=models.CASCADE, related_name='regles')

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['type_document', 'extension'], name='regle_unique'),
        ]
