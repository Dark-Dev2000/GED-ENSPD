/**
 * Couche d’accès à l’API : instance Axios centralisée.
 *
 * Le même client sert le mode simulé (adaptateur mock) et l’API Django réelle :
 * il suffit de positionner VITE_USE_MOCK=false et VITE_API_URL. Les
 * intercepteurs gèrent le jeton d’accès, le rafraîchissement automatique sur
 * 401 et l’extraction uniforme des erreurs.
 */

import axios from 'axios'
import { adaptateurMock } from './mock/adapter'
import { lireAuth, ecrireAuth, effacerAuth } from './authStorage'

export const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
})

export const MODE_SIMULE = import.meta.env.VITE_USE_MOCK !== 'false'
if (MODE_SIMULE) {
  client.defaults.adapter = adaptateurMock
}

// Jeton d’accès sur chaque requête
client.interceptors.request.use((config) => {
  const auth = lireAuth()
  if (auth?.access) config.headers.Authorization = `Bearer ${auth.access}`
  return config
})

// Rafraîchissement automatique puis reprise, une seule fois, sur 401
let rafraichissementEnCours = null

client.interceptors.response.use(
  (reponse) => reponse,
  async (erreur) => {
    const { response, config } = erreur || {}
    if (response?.status !== 401 || !config || config.dejaReessaie) throw erreur
    config.dejaReessaie = true
    const auth = lireAuth()
    if (!auth?.refresh) {
      effacerAuth()
      throw erreur
    }
    rafraichissementEnCours =
      rafraichissementEnCours ||
      client
        .post('/auth/rafraichir/', { refresh: auth.refresh })
        .then(({ data }) => {
          ecrireAuth({ ...auth, access: data.access })
          return data.access
        })
        .catch((e) => {
          effacerAuth()
          throw e
        })
        .finally(() => {
          rafraichissementEnCours = null
        })
    try {
      const access = await rafraichissementEnCours
      config.headers.Authorization = `Bearer ${access}`
      return client.request(config)
    } catch {
      throw erreur
    }
  }
)

/**
 * Transforme une erreur Axios en objet {general, champ1, champ2...} utilisable
 * par les formulaires (erreurs à la Django REST Framework).
 */
export function extraireErreur(erreur) {
  const data = erreur?.response?.data
  if (!data) return { general: 'Impossible de contacter le serveur. Vérifiez votre connexion ou réessayez plus tard.' }
  if (typeof data === 'string') return { general: data }
  const resultat = {}
  for (const [cle, valeur] of Object.entries(data)) {
    const message = Array.isArray(valeur) ? valeur.join(' ') : String(valeur)
    if (cle === 'detail') resultat.general = message
    else resultat[cle] = message
  }
  if (!resultat.general) resultat.general = 'Requête invalide. Corrigez les champs signalés.'
  return resultat
}
