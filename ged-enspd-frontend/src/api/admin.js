/** Endpoints d’administration (comptes, modérateurs, requêtes, structure, journal). */

import { client } from './client'

const ENTITES_STRUCTURE = ['departements', 'filieres', 'promotions', 'modules', 'types-documents']

export const apiAdmin = {
  // comptes
  comptes(params) {
    return client.get('/admin/comptes/', { params }).then((r) => r.data)
  },
  creerCompte(donnees) {
    return client.post('/admin/comptes/', donnees).then((r) => r.data)
  },
  majCompte(id, donnees) {
    return client.patch(`/admin/comptes/${id}/`, donnees).then((r) => r.data)
  },
  validerEnseignant(id) {
    return client.post(`/admin/comptes/${id}/valider-enseignant/`).then((r) => r.data)
  },
  supprimerCompte(id) {
    return client.delete(`/admin/comptes/${id}/`).then((r) => r.data)
  },

  // modérateurs
  moderateurs() {
    return client.get('/admin/moderateurs/').then((r) => r.data)
  },
  designerModerateur(donnees) {
    return client.post('/admin/moderateurs/', donnees).then((r) => r.data)
  },
  revoquerModerateur(id) {
    return client.delete(`/admin/moderateurs/${id}/`).then((r) => r.data)
  },

  // requêtes des modérateurs
  requetes(params) {
    return client.get('/admin/requetes/', { params }).then((r) => r.data)
  },
  traiterRequete(id, donnees) {
    return client.post(`/admin/requetes/${id}/traiter/`, donnees).then((r) => r.data)
  },

  // documents
  documents(params) {
    return client.get('/admin/documents/', { params }).then((r) => r.data)
  },
  supprimerDocument(id) {
    return client.post(`/admin/documents/${id}/supprimer/`).then((r) => r.data)
  },
  restaurerDocument(id) {
    return client.post(`/admin/documents/${id}/restaurer/`).then((r) => r.data)
  },

  // commentaires et signalements
  commentaires(params) {
    return client.get('/admin/commentaires/', { params }).then((r) => r.data)
  },
  masquerCommentaire(id) {
    return client.post(`/admin/commentaires/${id}/masquer/`).then((r) => r.data)
  },
  demasquerCommentaire(id) {
    return client.post(`/admin/commentaires/${id}/demasquer/`).then((r) => r.data)
  },
  supprimerCommentaire(id) {
    return client.delete(`/admin/commentaires/${id}/`).then((r) => r.data)
  },
  signalements(params) {
    return client.get('/admin/signalements/', { params }).then((r) => r.data)
  },
  traiterSignalement(id, donnees) {
    return client.post(`/admin/signalements/${id}/traiter/`, donnees).then((r) => r.data)
  },

  // structure académique
  creerStructure(entite, donnees) {
    if (!ENTITES_STRUCTURE.includes(entite)) throw new Error(`Entité de structure inconnue : ${entite}`)
    return client.post(`/admin/structure/${entite}/`, donnees).then((r) => r.data)
  },
  majStructure(entite, id, donnees) {
    if (!ENTITES_STRUCTURE.includes(entite)) throw new Error(`Entité de structure inconnue : ${entite}`)
    return client.patch(`/admin/structure/${entite}/${id}/`, donnees).then((r) => r.data)
  },
  supprimerStructure(entite, id) {
    if (!ENTITES_STRUCTURE.includes(entite)) throw new Error(`Entité de structure inconnue : ${entite}`)
    return client.delete(`/admin/structure/${entite}/${id}/`).then((r) => r.data)
  },

  // journal d’activités
  journal(params) {
    return client.get('/admin/journal/', { params }).then((r) => r.data)
  },
}
