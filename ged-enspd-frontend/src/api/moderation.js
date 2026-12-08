/** Endpoints de modération (bannette, utilisateurs du périmètre, requêtes). */

import { client } from './client'

export const apiModeration = {
  utilisateurs() {
    return client.get('/moderation/utilisateurs/').then((r) => r.data)
  },
  avertir(id, motif) {
    return client.post(`/moderation/utilisateurs/${id}/avertir/`, { motif }).then((r) => r.data)
  },
  suspendre(id, motif) {
    return client.post(`/moderation/utilisateurs/${id}/suspendre/`, { motif }).then((r) => r.data)
  },
  reactiver(id) {
    return client.post(`/moderation/utilisateurs/${id}/reactiver/`).then((r) => r.data)
  },
  mesRequetes() {
    return client.get('/moderation/requetes/').then((r) => r.data)
  },
  creerRequete(donnees) {
    return client.post('/moderation/requetes/', donnees).then((r) => r.data)
  },
  /** donnees : { decision: 'VALIDE' | 'REJETE', motif? } */
  decision(documentId, donnees) {
    return client.post(`/moderation/documents/${documentId}/decision/`, donnees).then((r) => r.data)
  },
}
