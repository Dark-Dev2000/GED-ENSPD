"""Comptes utilisateurs, périmètres de modération et avertissements.

Le rôle est toujours porté par le compte : l'utilisateur ne le choisit jamais
(cahier des charges). Les mots de passe sont hachés (PBKDF2 côté Django).
"""
from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.utils import timezone

ROLE_ETUDIANT = 'ETUDIANT'
ROLE_ENSEIGNANT = 'ENSEIGNANT'
ROLE_MODERATEUR = 'MODERATEUR'
ROLE_ADMINISTRATEUR = 'ADMINISTRATEUR'

STATUT_ACTIF = 'ACTIF'
STATUT_SUSPENDU = 'SUSPENDU'
STATUT_EN_ATTENTE = 'EN_ATTENTE_VALIDATION'
STATUT_SUPPRIME = 'SUPPRIME'


class GestionnaireUtilisateurs(BaseUserManager):
    use_in_migrations = True

    def _creer(self, matricule, email, password, **extra):
        if not matricule or not email:
            raise ValueError('Matricule et e-mail obligatoires.')
        utilisateur = self.model(matricule=matricule, email=email, **extra)
        utilisateur.set_password(password)
        utilisateur.save(using=self._db)
        return utilisateur

    def create_user(self, matricule, email, password=None, **extra):
        extra.setdefault('role', ROLE_ETUDIANT)
        extra.setdefault('statut_compte', STATUT_ACTIF)
        return self._creer(matricule, email, password, **extra)

    def create_superuser(self, matricule, email, password=None, **extra):
        extra.update(
            role=ROLE_ADMINISTRATEUR,
            statut_compte=STATUT_ACTIF,
            is_staff=True,
            is_superuser=True,
        )
        return self._creer(matricule, email, password, **extra)


class Utilisateur(AbstractBaseUser, PermissionsMixin):
    ROLES = [
        (ROLE_ETUDIANT, 'Étudiant'),
        (ROLE_ENSEIGNANT, 'Enseignant'),
        (ROLE_MODERATEUR, 'Modérateur'),
        (ROLE_ADMINISTRATEUR, 'Administrateur'),
    ]
    STATUTS = [
        (STATUT_ACTIF, 'Actif'),
        (STATUT_SUSPENDU, 'Suspendu'),
        (STATUT_EN_ATTENTE, 'En attente de validation'),
        (STATUT_SUPPRIME, 'Supprimé'),
    ]

    prenom = models.CharField(max_length=60)
    nom = models.CharField(max_length=60)
    matricule = models.CharField(max_length=40, unique=True)
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=16, choices=ROLES, default=ROLE_ETUDIANT)
    statut_compte = models.CharField(max_length=24, choices=STATUTS, default=STATUT_ACTIF)
    filiere = models.ForeignKey('referentiels.Filiere', null=True, blank=True, on_delete=models.SET_NULL, related_name='membres')
    promotion = models.ForeignKey('referentiels.Promotion', null=True, blank=True, on_delete=models.SET_NULL, related_name='membres')
    departement = models.ForeignKey('referentiels.Departement', null=True, blank=True, on_delete=models.SET_NULL, related_name='membres')
    role_precedent = models.CharField(max_length=16, null=True, blank=True)
    date_inscription = models.DateTimeField(default=timezone.now)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)

    objects = GestionnaireUtilisateurs()

    USERNAME_FIELD = 'matricule'
    REQUIRED_FIELDS = ['email', 'prenom', 'nom']

    class Meta:
        ordering = ['nom', 'prenom']
        verbose_name = 'Utilisateur'
        verbose_name_plural = 'Utilisateurs'

    def __str__(self):
        return f'{self.prenom} {self.nom} ({self.matricule})'

    @property
    def nom_complet(self):
        return ' '.join(p for p in [self.prenom, self.nom] if p)


class PerimetreModeration(models.Model):
    """Périmètre de modération d'un compte : département, filière ou tronc commun."""

    TYPE_DEPARTEMENT = 'DEPARTEMENT'
    TYPE_FILIERE = 'FILIERE'
    TYPE_TRONC_COMMUN = 'TRONC_COMMUN'
    TYPES = [(TYPE_DEPARTEMENT, 'Département'), (TYPE_FILIERE, 'Filière'), (TYPE_TRONC_COMMUN, 'Tronc commun')]

    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.CASCADE, related_name='perimetres')
    type_perimetre = models.CharField(max_length=16, choices=TYPES)
    departement = models.ForeignKey('referentiels.Departement', null=True, blank=True, on_delete=models.CASCADE, related_name='+')
    filiere = models.ForeignKey('referentiels.Filiere', null=True, blank=True, on_delete=models.CASCADE, related_name='+')
    date_designation = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['id']

    @property
    def id_cible(self):
        if self.type_perimetre == self.TYPE_DEPARTEMENT:
            return self.departement_id
        if self.type_perimetre == self.TYPE_FILIERE:
            return self.filiere_id
        return None

    @property
    def libelle(self):
        if self.type_perimetre == self.TYPE_DEPARTEMENT:
            return f'Département {self.departement.code if self.departement else self.departement_id}'
        if self.type_perimetre == self.TYPE_FILIERE:
            return f'Filière {self.filiere.nom if self.filiere else self.filiere_id}'
        return 'Tronc commun'


class Avertissement(models.Model):
    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.CASCADE, related_name='avertissements_recus')
    auteur = models.ForeignKey(Utilisateur, null=True, on_delete=models.SET_NULL, related_name='avertissements_emis')
    motif = models.TextField()
    date = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['id']


class JetonReinitialisation(models.Model):
    """Jeton à usage unique pour la réinitialisation de mot de passe (24 h)."""

    utilisateur = models.ForeignKey(Utilisateur, on_delete=models.CASCADE, related_name='jetons_reinitialisation')
    jeton = models.CharField(max_length=64, unique=True)
    cree_le = models.DateTimeField(default=timezone.now)
    expire_le = models.DateTimeField()
    utilise = models.BooleanField(default=False)

    class Meta:
        ordering = ['-cree_le']

    @property
    def valide(self):
        return not self.utilise and timezone.now() <= self.expire_le
