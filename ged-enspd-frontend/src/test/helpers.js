/** Aides de test : réinitialisation des données simulées et connexion rapide. */

import { apiAuth } from '../api/auth'
import { ecrireAuth } from '../api/authStorage'
import { reinitialiserDb } from '../api/mock/db'

export const MDP_DEMO = 'ged2026'

export async function connexionDemo(identifiant = 'ENSPD-2023-0154', motDePasse = MDP_DEMO, reinitialiser = true) {
  if (reinitialiser) reinitialiserDb()
  const auth = await apiAuth.connexion(identifiant, motDePasse)
  ecrireAuth({ access: auth.access, refresh: auth.refresh, utilisateur: auth.utilisateur })
  return auth.utilisateur
}

export function deconnecter() {
  localStorage.removeItem('ged_auth')
}

export const PROMOTION_GL_ING3 = 'GL-ING3-2026'
