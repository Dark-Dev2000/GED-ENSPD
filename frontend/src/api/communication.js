/** Endpoints de communication : annonces et notifications. */

import { client } from './client'

export const apiCommunication = {
  annonces(params) {
    return client.get('/annonces/', { params }).then((r) => r.data)
  },
  creerAnnonce(donnees) {
    return client.post('/annonces/', donnees).then((r) => r.data)
  },
  supprimerAnnonce(id) {
    return client.delete(`/annonces/${id}/`).then((r) => r.data)
  },
  notifications(params) {
    return client.get('/notifications/', { params }).then((r) => r.data)
  },
  marquerLue(id) {
    return client.post(`/notifications/${id}/lue/`).then((r) => r.data)
  },
  toutMarquerLu() {
    return client.post('/notifications/tout-lu/').then((r) => r.data)
  },
  compteurNonLues() {
    return client.get('/notifications/non-lues/compteur/').then((r) => r.data)
  },
}
