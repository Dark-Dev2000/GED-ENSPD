/** Endpoints des référentiels (structure académique et types de documents). */

import { client } from './client'

export const apiReferentiels = {
  departements() {
    return client.get('/referentiels/departements/').then((r) => r.data)
  },
  filieres(departementId) {
    return client.get('/referentiels/filieres/', { params: { departement: departementId } }).then((r) => r.data)
  },
  promotions(filiereId) {
    return client.get('/referentiels/promotions/', { params: { filiere: filiereId } }).then((r) => r.data)
  },
  modules(filiereId) {
    return client.get('/referentiels/modules/', { params: { filiere: filiereId } }).then((r) => r.data)
  },
  typesDocuments() {
    return client.get('/referentiels/types-documents/').then((r) => r.data)
  },
  compteursExplorateur(params) {
    return client.get('/explorateur/compteurs/', { params }).then((r) => r.data)
  },
}
