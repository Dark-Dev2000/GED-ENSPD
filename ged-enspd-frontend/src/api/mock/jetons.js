/**
 * Jetons signés pour le serveur simulé uniquement.
 * En production, Django REST Framework SimpleJWT émet de véritables JWT
 * (voir documentation/03-CONTRAT-API.md). Le format ici imite un JWT
 * (3 segments) afin que le code client soit identique dans les deux modes.
 */

const encoder = (objet) => btoa(encodeURIComponent(JSON.stringify(objet)))
const decoder = (chaine) => JSON.parse(decodeURIComponent(atob(chaine)))

const DUREE_ACCES_MS = 12 * 60 * 60 * 1000
const DUREE_RAFRAICHISSEMENT_MS = 30 * 24 * 60 * 60 * 1000

export function emettreJetons(utilisateur) {
  return {
    access: `sim.${encoder({ sous: utilisateur.id, role: utilisateur.role, exp: Date.now() + DUREE_ACCES_MS })}.x`,
    refresh: `simr.${encoder({ sous: utilisateur.id, exp: Date.now() + DUREE_RAFRAICHISSEMENT_MS })}.x`,
  }
}

/** Retourne la charge utile du jeton si valide, sinon null. */
export function verifierJeton(jeton) {
  try {
    const corps = String(jeton).split('.')[1]
    if (!corps) return null
    const charge = decoder(corps)
    if (!charge.exp || charge.exp < Date.now()) return null
    return charge
  } catch {
    return null
  }
}
