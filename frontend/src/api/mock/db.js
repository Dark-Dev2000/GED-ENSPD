/**
 * Base de données locale du serveur simulé.
 * L’état est persisté dans localStorage pour que les actions (dépôts,
 * validations, annonces...) survivent au rechargement de la page.
 * Les binaires d’origine sont référencés par URL (public/samples) et non
 * stockés en base ; seuls les fichiers téléversés par l’utilisateur sont
 * encodés en data URL.
 */

import { creerSeed } from './seed'

const CLE = 'ged_mock_db_v1'

export function chargerDb() {
  const brut = localStorage.getItem(CLE)
  if (brut) {
    try {
      const db = JSON.parse(brut)
      if (db && db.meta && db.meta.version === 1) return db
    } catch {
      /* base corrompue : on repart du seed */
    }
  }
  const db = creerSeed()
  sauverDb(db)
  return db
}

export function sauverDb(db) {
  try {
    localStorage.setItem(CLE, JSON.stringify(db))
  } catch {
    // Quota dépassé : on persiste sans les fichiers téléversés trop lourds.
    console.warn('GED (démo) : persistance locale complète impossible (quota).')
  }
}

/** Réinitialise toutes les données de démonstration. */
export function reinitialiserDb() {
  localStorage.removeItem(CLE)
  return chargerDb()
}
