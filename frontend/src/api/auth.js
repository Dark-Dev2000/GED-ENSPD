/** Endpoints d’authentification et de profil. */

import { client } from './client'

export const apiAuth = {
  inscription(donnees) {
    return client.post('/auth/inscription/', donnees).then((r) => r.data)
  },
  connexion(identifiant, motDePasse) {
    return client.post('/auth/connexion/', { identifiant, motDePasse }).then((r) => r.data)
  },
  motDePasseOublie(email) {
    return client.post('/auth/mot-de-passe/oublie/', { email }).then((r) => r.data)
  },
  motDePasseReinitialiser(donnees) {
    return client.post('/auth/mot-de-passe/reinitialiser/', donnees).then((r) => r.data)
  },
  profil() {
    return client.get('/auth/profil/').then((r) => r.data)
  },
  majProfil(donnees) {
    return client.patch('/auth/profil/', donnees).then((r) => r.data)
  },
  changerMotDePasse(donnees) {
    return client.post('/auth/changer-mot-de-passe/', donnees).then((r) => r.data)
  },
  supprimerProfil() {
    return client.delete('/auth/profil/').then((r) => r.data)
  },
}
