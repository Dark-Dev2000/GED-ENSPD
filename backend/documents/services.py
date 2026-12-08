"""Logique métier documentaire : visibilité, droits, filtrage, sérialisation.

Transposition 1:1 des règles du cahier des charges et du serveur simulé du
front (src/api/mock/helpers.js) — mêmes décisions, mêmes messages.
"""
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied

from comptes.models import PerimetreModeration, ROLE_ADMINISTRATEUR, ROLE_ENSEIGNANT, ROLE_MODERATEUR
from core.utils import extrait, normaliser, NIVEAUX_ORDRE
from documents.models import Commentaire, Document, Validation, VersionDocument

# ------------------------------------------------------------------ helpers


def departement_du_doc(doc):
    """Département d'indexation d'un document (via sa filière) — None = tronc commun."""
    filiere = doc.filiere
    return filiere.departement_id if filiere else None


def departement_utilisateur(u):
    if u.departement_id is not None:
        return u.departement_id
    return u.filiere.departement_id if u.filiere else None


def perimetres_de(u):
    return list(PerimetreModeration.objects.filter(utilisateur=u))


def q_perimetre(perimetres):
    """Q-objet : documents appartenant au périmètre de modération."""
    q = Q()
    for p in perimetres:
        if p.type_perimetre == PerimetreModeration.TYPE_DEPARTEMENT:
            q |= Q(filiere__departement_id=p.departement_id)
        elif p.type_perimetre == PerimetreModeration.TYPE_FILIERE:
            q |= Q(filiere_id=p.filiere_id)
        elif p.type_perimetre == PerimetreModeration.TYPE_TRONC_COMMUN:
            q |= Q(filiere__departement_id=None)
    return q


def perimetre_contient(perimetres, doc):
    for p in perimetres:
        if p.type_perimetre == PerimetreModeration.TYPE_DEPARTEMENT and departement_du_doc(doc) == p.departement_id:
            return True
        if p.type_perimetre == PerimetreModeration.TYPE_FILIERE and doc.filiere_id == p.filiere_id:
            return True
        if p.type_perimetre == PerimetreModeration.TYPE_TRONC_COMMUN and departement_du_doc(doc) is None:
            return True
    return False


def mod_du_perimetre(u, doc):
    return u.role == ROLE_MODERATEUR and perimetre_contient(perimetres_de(u), doc)


# ------------------------------------------------------------------ visibilité


def peut_voir_doc(doc, u):
    """Règle de visibilité (cf. diagramme de classes du cahier des charges)."""
    if not doc or u is None:
        return False
    if doc.supprime:
        return u.role == ROLE_ADMINISTRATEUR
    if u.role == ROLE_ADMINISTRATEUR:
        return True
    if doc.auteur_id == u.id:
        return True
    if doc.statut not in (Document.STATUT_VALIDE, Document.STATUT_ARCHIVE):
        return False
    if doc.visibilite == 'RESTREINT':
        return False
    if u.role == ROLE_ENSEIGNANT:
        return True
    dept_utilisateur = departement_utilisateur(u)
    if doc.visibilite == 'PUBLIC':
        return True
    if doc.visibilite == 'DEPARTEMENT':
        return dept_utilisateur is not None and dept_utilisateur == departement_du_doc(doc)
    if doc.visibilite == 'FILIERE':
        return u.filiere_id is not None and u.filiere_id == doc.filiere_id
    if doc.visibilite == 'PROMOTION':
        return u.promotion_id is not None and u.promotion_id == doc.promotion_id
    return False


def peut_telecharger_doc(doc, u):
    if not peut_voir_doc(doc, u):
        return False
    if doc.auteur_id == u.id:
        return True
    if doc.statut in (Document.STATUT_VALIDE, Document.STATUT_ARCHIVE):
        if doc.visibilite != 'RESTREINT':
            return True
        return u.role == ROLE_ADMINISTRATEUR
    # Dépôt en attente : accessible aux modérateurs du périmètre pour l'examen.
    if doc.statut == Document.STATUT_EN_ATTENTE and u.role == ROLE_MODERATEUR:
        return perimetre_contient(perimetres_de(u), doc)
    return False


# ------------------------------------------------------------------ sérialisation


def serialiser_version(v, doc=None):
    return {
        'id': v.id,
        'documentId': v.document_id,
        'numeroVersion': v.numero_version,
        'actif': bool(doc and doc.version_actuelle_id == v.id),
        'auteur': {'id': v.auteur_id, 'nomComplet': v.auteur.nom_complet} if v.auteur_id else None,
        'commentaire': v.commentaire,
        'tailleOctets': v.taille_octets,
        'statut': v.statut,
        'dateDepot': v.date_depot,
        'hashSha256': v.hash_sha256,
        'typeFichier': v.type_fichier,
    }


def serialiser_document(doc, u):
    version_actuelle = doc.version_actuelle
    est_auteur = bool(u and doc.auteur_id == u.id)
    est_admin = bool(u and u.role == ROLE_ADMINISTRATEUR)
    mod_perimetre = mod_du_perimetre(u, doc) if u else False
    nb_commentaires = Commentaire.objects.filter(document=doc, statut_moderation='VALIDE').count()
    nb_versions = doc.versions.count()
    return {
        'id': doc.id,
        'titre': doc.titre,
        'description': doc.description,
        'anneeAcademique': doc.annee_academique,
        'visibilite': doc.visibilite,
        'statut': doc.statut,
        'origine': doc.origine,
        'motifRejet': doc.motif_rejet,
        'supprime': doc.supprime,
        'dateDepot': doc.date_depot,
        'datePublication': doc.date_publication,
        'dateSuppression': doc.date_suppression,
        'type': {
            'id': doc.type_document.id, 'code': doc.type_document.code,
            'libelle': doc.type_document.libelle, 'visibiliteDefaut': doc.type_document.visibilite_defaut,
        } if doc.type_document else None,
        'departementId': departement_du_doc(doc),
        'filiere': {'id': doc.filiere.id, 'code': doc.filiere.code, 'nom': doc.filiere.nom} if doc.filiere else None,
        'promotion': (
            {'id': doc.promotion.id, 'code': doc.promotion.code, 'niveau': doc.promotion.niveau,
             'anneeAcademique': doc.promotion.annee_academique}
            if doc.promotion else None
        ),
        'module': (
            {'id': doc.module.id, 'code': doc.module.code, 'intitule': doc.module.intitule}
            if doc.module else None
        ),
        'auteur': {
            'id': doc.auteur.id, 'nomComplet': doc.auteur.nom_complet,
            'matricule': doc.auteur.matricule, 'role': doc.auteur.role,
        } if doc.auteur_id else None,
        'nbVersions': nb_versions,
        'nbCommentaires': nb_commentaires,
        'versionActuelle': {
            'id': version_actuelle.id,
            'numeroVersion': version_actuelle.numero_version,
            'dateDepot': version_actuelle.date_depot,
            'tailleOctets': version_actuelle.taille_octets,
            'commentaire': version_actuelle.commentaire,
        } if version_actuelle else None,
        'droits': {
            'telecharger': peut_telecharger_doc(doc, u) if u else False,
            'modifier': est_admin or est_auteur,
            'restaurer': (est_auteur or mod_perimetre or est_admin) and nb_versions > 1 and not doc.supprime,
            'nouvelleVersion': est_auteur and not doc.supprime and doc.statut in ('VALIDE', 'REJETE', 'EN_ATTENTE'),
            'archiver': est_admin and not doc.supprime and doc.statut == Document.STATUT_VALIDE,
            'desarchiver': est_admin and not doc.supprime and doc.statut == Document.STATUT_ARCHIVE,
            'supprimer': est_admin and not doc.supprime,
            'restaurerCorbeille': est_admin and doc.supprime,
            'signaler': bool(u) and not est_auteur and not doc.supprime,
        },
    }


# ------------------------------------------------------------------ filtrage


def filtrer_documents(u, params):
    """Portée (scope) + filtres de la liste /documents/ — identique au mock."""
    portee = params.get('scope') or 'tous'
    qs = Document.objects.select_related('filiere', 'promotion', 'module', 'type_document', 'auteur', 'version_actuelle')

    if portee == 'mes':
        qs = qs.filter(supprime=False, auteur=u)
    elif portee == 'bannette':
        if u.role != ROLE_MODERATEUR:
            raise PermissionDenied('La bannette de validation est réservée aux modérateurs.')
        qs = qs.filter(supprime=False).exclude(auteur=u).exclude(visibilite='RESTREINT').filter(q_perimetre(perimetres_de(u)))
    elif portee == 'admin':
        if u.role != ROLE_ADMINISTRATEUR:
            raise PermissionDenied('Accès réservé à l’administration.')
    elif portee == 'pourvous':
        qs = qs.filter(supprime=False, statut=Document.STATUT_VALIDE).filter(
            Q(filiere_id=u.filiere_id) | Q(promotion_id=u.promotion_id)
        )
    else:
        qs = qs.filter(supprime=False, statut__in=[Document.STATUT_VALIDE, Document.STATUT_ARCHIVE])

    if params.get('statut'):
        qs = qs.filter(statut=params['statut'])
    if params.get('type'):
        qs = qs.filter(type_document_id=int(params['type']))
    if params.get('departement'):
        if params['departement'] == 'TC':
            qs = qs.filter(filiere__departement_id=None)
        else:
            qs = qs.filter(filiere__departement_id=int(params['departement']))
    if params.get('filiere'):
        qs = qs.filter(filiere_id=int(params['filiere']))
    if params.get('promotion'):
        qs = qs.filter(promotion_id=int(params['promotion']))
    if params.get('module'):
        qs = qs.filter(module_id=int(params['module']))
    if params.get('annee'):
        qs = qs.filter(annee_academique=params['annee'])
    if params.get('auteur'):
        qs = qs.filter(auteur_id=int(params['auteur']))

    liste = list(qs)

    # Visibilité individuelle (les scopes mes/admin/bannette la contournent).
    if portee in ('tous', 'pourvous'):
        liste = [d for d in liste if peut_voir_doc(d, u)]

    # Recherche : tous les mots doivent figurer dans l'index textuel normalisé.
    mots = None
    if params.get('q'):
        mots = [m for m in normaliser(params['q']).split(' ') if m]
        liste = [d for d in liste if all(m in d.texte_recherche for m in mots)]

    return _trier(liste, params, mots)


def _trier(liste, params, mots=None):
    tri = params.get('tri') or ('pertinence' if mots else 'date')
    if tri == 'pertinence' and mots:
        def score(d):
            total = 0
            titre = normaliser(d.titre)
            desc = normaliser(d.description)
            reste = normaliser(' '.join(filter(None, [
                d.type_document.libelle if d.type_document else '',
                d.module.intitule if d.module else '',
                d.auteur.nom_complet if d.auteur_id else '',
                d.annee_academique,
            ])))
            for m in mots:
                if m in titre:
                    total += 5
                if m in desc:
                    total += 2
                if m in reste:
                    total += 1
            return total

        liste.sort(key=lambda d: (-score(d), d.date_depot), )
    elif tri == 'titre':
        import unicodedata
        liste.sort(key=lambda d: unicodedata.normalize('NFD', d.titre))
    elif tri == 'date_asc':
        liste.sort(key=lambda d: d.date_depot)
    else:
        liste.sort(key=lambda d: d.date_depot, reverse=True)
    return liste


# ------------------------------------------------------------------ notifications


def destinataires_cible(type_cible, id_cible, exclusion_id=None):
    from comptes.models import Utilisateur, STATUT_ACTIF
    qs = Utilisateur.objects.filter(statut_compte=STATUT_ACTIF).exclude(id=exclusion_id)
    if type_cible == 'ECOLE':
        return qs
    if type_cible == 'DEPARTEMENT':
        ids = [u.id for u in qs if departement_utilisateur(u) == int(id_cible)]
        return Utilisateur.objects.filter(id__in=ids)
    if type_cible == 'FILIERE':
        return qs.filter(filiere_id=int(id_cible))
    if type_cible == 'PROMOTION':
        return qs.filter(promotion_id=int(id_cible))
    return Utilisateur.objects.none()


def notifier_audience_publication(doc, auteur_id):
    from core.services import notifier
    if doc.visibilite == 'RESTREINT':
        return
    titre_court = extrait(doc.titre, 80)
    lien = f'/documents/{doc.id}'
    if doc.visibilite == 'PUBLIC':
        audience = destinataires_cible('ECOLE', None, auteur_id)
    else:
        cible = doc.filiere_id if doc.visibilite == 'FILIERE' else (
            doc.promotion_id if doc.visibilite == 'PROMOTION' else departement_du_doc(doc)
        )
        audience = destinataires_cible(doc.visibilite, cible, auteur_id)
    for x in audience:
        notifier(
            x.id, 'NOUVEAU_DOCUMENT', 'Nouveau document',
            f'« {titre_court} » a été publié et vous est accessible.', lien,
        )


def notifier_moderateurs_perimetre(doc, hors_utilisateur=None):
    from comptes.models import Utilisateur, STATUT_ACTIF
    from core.services import notifier
    moderateurs = Utilisateur.objects.filter(role=ROLE_MODERATEUR, statut_compte=STATUT_ACTIF)
    for m in moderateurs:
        if m.id == hors_utilisateur:
            continue
        if perimetre_contient(perimetres_de(m), doc):
            notifier(
                m.id, 'DEPOT_A_EXAMINER', 'Dépôt à examiner',
                f'« {extrait(doc.titre, 80)} » attend une décision de validation.',
                '/moderation/documents',
            )


# ------------------------------------------------------------------ validations d'entrée


def extensions_autorisees(type_id):
    from referentiels.models import RegleExtension
    return [
        r.extension.code for r in RegleExtension.objects.filter(type_document_id=type_id).select_related('extension')
    ]


def valider_metadonnees(corps, partiel=False):
    """Validation commune des métadonnées d'indexation — messages exacts du contrat."""
    from referentiels.models import Filiere, Module, Promotion, TypeDocument
    from rest_framework.exceptions import ValidationError
    from core.utils import ANNEES_ACADEMIQUES

    erreurs = {}
    champs_possibles = ['titre', 'description', 'typeId', 'filiereId', 'promotionId', 'moduleId', 'anneeAcademique', 'visibilite']
    champs = [k for k in corps if k in champs_possibles] if partiel else \
        ['titre', 'description', 'typeId', 'filiereId', 'promotionId', 'anneeAcademique']
    if 'titre' in champs and len(str(corps.get('titre') or '').strip()) < 3:
        erreurs['titre'] = ['Le titre doit contenir au moins 3 caractères.']
    if 'description' in champs and len(str(corps.get('description') or '').strip()) < 1:
        erreurs['description'] = ['La description est obligatoire (aide à la recherche).']
    filiere = None
    if 'typeId' in champs:
        if not TypeDocument.objects.filter(id=_entier(corps.get('typeId'))).exists():
            erreurs['typeId'] = ['Type de document inconnu.']
    if 'filiereId' in champs:
        filiere = Filiere.objects.filter(id=_entier(corps.get('filiereId'))).first()
        if not filiere:
            erreurs['filiereId'] = ['Filière inconnue.']
    if 'promotionId' in champs and corps.get('promotionId') not in (None, ''):
        promotion = Promotion.objects.filter(id=_entier(corps.get('promotionId'))).first()
        if not promotion:
            erreurs['promotionId'] = ['Promotion inconnue.']
        elif filiere and promotion.filiere_id != filiere.id:
            erreurs['promotionId'] = ['Cette promotion ne appartient pas à la filière choisie.']
    if 'moduleId' in champs and corps.get('moduleId') not in (None, ''):
        module = Module.objects.filter(id=_entier(corps.get('moduleId'))).first()
        if not module:
            erreurs['moduleId'] = ['Module inconnu.']
        elif filiere and module.filiere_id != filiere.id:
            erreurs['moduleId'] = ['Ce module n’appartient pas à la filière choisie.']
    if 'anneeAcademique' in champs and str(corps.get('anneeAcademique')) not in ANNEES_ACADEMIQUES:
        erreurs['anneeAcademique'] = ['Année académique invalide.']
    if 'visibilite' in champs and corps.get('visibilite') not in (None, ''):
        type_doc = TypeDocument.objects.filter(id=_entier(corps.get('typeId'))).first()
        autorisees = ['PUBLIC', 'FILIERE', 'PROMOTION', 'DEPARTEMENT']
        if corps.get('visibilite') not in autorisees and (not type_doc or type_doc.visibilite_defaut != corps.get('visibilite')):
            erreurs['visibilite'] = [
                'Visibilité invalide. La valeur RESTREINT est réservée aux types de documents sensibles (ex. relevés de notes).'
            ]
    if erreurs:
        raise ValidationError(erreurs)


def _entier(valeur):
    try:
        return int(valeur)
    except (TypeError, ValueError):
        return None


def statut_initial_pour(role):
    """Statut initial d'un dépôt : l'enseignant publie directement, les autres
    passent par la validation du modérateur (cahier des charges)."""
    return Document.STATUT_VALIDE if role == ROLE_ENSEIGNANT else Document.STATUT_EN_ATTENTE


def enregistrer_validation(doc, version, moderateur, decision, motif=None):
    Validation.objects.create(
        document=doc, version=version, moderateur=moderateur, decision=decision, motif=motif,
    )
