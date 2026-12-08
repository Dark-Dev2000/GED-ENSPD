"""Sérialiseurs des annonces et requêtes (formes du contrat d'API)."""


def serialiser_annonce(a):
    return {
        'id': a.id,
        'auteurId': a.auteur_id,
        'titre': a.titre,
        'contenu': a.contenu,
        'typeCible': a.type_cible,
        'idCible': a.id_cible,
        'datePublication': a.date_publication,
        'auteur': {'id': a.auteur.id, 'nomComplet': a.auteur.nom_complet, 'role': a.auteur.role} if a.auteur_id else None,
    }


def serialiser_requete(r):
    emetteur = r.emetteur
    traitee_par = r.traitee_par
    cible_label = None
    if r.type == 'SUPPRESSION_DOCUMENT':
        from documents.models import Document
        doc = Document.objects.filter(id=r.cible_id).first()
        cible_label = doc.titre if doc else 'Document déjà supprimé'
    else:
        from comptes.models import Utilisateur
        cible = Utilisateur.objects.filter(id=r.cible_id).first()
        cible_label = f'{cible.prenom} {cible.nom} ({cible.matricule})' if cible else 'Compte déjà supprimé'
    return {
        'id': r.id,
        'type': r.type,
        'cibleId': r.cible_id,
        'cibleLabel': cible_label,
        'emetteur': {'id': emetteur.id, 'nomComplet': emetteur.nom_complet} if emetteur else None,
        'motif': r.motif,
        'statut': r.statut,
        'decisionAdmin': r.decision_admin,
        'decisionMotif': r.decision_motif,
        'traiteePar': {'id': traitee_par.id, 'nomComplet': traitee_par.nom_complet} if traitee_par else None,
        'date': r.date,
    }
