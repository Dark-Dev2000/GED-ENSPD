"""
Jeu de données de démonstration de la GED ENSPD.

Réplique exacte du serveur simulé du front (src/api/mock/seed.js) : structure
académique officielle (10 départements), comptes de démonstration (mot de passe
« ged2026 »), documents avec fichiers réels issus de frontend/public/samples,
commentaires, annonces, notifications, avertissements, requêtes et journal.

Usage :
    python manage.py seed_demo            # ne fait rien si des données existent
    python manage.py seed_demo --force    # réinitialise complètement les données
"""
import hashlib
import shutil
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone

from communication.models import Annonce, Notification, RequeteModeration
from comptes.models import Avertissement, PerimetreModeration, Utilisateur
from core.models import JournalActivite
from documents.models import Commentaire, Document, Signalement, Validation, VersionDocument
from referentiels.models import Departement, Extension, Filiere, Module, Promotion, RegleExtension, TypeDocument

MOT_DE_PASSE_DEMO = 'ged2026'


def jours(n):
    return timezone.now() - timezone.timedelta(days=n)


def heures(n):
    return timezone.now() - timezone.timedelta(hours=n)


class Command(BaseCommand):
    help = 'Charge le jeu de données de démonstration de la GED ENSPD.'

    def add_arguments(self, parser):
        parser.add_argument('--force', action='store_true', help='Efface les données existantes avant le chargement.')

    # ------------------------------------------------------------ outillage
    def echantillon(self, nom_fichier):
        """Copie un fichier d'exemple dans le stockage privé et renvoie ses métadonnées."""
        cible = settings.MEDIA_ROOT / 'echantillons' / nom_fichier
        if not cible.exists():
            cible.parent.mkdir(parents=True, exist_ok=True)
            source = self.chemin_echantillons / nom_fichier
            if source.exists():
                shutil.copyfile(source, cible)
            else:
                self.stdout.write(self.style.WARNING(f'Échantillon manquant : {nom_fichier} (fichier vide créé).'))
                cible.write_bytes(b'%PDF-1.4\n% echantillon de substitution\n')
        donnees = cible.read_bytes()
        return (f'echantillons/{nom_fichier}', len(donnees), hashlib.sha256(donnees).hexdigest())

    # ------------------------------------------------------------ exécution
    def handle(self, *args, **options):
        self.chemin_echantillons = Path(settings.BASE_DIR).parent / 'frontend' / 'public' / 'samples'
        if options['force']:
            self.effacer_donnees()
        elif Departement.objects.exists():
            self.stdout.write(self.style.WARNING('Des données existent déjà ; utilisez --force pour réinitialiser.'))
            return
        self.charger_structure()
        utilisateurs = self.charger_comptes()
        self.charger_documents(utilisateurs)
        self.charger_contenus(utilisateurs)
        self.indexer_recherche()
        self.stdout.write(self.style.SUCCESS(
            'Données de démonstration chargées : '
            f'{Utilisateur.objects.count()} comptes, {Document.objects.count()} documents '
            f'({VersionDocument.objects.count()} versions). Mot de passe des comptes de démo : « {MOT_DE_PASSE_DEMO} ».'
        ))

    def effacer_donnees(self):
        """Efface toutes les données et réinitialise les identifiants (TRUNCATE
        RESTART IDENTITY) pour que les comptes/documents retrouvent leurs IDs
        canoniques — comme le serveur simulé du front."""
        from django.db import connection
        from django.apps import apps as registre
        tables = [m._meta.db_table for m in registre.get_models() if m._meta.app_label in ('core', 'comptes', 'referentiels', 'documents', 'communication')]
        tables.append('django_content_type')
        with connection.cursor() as curseur:
            curseur.execute('TRUNCATE ' + ', '.join(f'"{t}"' for t in sorted(set(tables))) + ' RESTART IDENTITY CASCADE')
        self.stdout.write('Données existantes effacées (identifiants réinitialisés).')

    # ------------------------------------------------------------ structure
    def charger_structure(self):
        codes_departements = [
            ('GIT', 'Génie Informatique et Télécommunications'),
            ('GESI', 'Génie Électrique et Systèmes Intelligents'),
            ('QHSEI', 'Génie de la Qualité, Hygiène, Sécurité et Environnement Industriel'),
            ('GAM', 'Génie Automobile et Mécatronique'),
            ('GMP', 'Génie Maritime et Portuaire'),
            ('GPR', 'Génie des Procédés'),
            ('GE', 'Génie Énergétique'),
            ('GM', 'Génie Mécanique'),
            ('GP', 'Génie Physique'),
            ('GCI', 'Génie Civil'),
        ]
        for code, nom in codes_departements:
            Departement.objects.create(code=code, nom=nom)

        filieres = [
            ('GL', 'Génie Logiciel', 1), ('RT', 'Réseaux et Télécommunications', 1),
            ('AII', 'Automatisation et Informatique Industrielle', 1),
            ('SEI', 'Systèmes Électriques Intelligents', 2), ('QHSE', 'QHSE Industriel', 3),
            ('AM', 'Automobile et Mécatronique', 4), ('MP', 'Maritime et Portuaire', 5),
            ('GPR', 'Génie des Procédés', 6), ('GE2', 'Génie Énergétique', 7),
            ('GM2', 'Génie Mécanique', 8), ('GP2', 'Génie Physique', 9), ('GCI2', 'Génie Civil', 10),
            ('CP', 'Classes préparatoires intégrées', None),
        ]
        for code, nom, departement_id in filieres:
            Filiere.objects.create(code=code, nom=nom, departement_id=departement_id)

        self.promotions = {}
        for f in Filiere.objects.all():
            niveaux = ['CP1', 'CP2'] if f.departement_id is None else ['ING1', 'ING2', 'ING3']
            for niveau in niveaux:
                annee = '2026-2027'
                p = Promotion.objects.create(
                    filiere=f, niveau=niveau, annee_academique=annee,
                    code=f'{f.code}-{niveau}-{annee[:4]}',
                )
                self.promotions[(f.id, niveau)] = p.id
        # Cycle master (démo, filière Génie Logiciel) + promotion de l'année passée
        self.promotions[(1, 'M1')] = self.creer_promotion(1, 'M1', '2026-2027')
        self.promotions[(1, 'M2')] = self.creer_promotion(1, 'M2', '2026-2027')
        self.promotion_ancienne_ing3 = self.creer_promotion(1, 'ING3', '2025-2026')

        modules = [
            (1, 'ALGO', 'Algorithmique et structures de données'), (1, 'POO', 'Programmation orientée objet'),
            (1, 'BD', 'Bases de données'), (1, 'SE', 'Systèmes d’exploitation'),
            (1, 'RES', 'Réseaux informatiques'), (1, 'GLI', 'Génie logiciel'),
            (1, 'GRG', 'Théorie des graphes'), (1, 'COM', 'Compilation'),
            (2, 'TDD', 'Transmission de données'), (2, 'RMOB', 'Réseaux mobiles'),
            (2, 'ADMSYS', 'Administration systèmes'), (3, 'AP', 'Automates programmables'),
            (4, 'EN', 'Électronique numérique'), (5, 'SI', 'Sécurité industrielle'),
            (6, 'MA', 'Mécanique automobile'), (7, 'AN', 'Architecture navale'),
            (8, 'OU', 'Opérations unitaires'), (9, 'THER', 'Thermodynamique appliquée'),
            (9, 'TT', 'Transfert thermique'), (10, 'MS', 'Mécanique des solides'),
            (11, 'OPT', 'Optique physique'), (12, 'RDM', 'Résistance des matériaux'),
            (13, 'AN2', 'Analyse 2'), (13, 'AL1', 'Algèbre 1'), (13, 'PH1', 'Physique 1'),
        ]
        self.modules = {}
        for filiere_id, code, intitule in modules:
            m = Module.objects.create(filiere_id=filiere_id, code=code, intitule=intitule)
            self.modules[code] = m.id

        types = [
            ('COURS', 'Cours (polycopié)', 'PUBLIC'), ('FICHE_TD', 'Fiche de TD', 'PUBLIC'),
            ('ANNALE', 'Annales et corrigés', 'PUBLIC'), ('TP', 'Compte rendu de TP', 'FILIERE'),
            ('RAPPORT', 'Rapport de stage / mémoire', 'FILIERE'), ('EDT', 'Emploi du temps', 'PROMOTION'),
            ('RELEVE', 'Relevé de notes / attestation', 'RESTREINT'), ('FORMULAIRE', 'Formulaire administratif', 'PUBLIC'),
        ]
        self.types = {}
        for code, libelle, visibilite in types:
            t = TypeDocument.objects.create(code=code, libelle=libelle, visibilite_defaut=visibilite)
            self.types[code] = t.id

        self.extensions = {}
        extensions = [
            ('pdf', 'application/pdf'),
            ('docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'),
            ('pptx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.presentation'),
            ('xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
            ('png', 'image/png'), ('jpg', 'image/jpeg'),
        ]
        for code, mime in extensions:
            self.extensions[code] = Extension.objects.create(code=code, mime=mime).id

        regles = {
            'COURS': ['pdf', 'pptx', 'docx', 'jpg', 'png'], 'FICHE_TD': ['pdf', 'docx', 'jpg', 'png'],
            'ANNALE': ['pdf', 'jpg', 'png'], 'TP': ['pdf', 'docx', 'jpg', 'png'],
            'RAPPORT': ['pdf', 'docx'], 'EDT': ['pdf', 'xlsx'], 'RELEVE': ['pdf'],
            'FORMULAIRE': ['pdf', 'docx', 'jpg', 'png'],
        }
        for code_type, codes in regles.items():
            for code_ext in codes:
                RegleExtension.objects.create(type_document_id=self.types[code_type], extension_id=self.extensions[code_ext])

    def creer_promotion(self, filiere_id, niveau, annee):
        return Promotion.objects.create(
            filiere_id=filiere_id, niveau=niveau, annee_academique=annee,
            code=f'{Filiere.objects.get(id=filiere_id).code}-{niveau}-{annee[:4]}',
        ).id

    # ------------------------------------------------------------ comptes
    def charger_comptes(self):
        def utilisateur(prenom, nom, matricule, email, role, **extra):
            return Utilisateur.objects.create_user(
                matricule=matricule, email=email, password=MOT_DE_PASSE_DEMO,
                prenom=prenom, nom=nom, role=role,
                statut_compte=extra.pop('statut_compte', 'ACTIF'),
                filiere_id=extra.pop('filiere_id', None),
                promotion_id=extra.pop('promotion_id', None),
                departement_id=extra.pop('departement_id', None),
                date_inscription=extra.pop('date_inscription', jours(120)),
            )

        u = {}
        u['admin'] = utilisateur('Amélie', 'Mballa', 'ADM-0001', 'admin@enspd.cm', 'ADMINISTRATEUR')
        u['enseignant_git'] = utilisateur('Aline', 'Mbarga', 'ENS-0042', 'a.mbarga@enspd.cm', 'ENSEIGNANT', departement_id=1)
        u['enseignant_attente'] = utilisateur('Jean-Paul', 'Etoundi', 'ENS-0043', 'jp.etoundi@enspd.cm', 'ENSEIGNANT',
                                              departement_id=1, statut_compte='EN_ATTENTE_VALIDATION')
        u['moderateur_git'] = utilisateur('Serge', 'Nkengli', 'MOD-0017', 's.nkengli@enspd.cm', 'MODERATEUR',
                                          filiere_id=1, promotion_id=self.promotions[(1, 'ING3')])
        u['nadege'] = utilisateur('Nadège', 'Tchoumi', 'ENSPD-2023-0154', 'n.tchoumi@enspd.cm', 'ETUDIANT',
                                  filiere_id=1, promotion_id=self.promotions[(1, 'ING3')])
        u['franklin'] = utilisateur('Franklin', 'Owona', 'ENSPD-2023-0155', 'f.owona@enspd.cm', 'ETUDIANT',
                                    filiere_id=1, promotion_id=self.promotions[(1, 'ING3')])
        u['sandra'] = utilisateur('Sandra', 'Ngo Bassong', 'ENSPD-2024-0210', 's.ngobassong@enspd.cm', 'ETUDIANT',
                                  filiere_id=1, promotion_id=self.promotions[(1, 'ING2')])
        u['yannick'] = utilisateur('Yannick', 'Dissake', 'ENSPD-2024-0287', 'y.dissake@enspd.cm', 'ETUDIANT',
                                   filiere_id=2, promotion_id=self.promotions[(2, 'ING3')])
        u['patrick'] = utilisateur('Patrick', 'Etoundi', 'ENSPD-2023-0163', 'p.etoundi@enspd.cm', 'ETUDIANT',
                                   filiere_id=1, promotion_id=self.promotions[(1, 'ING3')], statut_compte='SUSPENDU')
        u['chantal'] = utilisateur('Chantal', 'Abena', 'ENSPD-2025-0311', 'c.abena@enspd.cm', 'ETUDIANT',
                                   filiere_id=13, promotion_id=self.promotions[(13, 'CP2')])
        u['blaise'] = utilisateur('Blaise', 'Kouam', 'ENSPD-2024-0298', 'b.kouam@enspd.cm', 'ETUDIANT',
                                  filiere_id=12, promotion_id=self.promotions[(12, 'ING2')])
        u['enseignant_ge'] = utilisateur('Paul', 'Njie', 'ENS-0044', 'p.njie@enspd.cm', 'ENSEIGNANT', departement_id=7)
        u['enseignant_gci'] = utilisateur('Clarisse', 'Fotso', 'ENS-0045', 'c.fotso@enspd.cm', 'ENSEIGNANT', departement_id=10)
        u['moderateur_gci'] = utilisateur('Estelle', 'Nana', 'MOD-0021', 'e.nana@enspd.cm', 'MODERATEUR',
                                          filiere_id=12, promotion_id=self.promotions[(12, 'ING2')])

        PerimetreModeration.objects.create(utilisateur=u['moderateur_git'], type_perimetre='DEPARTEMENT', departement_id=1, date_designation=jours(90))
        PerimetreModeration.objects.create(utilisateur=u['moderateur_gci'], type_perimetre='DEPARTEMENT', departement_id=10, date_designation=jours(60))

        Avertissement.objects.create(utilisateur=u['patrick'], auteur=u['moderateur_git'],
                                     motif='Contenus hors sujet déposés en plusieurs exemplaires dans la bannette', date=jours(20))
        Avertissement.objects.create(utilisateur=u['patrick'], auteur=u['moderateur_git'],
                                     motif='Relances abusives de documents déjà rejetés', date=jours(9))
        return u

    # ------------------------------------------------------------ documents
    def document(self, titre, description, code_type, filiere_id, promotion_id, module_code,
                 annee, visibilite, statut, auteur, origine, date_depot, date_publication=None,
                 motif_rejet=None, supprime=False):
        doc = Document.objects.create(
            titre=titre, description=description, type_document_id=self.types[code_type],
            filiere_id=filiere_id, promotion_id=promotion_id,
            module_id=self.modules.get(module_code), annee_academique=annee,
            visibilite=visibilite, statut=statut, auteur=auteur, origine=origine,
            date_depot=date_depot, date_publication=date_publication,
            motif_rejet=motif_rejet, supprime=supprime,
            date_suppression=jours(30) if supprime else None,
        )
        return doc

    def version(self, doc, numero, auteur, commentaire, nom_fichier, statut, date_depot):
        chemin, taille, empreinte = self.echantillon(nom_fichier)
        v = VersionDocument.objects.create(
            document=doc, numero_version=numero, auteur=auteur, commentaire=commentaire,
            taille_octets=taille, statut=statut, date_depot=date_depot, hash_sha256=empreinte,
        )
        VersionDocument.objects.filter(pk=v.pk).update(fichier=chemin, nom_original=nom_fichier)
        return v

    def charger_documents(self, u):
        pf = self.promotions

        d1 = self.document('Polycopié — Algorithmique avancée',
                           'Cours complet du module Algorithmique : complexité, arbres équilibrés, graphes et programmation dynamique, avec exercices d’application corrigés.',
                           'COURS', 1, pf[(1, 'ING3')], 'ALGO', '2026-2027', 'PUBLIC', 'VALIDE', u['enseignant_git'],
                           'IMPORT', jours(32), jours(32))
        v13 = self.version(d1, 1, u['enseignant_git'], 'Première version du polycopié.', 'cours_algorithmique.pdf', 'VALIDE', jours(32))
        self.version(d1, 2, u['enseignant_git'], 'Ajout des exercices d’application (chapitres 2 à 4).', 'cours_algorithmique.pdf', 'VALIDE', jours(18))
        v_actuelle1 = self.version(d1, 3, u['enseignant_git'], 'Correction de coquilles et ajout de la bibliographie.', 'cours_algorithmique.pdf', 'VALIDE', jours(6))
        d1.version_actuelle = v_actuelle1
        d1.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d1, version=v13, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(31))
        Validation.objects.create(document=d1, version=v_actuelle1, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(5))
        self.d1 = d1

        d2 = self.document('Annales — Théorie des graphes (2025-2026) et corrigés',
                           'Sujets d’examen des trois dernières sessions du module Théorie des graphes, accompagnés des corrigés détaillés.',
                           'ANNALE', 1, pf[(1, 'ING3')], 'GRG', '2025-2026', 'PUBLIC', 'VALIDE', u['enseignant_git'],
                           'IMPORT', jours(45), jours(44))
        v21 = self.version(d2, 1, u['enseignant_git'], 'Dépôt initial des annales.', 'annales_graphes.pdf', 'VALIDE', jours(45))
        d2.version_actuelle = v21
        d2.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d2, version=v21, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(44))
        self.d2 = d2

        d3 = self.document('Fiche TD 3 — SQL avancé (jointures et sous-requêtes)',
                           'Feuille d’exercices du module Bases de données : jointures externes, sous-requêtes corrélées et vues.',
                           'FICHE_TD', 1, pf[(1, 'ING3')], 'BD', '2026-2027', 'PUBLIC', 'VALIDE', u['enseignant_git'],
                           'IMPORT', jours(12), jours(12))
        v31 = self.version(d3, 1, u['enseignant_git'], 'Fiche de TD numéro 3.', 'fiche_td_sql.pdf', 'VALIDE', jours(12))
        d3.version_actuelle = v31
        d3.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d3, version=v31, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(12))
        self.d3 = d3

        d4 = self.document('Compte rendu TP 4 — Sockets TCP/IP',
                           'Compte rendu du TP 4 du module Réseaux informatiques : client et serveur TCP en Python, mesure des temps de latence.',
                           'TP', 1, pf[(1, 'ING3')], 'RES', '2026-2027', 'FILIERE', 'VALIDE', u['franklin'],
                           'IMPORT', jours(20), jours(19))
        v41 = self.version(d4, 1, u['franklin'], 'Compte rendu complet avec captures.', 'tp_sockets.pdf', 'VALIDE', jours(20))
        d4.version_actuelle = v41
        d4.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d4, version=v41, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(19))
        self.d4 = d4

        d5 = self.document('Rapport de stage — plateforme de suivi logistique',
                           'Rapport de stage de fin de cycle : conception d’une plateforme de suivi des livraisons pour un opérateur portuaire.',
                           'RAPPORT', 1, self.promotion_ancienne_ing3, None, '2025-2026', 'FILIERE', 'VALIDE', u['nadege'],
                           'IMPORT', jours(100), jours(100))
        v51 = self.version(d5, 1, u['nadege'], 'Version finale validée par l’encadreur.', 'rapport_stage.pdf', 'VALIDE', jours(100))
        d5.version_actuelle = v51
        d5.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d5, version=v51, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(99))

        d6 = self.document('Relevés de notes — Semestre 5 — ING3 Génie Logiciel',
                           'Relevés de notes officiels du semestre 5, année académique 2025-2026. Accès restreint à l’administration.',
                           'RELEVE', 1, self.promotion_ancienne_ing3, None, '2025-2026', 'RESTREINT', 'VALIDE', u['admin'],
                           'IMPORT', jours(60), jours(60))
        v61 = self.version(d6, 1, u['admin'], 'Publication par la scolarité.', 'releve_notes.pdf', 'VALIDE', jours(60))
        d6.version_actuelle = v61
        d6.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d6, version=v61, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(60))

        d7 = self.document('Emploi du temps — ING3 Génie Logiciel, semestre 6',
                           'Emploi du temps du semestre 6 avec les salles et les intervenants.',
                           'EDT', 1, pf[(1, 'ING3')], None, '2026-2027', 'PROMOTION', 'EN_ATTENTE', u['franklin'],
                           'IMPORT', heures(10))
        v71 = self.version(d7, 1, u['franklin'], 'Emploi du temps à jour après le changement de salle.', 'emploi_temps_ing3_gl.pdf', 'EN_ATTENTE', heures(10))
        d7.version_actuelle = v71
        d7.save(update_fields=['version_actuelle'])

        d8 = self.document('Polycopié — Compilation (brouillon)',
                           'Première moitié du cours de Compilation : analyse lexicale et syntaxique.',
                           'COURS', 1, pf[(1, 'ING3')], 'COM', '2026-2027', 'PUBLIC', 'EN_ATTENTE', u['nadege'],
                           'IMPORT', heures(26))
        v81 = self.version(d8, 1, u['nadege'], 'Brouillon partagé pour relecture par la promotion.', 'cours_compilation.pdf', 'EN_ATTENTE', heures(26))
        d8.version_actuelle = v81
        d8.save(update_fields=['version_actuelle'])

        d9 = self.document('Fiche TD — Réseaux mobiles (2G, 3G, 4G)',
                           'Feuille d’exercices sur l’évolution des générations de réseaux mobiles et le dimensionnement des cellules.',
                           'FICHE_TD', 2, pf[(2, 'ING3')], 'RMOB', '2026-2027', 'FILIERE', 'EN_ATTENTE', u['yannick'],
                           'IMPORT', heures(5))
        v91 = self.version(d9, 1, u['yannick'], 'Fiche transmise par l’assistant.', 'fiche_td_reseaux_mobiles.pdf', 'EN_ATTENTE', heures(5))
        d9.version_actuelle = v91
        d9.save(update_fields=['version_actuelle'])

        d10 = self.document('Cours — Systèmes d’exploitation (numérisation)',
                            'Chapitres 1 à 3 numérisés depuis le polycopié papier.',
                            'COURS', 1, pf[(1, 'ING2')], 'SE', '2026-2027', 'PUBLIC', 'REJETE', u['sandra'],
                            'SCAN', jours(5), motif_rejet='Numérisation illisible : merci de rescanner avec un éclairage uniforme et sans ombre portée.')
        v101 = self.version(d10, 1, u['sandra'], 'Photos prises en salle de cours.', 'scan_cours_flou.png', 'REJETE', jours(5))
        d10.version_actuelle = v101
        d10.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d10, version=v101, moderateur=u['moderateur_git'], decision='REJETE',
                                  motif=d10.motif_rejet, date_decision=jours(4))

        d11 = self.document('Annales — Compilation 2024',
                            'Sujet de la session 2024.',
                            'ANNALE', 1, pf[(1, 'ING3')], 'COM', '2024-2025', 'PUBLIC', 'REJETE', u['nadege'],
                            'IMPORT', jours(8), motif_rejet='Document déjà disponible en version officielle dans le dépôt du module.')
        v111 = self.version(d11, 1, u['nadege'], 'Sujet récupéré auprès d’un ancien.', 'cours_compilation.pdf', 'REJETE', jours(8))
        d11.version_actuelle = v111
        d11.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d11, version=v111, moderateur=u['moderateur_git'], decision='REJETE',
                                  motif=d11.motif_rejet, date_decision=jours(7))

        # ---- Autres départements
        d12 = self.document('Formulaire — Demande de stage académique',
                            'Formulaire officiel à compléter pour toute demande de stage académique, à déposer ensuite à la scolarité.',
                            'FORMULAIRE', 12, None, None, '2026-2027', 'PUBLIC', 'VALIDE', u['admin'],
                            'IMPORT', jours(40), jours(40))
        v121 = self.version(d12, 1, u['admin'], 'Formulaire à jour 2026-2027.', 'formulaire_stage.pdf', 'VALIDE', jours(40))
        d12.version_actuelle = v121
        d12.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d12, version=v121, moderateur=u['moderateur_gci'], decision='VALIDE', date_decision=jours(40))

        d13 = self.document('Cours — Résistance des matériaux',
                            'Support de cours du module RDM : traction, flexion, torsion, avec exercices résolus.',
                            'COURS', 12, pf[(12, 'ING2')], 'RDM', '2026-2027', 'DEPARTEMENT', 'VALIDE', u['enseignant_gci'],
                            'IMPORT', jours(25), jours(25))
        v131 = self.version(d13, 1, u['enseignant_gci'], 'Support complet du semestre.', 'cours_rdm.pdf', 'VALIDE', jours(25))
        d13.version_actuelle = v131
        d13.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d13, version=v131, moderateur=u['moderateur_gci'], decision='VALIDE', date_decision=jours(24))

        d14 = self.document('Cours — Transmission de données (chapitres 1 à 5)',
                            'Codage, liaison série, protocoles et détection d’erreurs.',
                            'COURS', 2, pf[(2, 'ING3')], 'TDD', '2026-2027', 'FILIERE', 'VALIDE', u['enseignant_git'],
                            'IMPORT', jours(30), jours(30))
        v141 = self.version(d14, 1, u['enseignant_git'], 'Cours à jour.', 'cours_transmission.pdf', 'VALIDE', jours(30))
        d14.version_actuelle = v141
        d14.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d14, version=v141, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(29))

        d15 = self.document('Cours — Analyse 2 (tronc commun)',
                            'Suites numériques, séries et intégrales pour les classes préparatoires intégrées.',
                            'COURS', 13, pf[(13, 'CP2')], 'AN2', '2026-2027', 'PUBLIC', 'VALIDE', u['enseignant_git'],
                            'IMPORT', jours(35), jours(35))
        v151 = self.version(d15, 1, u['enseignant_git'], 'Cours du semestre 4.', 'cours_analyse2.pdf', 'VALIDE', jours(35))
        d15.version_actuelle = v151
        d15.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d15, version=v151, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(34))

        d16 = self.document('Emploi du temps — CP2, semestre 4',
                            'Emploi du temps des classes préparatoires 2e année.',
                            'EDT', 13, pf[(13, 'CP2')], None, '2026-2027', 'PROMOTION', 'VALIDE', u['admin'],
                            'IMPORT', jours(14), jours(14))
        v161 = self.version(d16, 1, u['admin'], 'Version à jour des salles.', 'emploi_temps_cp2.pdf', 'VALIDE', jours(14))
        d16.version_actuelle = v161
        d16.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d16, version=v161, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(14))

        d17 = self.document('Cours — Thermodynamique appliquée',
                            'Premier et second principe, machines thermiques et cycles.',
                            'COURS', 9, pf[(9, 'ING3')], 'THER', '2026-2027', 'FILIERE', 'VALIDE', u['enseignant_ge'],
                            'IMPORT', jours(22), jours(22))
        v171 = self.version(d17, 1, u['enseignant_ge'], 'Support du module.', 'thermodynamique.pdf', 'VALIDE', jours(22))
        d17.version_actuelle = v171
        d17.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d17, version=v171, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(21))

        d18 = self.document('Cours — Électronique numérique',
                            'Logique combinatoire et séquentielle, synthèse de circuits.',
                            'COURS', 4, pf[(4, 'ING2')], 'EN', '2026-2027', 'FILIERE', 'VALIDE', u['enseignant_ge'],
                            'IMPORT', jours(28), jours(28))
        v181 = self.version(d18, 1, u['enseignant_ge'], 'Cours complet.', 'cours_electronique.pdf', 'VALIDE', jours(28))
        d18.version_actuelle = v181
        d18.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d18, version=v181, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(27))

        d19 = self.document('Mémoire — Gestion des déchets plastiques à Douala',
                            'Mémoire de fin de cycle sur le traitement des déchets plastiques : état des lieux et proposition de filière de recyclage.',
                            'RAPPORT', 8, pf[(8, 'ING3')], None, '2025-2026', 'FILIERE', 'VALIDE', u['admin'],
                            'IMPORT', jours(90), jours(90))
        v191 = self.version(d19, 1, u['admin'], 'Dépôt partagé par l’administration à titre d’exemple.', 'memoire_dechets.pdf', 'VALIDE', jours(90))
        d19.version_actuelle = v191
        d19.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d19, version=v191, moderateur=u['moderateur_gci'], decision='VALIDE', date_decision=jours(89))

        d20 = self.document('Emploi du temps — ING2 Génie Logiciel, semestre 4 (2025-2026)',
                            'Emploi du temps de l’année académique passée, conservé en archive.',
                            'EDT', 1, pf[(1, 'ING2')], None, '2025-2026', 'PROMOTION', 'ARCHIVE', u['admin'],
                            'IMPORT', jours(210), jours(210))
        v201 = self.version(d20, 1, u['admin'], 'Archivé après la fin de l’année académique.', 'emploi_temps_cp2.pdf', 'VALIDE', jours(210))
        d20.version_actuelle = v201
        d20.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d20, version=v201, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(210))

        d21 = self.document('Cours — Théorie des graphes (édition 2024-2025)',
                            'Ancienne édition du cours, remplacée par l’édition 2026-2027.',
                            'COURS', 1, pf[(1, 'ING3')], 'GRG', '2024-2025', 'PUBLIC', 'ARCHIVE', u['enseignant_git'],
                            'IMPORT', jours(300), jours(300))
        v211 = self.version(d21, 1, u['enseignant_git'], 'Ancienne édition archivée.', 'annales_graphes.pdf', 'VALIDE', jours(300))
        d21.version_actuelle = v211
        d21.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d21, version=v211, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(300))

        d22 = self.document('Procédure — Port du casque en atelier',
                            'Procédure de sécurité industrielle applicable aux ateliers et laboratoires.',
                            'FORMULAIRE', 5, None, None, '2026-2027', 'DEPARTEMENT', 'VALIDE', u['admin'],
                            'IMPORT', jours(15), jours(15))
        v221 = self.version(d22, 1, u['admin'], 'Procédure à jour.', 'procedure_qhse.pdf', 'VALIDE', jours(15))
        d22.version_actuelle = v221
        d22.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d22, version=v221, moderateur=u['moderateur_gci'], decision='VALIDE', date_decision=jours(15))

        d23 = self.document('Compte rendu TP 2 — Automates programmables',
                            'Programmation d’un automate pour le pilotage d’un feu tricolore.',
                            'TP', 3, pf[(3, 'ING2')], 'AP', '2026-2027', 'FILIERE', 'VALIDE', u['moderateur_git'],
                            'IMPORT', jours(18), jours(18))
        v231 = self.version(d23, 1, u['moderateur_git'], 'Compte rendu validé par l’encadreur.', 'tp_automates.pdf', 'VALIDE', jours(18))
        d23.version_actuelle = v231
        d23.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d23, version=v231, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(17))

        d24 = self.document('Support — Architecture navale (initiation)',
                            'Notions de base : flottabilité, stabilité et structure de la coque.',
                            'COURS', 7, pf[(7, 'ING3')], 'AN', '2026-2027', 'PUBLIC', 'VALIDE', u['admin'],
                            'IMPORT', jours(18), jours(18))
        v241 = self.version(d24, 1, u['admin'], 'Support d’introduction.', 'architecture_navale.pdf', 'VALIDE', jours(18))
        d24.version_actuelle = v241
        d24.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d24, version=v241, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(17))

        d25 = self.document('Document de test — à supprimer',
                            'Déposé par erreur, sans intérêt pour la plateforme.',
                            'FICHE_TD', 1, pf[(1, 'ING3')], None, '2026-2027', 'PUBLIC', 'VALIDE', u['franklin'],
                            'IMPORT', jours(3), jours(3))
        v251 = self.version(d25, 1, u['franklin'], 'Dépôt de test.', 'fiche_td_sql.pdf', 'VALIDE', jours(3))
        d25.version_actuelle = v251
        d25.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d25, version=v251, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(3))
        self.d25 = d25

        d26 = self.document('Cours — Mécanique des solides',
                            'Cinématique et dynamique du solide rigide.',
                            'COURS', 10, pf[(10, 'ING2')], 'MS', '2026-2027', 'DEPARTEMENT', 'VALIDE', u['enseignant_gci'],
                            'IMPORT', jours(26), jours(26))
        v261 = self.version(d26, 1, u['enseignant_gci'], 'Support du semestre.', 'cours_mecanique_solides.pdf', 'VALIDE', jours(26))
        d26.version_actuelle = v261
        d26.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d26, version=v261, moderateur=u['moderateur_gci'], decision='VALIDE', date_decision=jours(25))

        d27 = self.document('Ancienne affiche — Semaine de l’industrie 2025',
                            'Affiche de l’édition passée.',
                            'COURS', 10, None, None, '2025-2026', 'PUBLIC', 'VALIDE', u['moderateur_git'],
                            'IMPORT', jours(120), jours(120), supprime=True)
        v271 = self.version(d27, 1, u['moderateur_git'], 'Affiche de la semaine de l’industrie.', 'architecture_navale.pdf', 'VALIDE', jours(120))
        d27.version_actuelle = v271
        d27.save(update_fields=['version_actuelle'])
        Validation.objects.create(document=d27, version=v271, moderateur=u['moderateur_git'], decision='VALIDE', date_decision=jours(120))
        self.d27 = d27

    # ------------------------------------------------------------ contenus sociaux
    def charger_contenus(self, u):
        pf = self.promotions
        Commentaire.objects.create(document=self.d1, auteur=u['nadege'],
                                   contenu='Le chapitre 5 sera-t-il mis à jour avec les exemples du TD ?', date=jours(3))
        Commentaire.objects.create(document=self.d1, auteur=u['enseignant_git'],
                                   contenu='Oui, la mise à jour arrive avec la prochaine version du polycopié.', date=jours(2))
        Commentaire.objects.create(document=self.d2, auteur=u['yannick'],
                                   contenu='Merci, les corrigés détaillés sont très utiles pour la révision.', date=jours(20))
        Commentaire.objects.create(document=self.d3, auteur=u['sandra'],
                                   contenu='Il semble y avoir une erreur dans l’exercice 2.b (la jointure externe).', date=jours(10))
        Commentaire.objects.create(document=self.d4, auteur=u['moderateur_git'],
                                   contenu='Bien structuré ; pensez à numéroter les figures.', date=jours(18))
        Commentaire.objects.create(document=self.d1, auteur=u['patrick'],
                                   contenu='Polycopiés imprimés à prix étudiant, contactez-moi en privé (hors plateforme).',
                                   statut_moderation='REJETE', date=jours(4))
        Commentaire.objects.create(document=Document.objects.get(titre__startswith='Cours — Analyse 2'), auteur=u['chantal'],
                                   contenu='La démonstration de la série harmonique est très claire, merci !', date=jours(12))

        Signalement.objects.create(cible_type='COMMENTAIRE', cible_id=6, signaleur=u['nadege'],
                                   motif='Publicité et démarchage hors plateforme', statut='EN_ATTENTE', date=jours(2))

        Annonce.objects.create(auteur=u['moderateur_git'],
                               titre='Réunion des délégués — préparation des examens',
                               contenu='Les délégués des filières GIT sont invités à la réunion de préparation du calendrier d’examens, vendredi à 15 h, amphi B.',
                               type_cible='DEPARTEMENT', id_cible=1, date_publication=jours(10))
        Annonce.objects.create(auteur=u['admin'],
                               titre='Lancement officiel de la plateforme GED ENSPD',
                               contenu='La plateforme de gestion électronique des documents est ouverte pour toutes les filières et toutes les promotions. Créez votre compte, explorez les documents de votre département et invitez vos camarades.',
                               type_cible='ECOLE', id_cible=None, date_publication=jours(1))
        Annonce.objects.create(auteur=u['enseignant_git'],
                               titre='Changement de salle — Bases de données',
                               contenu='Le cours de jeudi du module Bases de données aura lieu en salle L2 au lieu de L1.',
                               type_cible='PROMOTION', id_cible=pf[(1, 'ING3')], date_publication=jours(3))
        Annonce.objects.create(auteur=u['moderateur_git'],
                               titre='Collecte des fiches de TD — Génie Logiciel',
                               contenu='Les fiches de TD des modules du semestre 6 peuvent désormais être déposées sur la plateforme ; elles seront validées sous 48 h.',
                               type_cible='FILIERE', id_cible=1, date_publication=jours(6))
        Annonce.objects.create(auteur=u['admin'],
                               titre='Maintenance mensuelle de la plateforme',
                               contenu='Un entretien technique est prévu samedi de 6 h à 8 h : le service sera momentanément indisponible.',
                               type_cible='ECOLE', id_cible=None, date_publication=jours(25))

        notifications = [
            (u['nadege'], 'DEPOT_VALIDE', 'Dépôt validé', 'Votre document « Rapport de stage — plateforme de suivi logistique » a été validé et publié.', '/documents/5', True, jours(99)),
            (u['nadege'], 'DEPOT_REJETE', 'Dépôt rejeté', '« Annales — Compilation 2024 » a été rejeté : document déjà disponible en version officielle dans le dépôt du module.', '/documents/11', False, jours(7)),
            (u['nadege'], 'NOUVEAU_DOCUMENT', 'Nouveau document dans votre filière', '« Fiche TD 3 — SQL avancé (jointures et sous-requêtes) » a été publié pour Génie Logiciel.', '/documents/3', False, jours(12)),
            (u['nadege'], 'ANNONCE', 'Annonce — Lancement officiel de la plateforme GED ENSPD', 'La plateforme de gestion électronique des documents est ouverte pour toutes les filières et toutes les promotions…', '/notifications', False, jours(1)),
            (u['nadege'], 'ANNONCE', 'Annonce — Collecte des fiches de TD — Génie Logiciel', 'Les fiches de TD des modules du semestre 6 peuvent désormais être déposées sur la plateforme…', '/notifications', False, jours(6)),
            (u['nadege'], 'NOUVEAU_DOCUMENT', 'Nouveau document — Cours — Analyse 2 (tronc commun)', 'Un nouveau cours a été publié et est accessible à toute l’école.', '/documents/15', True, jours(34)),
            (u['franklin'], 'DEPOT_VALIDE', 'Dépôt validé', 'Votre compte rendu « Compte rendu TP 4 — Sockets TCP/IP » a été validé et publié.', '/documents/4', True, jours(19)),
            (u['moderateur_git'], 'RELANCE_MODERATEUR', 'Relance — documents en attente', 'Plusieurs dépôts attendent votre examen depuis plus de 48 heures dans votre périmètre.', '/moderation/documents', False, heures(3)),
            (u['patrick'], 'AVERTISSEMENT', 'Avertissement reçu', 'Vous avez reçu un avertissement : contenus hors sujet déposés en plusieurs exemplaires.', '/notifications', False, jours(15)),
            (u['yannick'], 'NOUVEAU_DOCUMENT', 'Nouveau document dans votre filière', '« Cours — Transmission de données (chapitres 1 à 5) » a été publié pour Réseaux et Télécommunications.', '/documents/14', True, jours(29)),
        ]
        for dest, type_notif, titre, contenu, lien, lu, date in notifications:
            Notification.objects.create(utilisateur=dest, type=type_notif, titre=titre, contenu=contenu, lien=lien, lu=lu, date=date)

        RequeteModeration.objects.create(type='SUPPRESSION_DOCUMENT', cible_id=self.d25.id, emetteur=u['moderateur_git'],
                                         motif='Document de test déposé par erreur, sans intérêt pour la plateforme.',
                                         statut='EN_ATTENTE', date=jours(2))
        RequeteModeration.objects.create(type='SUPPRESSION_COMPTE', cible_id=u['patrick'].id, emetteur=u['moderateur_gci'],
                                         motif='Avertissements répétés et contenus hors sujet ; compte déjà suspendu.',
                                         statut='EN_ATTENTE', date=heures(20))
        RequeteModeration.objects.create(type='SUPPRESSION_DOCUMENT', cible_id=self.d27.id, emetteur=u['moderateur_git'],
                                         motif='Affiche obsolète de l’édition passée, sans valeur d’archive.',
                                         statut='TRAITEE', decision_admin='ACCEPTA', decision_motif='Suppression effectuée et vérifiée.',
                                         traitee_par=u['admin'], date=jours(31))

        journal = [
            (u['admin'], 'CREATION_COMPTE', 'UTILISATEUR', u['blaise'].id, 'Création du compte étudiant de Blaise Kouam.', jours(70)),
            (u['admin'], 'DESIGNATION_MODERATEUR', 'UTILISATEUR', u['moderateur_git'].id, 'Désignation de Serge Nkengli comme modérateur (périmètre : département GIT).', jours(90)),
            (u['admin'], 'DESIGNATION_MODERATEUR', 'UTILISATEUR', u['moderateur_gci'].id, 'Désignation de Estelle Nana comme modérateur (périmètre : département GCI).', jours(60)),
            (u['admin'], 'DEPOT_DOCUMENT', 'DOCUMENT', 6, 'Dépôt du document « Relevés de notes — Semestre 5 ».', jours(60)),
            (u['moderateur_git'], 'CONNEXION', 'SESSION', None, 'Connexion réussie.', jours(10)),
            (u['nadege'], 'CONNEXION', 'SESSION', None, 'Connexion réussie.', jours(12)),
            (u['moderateur_git'], 'ANNONCE', 'ANNONCE', 1, 'Publication de l’annonce « Réunion des délégués ».', jours(10)),
            (u['franklin'], 'DEPOT_DOCUMENT', 'DOCUMENT', 4, 'Dépôt du document « Compte rendu TP 4 — Sockets TCP/IP ».', jours(20)),
            (u['moderateur_git'], 'VALIDATION', 'DOCUMENT', 4, 'Validation du document « Compte rendu TP 4 ».', jours(19)),
            (u['moderateur_git'], 'REJET', 'DOCUMENT', 10, 'Rejet du document « Cours — Systèmes d’exploitation (numérisation) » : numérisation illisible.', jours(4)),
            (u['moderateur_git'], 'REJET', 'DOCUMENT', 11, 'Rejet du document « Annales — Compilation 2024 » : doublon officiel.', jours(7)),
            (u['moderateur_git'], 'AVERTISSEMENT', 'UTILISATEUR', u['patrick'].id, 'Avertissement : relances abusives de documents déjà rejetés.', jours(9)),
            (u['moderateur_git'], 'SUSPENSION', 'UTILISATEUR', u['patrick'].id, 'Suspension du compte après 2 avertissements.', jours(9)),
            (u['nadege'], 'TELECHARGEMENT', 'DOCUMENT', 2, 'Téléchargement de « Annales — Théorie des graphes ».', jours(21)),
            (u['blaise'], 'TELECHARGEMENT', 'DOCUMENT', 13, 'Téléchargement de « Cours — Résistance des matériaux ».', jours(24)),
            (u['enseignant_git'], 'NOUVELLE_VERSION', 'DOCUMENT', 1, 'Version 3 du « Polycopié — Algorithmique avancée ».', jours(6)),
            (u['moderateur_git'], 'ARCHIVAGE', 'DOCUMENT', 20, 'Archivage de l’emploi du temps de l’année passée.', jours(30)),
            (u['admin'], 'REQUETE_TRAITEE', 'REQUETE', 3, 'Requête de suppression de document acceptée.', jours(30)),
            (u['admin'], 'SUPPRESSION_DOCUMENT', 'DOCUMENT', 27, 'Suppression de « Ancienne affiche — Semaine de l’industrie 2025 ».', jours(30)),
            (u['moderateur_git'], 'REQUETE_EMISE', 'REQUETE', 1, 'Suggestion de suppression du document « Document de test ».', jours(2)),
            (u['nadege'], 'SIGNALEMENT', 'COMMENTAIRE', 6, 'Signalement d’un commentaire : publicité et démarchage.', jours(2)),
            (u['enseignant_attente'], 'CONNEXION', 'SESSION', None, 'Tentative de connexion : compte en attente de validation.', jours(5)),
            (u['admin'], 'ANNONCE', 'ANNONCE', 2, 'Publication de l’annonce « Lancement officiel de la plateforme GED ENSPD ».', jours(1)),
        ]
        for auteur, action, cible_type, cible_id, details, date in journal:
            JournalActivite.objects.create(utilisateur=auteur, action=action, cible_type=cible_type,
                                           cible_id=cible_id, details=details, date=date)

    def indexer_recherche(self):
        for doc in Document.objects.select_related('filiere', 'module', 'type_document', 'auteur'):
            doc.recomputer_texte_recherche()
            doc.save(update_fields=['texte_recherche'])
