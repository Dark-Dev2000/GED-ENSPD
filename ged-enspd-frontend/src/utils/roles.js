/**
 * Rôles, statuts de compte et droits dérivés.
 * Le rôle est toujours déduit du compte : l’utilisateur ne le choisit jamais.
 */

export const LIBELLES_ROLES = {
  ETUDIANT: 'Étudiant',
  ENSEIGNANT: 'Enseignant',
  MODERATEUR: 'Modérateur',
  ADMINISTRATEUR: 'Administrateur',
}

export const LIBELLES_STATUT_COMPTE = {
  ACTIF: 'Actif',
  SUSPENDU: 'Suspendu',
  EN_ATTENTE_VALIDATION: 'En attente de validation',
  SUPPRIME: 'Supprimé',
}

export const LIBELLES_PERIMETRE = {
  DEPARTEMENT: 'Département',
  FILIERE: 'Filière',
  TRONC_COMMUN: 'Tronc commun',
}

export const LIBELLES_TYPE_REQUETE = {
  SUPPRESSION_DOCUMENT: 'Suppression de document',
  SUPPRESSION_COMPTE: 'Suppression de compte',
}

export const LIBELLES_STATUT_REQUETE = {
  EN_ATTENTE: 'En attente',
  TRAITEE: 'Acceptée',
  REJETEE: 'Refusée',
}

export const LIBELLES_TYPE_CIBLE = {
  ECOLE: "Toute l’école",
  DEPARTEMENT: 'Département',
  FILIERE: 'Filière',
  PROMOTION: 'Promotion',
}

export const LIBELLES_TYPE_NOTIFICATION = {
  DEPOT_VALIDE: 'Dépôt validé',
  DEPOT_REJETE: 'Dépôt rejeté',
  DEPOT_A_EXAMINER: 'Dépôt à examiner',
  RELANCE_MODERATEUR: 'Relance de modération',
  NOUVEAU_DOCUMENT: 'Nouveau document',
  ANNONCE: 'Annonce',
  AVERTISSEMENT: 'Avertissement',
  REQUETE_ADMIN: 'Requête de modération',
  REQUETE_TRAITEE: 'Requête traitée',
  COMPTE_VALIDE: 'Compte validé',
}

/** Peut déposer : étudiant, enseignant et modérateur (l’admin n’a pas de page Dépôt). */
export function peutDeposer(role) {
  return ['ETUDIANT', 'ENSEIGNANT', 'MODERATEUR'].includes(role)
}

/** Le personnel (enseignant, modérateur, admin) voit plus de contenus que l’étudiant. */
export function estPersonnel(role) {
  return ['ENSEIGNANT', 'MODERATEUR', 'ADMINISTRATEUR'].includes(role)
}

/** Nombre d’avertissements après lesquels la suspension devient possible (règle métier). */
export const SEUIL_AVERTISSEMENTS_SUSPENSION = 2

/** Plafond de taille d’un fichier déposé, en octets (20 Mo — diagramme d’activité). */
export const PLAFOND_TAILLE_OCTETS = 20 * 1024 * 1024

/** Plafond propre au serveur simulé (localStorage) : 8 Mo par fichier. */
export const PLAFOND_TAILLE_MOCK_OCTETS = 8 * 1024 * 1024
