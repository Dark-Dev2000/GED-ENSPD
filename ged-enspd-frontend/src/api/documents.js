/** Endpoints des documents, versions, commentaires et de l’archive. */

import { client } from './client'

export const apiDocuments = {
  liste(params) {
    return client.get('/documents/', { params }).then((r) => r.data)
  },
  detail(id) {
    return client.get(`/documents/${id}/`).then((r) => r.data)
  },
  /** FormData : fichier (ou contenuTexte) + métadonnées d’indexation. */
  deposer(formData) {
    return client.post('/documents/', formData).then((r) => r.data)
  },
  majMetadonnees(id, donnees) {
    return client.patch(`/documents/${id}/`, donnees).then((r) => r.data)
  },
  ajouterVersion(id, formData) {
    return client.post(`/documents/${id}/versions/`, formData).then((r) => r.data)
  },
  restaurerVersion(id, versionId) {
    return client.post(`/documents/${id}/versions/${versionId}/restaurer/`).then((r) => r.data)
  },
  /** Renvoie { nom, tailleOctets, dataUrl, texte, indisponible } après contrôle des droits. */
  fichierVersion(id, versionId) {
    return client.get(`/documents/${id}/versions/${versionId}/fichier/`).then((r) => r.data)
  },
  signaler(id, motif) {
    return client.post(`/documents/${id}/signaler/`, { motif }).then((r) => r.data)
  },
  archiver(id) {
    return client.post(`/documents/${id}/archiver/`).then((r) => r.data)
  },
  desarchiver(id) {
    return client.post(`/documents/${id}/desarchiver/`).then((r) => r.data)
  },
  commentaires(id) {
    return client.get(`/documents/${id}/commentaires/`).then((r) => r.data)
  },
  ajouterCommentaire(id, contenu) {
    return client.post(`/documents/${id}/commentaires/`, { contenu }).then((r) => r.data)
  },
}
