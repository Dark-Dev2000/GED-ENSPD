/**
 * Stockage local de la session (jetons + utilisateur).
 * Isolé ici pour être partagé entre le client Axios, le contexte React
 * et l’intercepteur de rafraîchissement, sans import circulaire.
 */

const CLE = 'ged_auth'

export function lireAuth() {
  try {
    const brut = localStorage.getItem(CLE)
    return brut ? JSON.parse(brut) : null
  } catch {
    return null
  }
}

export function ecrireAuth(auth) {
  localStorage.setItem(CLE, JSON.stringify(auth))
}

export function effacerAuth() {
  localStorage.removeItem(CLE)
}
