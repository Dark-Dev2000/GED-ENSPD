"""Documents, versions, validations, commentaires et signalements."""
from django.db import models
from django.utils import timezone


class Document(models.Model):
    STATUT_EN_ATTENTE = 'EN_ATTENTE'
    STATUT_VALIDE = 'VALIDE'
    STATUT_REJETE = 'REJETE'
    STATUT_ARCHIVE = 'ARCHIVE'
    STATUTS = [
        (STATUT_EN_ATTENTE, 'En attente'), (STATUT_VALIDE, 'Validé'),
        (STATUT_REJETE, 'Rejeté'), (STATUT_ARCHIVE, 'Archivé'),
    ]
    VISIBILITES = [
        ('PUBLIC', 'Public'), ('FILIERE', 'Filière'),
        ('PROMOTION', 'Promotion'), ('DEPARTEMENT', 'Département'), ('RESTREINT', 'Restreint'),
    ]
    ORIGINES = [('IMPORT', 'Import'), ('CREATION', 'Création directe'), ('SCAN', 'Scan')]

    titre = models.CharField(max_length=200)
    description = models.TextField()
    type_document = models.ForeignKey('referentiels.TypeDocument', on_delete=models.PROTECT, related_name='documents')
    filiere = models.ForeignKey('referentiels.Filiere', on_delete=models.PROTECT, related_name='documents')
    promotion = models.ForeignKey('referentiels.Promotion', null=True, blank=True, on_delete=models.SET_NULL, related_name='documents')
    module = models.ForeignKey('referentiels.Module', null=True, blank=True, on_delete=models.SET_NULL, related_name='documents')
    annee_academique = models.CharField(max_length=9)
    visibilite = models.CharField(max_length=16, choices=VISIBILITES, default='PUBLIC')
    statut = models.CharField(max_length=16, choices=STATUTS, default=STATUT_EN_ATTENTE)
    auteur = models.ForeignKey('comptes.Utilisateur', on_delete=models.PROTECT, related_name='documents_deposes')
    origine = models.CharField(max_length=12, choices=ORIGINES, default='IMPORT')
    date_depot = models.DateTimeField(default=timezone.now)
    date_publication = models.DateTimeField(null=True, blank=True)
    motif_rejet = models.TextField(null=True, blank=True)
    supprime = models.BooleanField(default=False)
    date_suppression = models.DateTimeField(null=True, blank=True)
    relance_notifiee = models.BooleanField(default=False)
    version_actuelle = models.ForeignKey('VersionDocument', null=True, blank=True, on_delete=models.SET_NULL, related_name='documents_courants')
    texte_recherche = models.TextField(blank=True, default='', db_index=True)

    class Meta:
        ordering = ['-date_depot']

    def __str__(self):
        return self.titre

    def recomputer_texte_recherche(self):
        """Index textuel normalisé (sans accents, minuscules) : titre, description,
        type, module, auteur, année — recherches identiques au serveur simulé."""
        from core.utils import normaliser
        reste = ' '.join(filter(None, [
            self.type_document.libelle if self.type_document else '',
            self.module.intitule if self.module else '',
            self.auteur.nom_complet if self.auteur_id else '',
            self.annee_academique,
        ]))
        self.texte_recherche = normaliser(
            f'{self.titre} {self.description} {reste}'
        )


class VersionDocument(models.Model):
    """Version immuable d'un document : historique complet conservé."""

    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name='versions')
    numero_version = models.PositiveIntegerField()
    auteur = models.ForeignKey('comptes.Utilisateur', on_delete=models.PROTECT, related_name='versions_deposees')
    commentaire = models.TextField()
    # Fichier stocké en privé (jamais servi publiquement) OU contenu texte direct.
    fichier = models.FileField(upload_to='documents/%Y/%m/', null=True, blank=True)
    nom_original = models.CharField(max_length=255, null=True, blank=True)
    contenu_texte = models.TextField(null=True, blank=True)
    taille_octets = models.PositiveIntegerField(default=0)
    statut = models.CharField(max_length=16, choices=Document.STATUTS, default=Document.STATUT_EN_ATTENTE)
    date_depot = models.DateTimeField(default=timezone.now)
    hash_sha256 = models.CharField(max_length=64, null=True, blank=True)

    class Meta:
        ordering = ['-numero_version']
        constraints = [
            models.UniqueConstraint(fields=['document', 'numero_version'], name='version_unique_par_document'),
        ]

    def __str__(self):
        return f'v{self.numero_version} — {self.document.titre}'

    @property
    def type_fichier(self):
        return 'TEXTE' if self.contenu_texte else 'FICHIER'

    @property
    def extension(self):
        if self.contenu_texte:
            return 'txt'
        if self.nom_original and '.' in self.nom_original:
            return self.nom_original.rsplit('.', 1)[-1].lower()
        return 'bin'


class Validation(models.Model):
    """Décision de modération (bannette) sur une version de document."""

    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name='validations')
    version = models.ForeignKey(VersionDocument, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    moderateur = models.ForeignKey('comptes.Utilisateur', null=True, on_delete=models.SET_NULL, related_name='decisions_moderation')
    decision = models.CharField(max_length=12, choices=[('VALIDE', 'Validé'), ('REJETE', 'Rejeté')])
    motif = models.TextField(null=True, blank=True)
    date_decision = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-date_decision']


class Commentaire(models.Model):
    STATUTS = [('VALIDE', 'Visible'), ('REJETE', 'Masqué')]

    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name='commentaires')
    auteur = models.ForeignKey('comptes.Utilisateur', on_delete=models.CASCADE, related_name='commentaires_ecrits')
    contenu = models.TextField()
    statut_moderation = models.CharField(max_length=8, choices=STATUTS, default='VALIDE')
    date = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['date']


class Signalement(models.Model):
    CIBLES = [('DOCUMENT', 'Document'), ('COMMENTAIRE', 'Commentaire')]

    cible_type = models.CharField(max_length=12, choices=CIBLES)
    cible_id = models.PositiveIntegerField()
    signaleur = models.ForeignKey('comptes.Utilisateur', on_delete=models.CASCADE, related_name='signalements_emis')
    motif = models.TextField()
    statut = models.CharField(max_length=12, default='EN_ATTENTE')
    decision = models.TextField(null=True, blank=True)
    date = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-date']
