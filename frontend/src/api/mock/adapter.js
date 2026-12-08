/**
 * Adaptateur Axios branché sur le serveur simulé.
 *
 * Chaque requête Axios passe par ici lorsque VITE_USE_MOCK=true : la couche
 * de services du front ne change donc pas d’une ligne lors du passage à
 * l’API Django réelle (il suffit de basculer la variable d’environnement).
 */

import { traiterRequete } from './server'

export function adaptateurMock(config) {
  return traiterRequete(config).then((reponse) => ({
    data: reponse.data,
    status: reponse.status,
    statusText: reponse.statusText || 'OK',
    headers: reponse.headers || {},
    config,
    request: { simule: true },
  }))
}
