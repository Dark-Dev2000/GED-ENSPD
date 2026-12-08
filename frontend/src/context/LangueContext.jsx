/** Langue de l'interface : « fr » (défaut) ou « en ».
 * Le choix est persisté localement et appliqué sur <html lang>.
 * Les libellés manquants retombent sur le français, puis sur la clé. */

import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { DICTIONNAIRES } from '../i18n/dictionnaires'

export const CLE_LANGUE = 'ged_langue'
export const LANGUES_DISPONIBLES = ['fr', 'en']

function lireLangue() {
  try {
    const valeur = localStorage.getItem(CLE_LANGUE)
    return LANGUES_DISPONIBLES.includes(valeur) ? valeur : 'fr'
  } catch {
    return 'fr'
  }
}

/** Recherche d'une clé notée « a.b.c » dans un dictionnaire imbriqué. */
function chercher(dictionnaire, cle) {
  return cle.split('.').reduce((noeud, partie) => (noeud == null ? undefined : noeud[partie]), dictionnaire)
}

/** Traduction hors fournisseur : repli sur le français (tests, rendus isolés). */
function traduireDepuisFrancais(cle) {
  const valeur = chercher(DICTIONNAIRES.fr, cle)
  return typeof valeur === 'string' ? valeur : cle
}

const ContexteLangue = createContext(null)

export function FournisseurLangue({ children }) {
  const [langue, setLangue] = useState(lireLangue)

  useEffect(() => {
    try {
      localStorage.setItem(CLE_LANGUE, langue)
    } catch {
      /* stockage indisponible : la langue reste active pour la session */
    }
    document.documentElement.lang = langue === 'en' ? 'en' : 'fr'
  }, [langue])

  const valeur = useMemo(() => {
    const t = (cle) => {
      const valeur = chercher(DICTIONNAIRES[langue], cle)
      if (typeof valeur === 'string') return valeur
      return traduireDepuisFrancais(cle)
    }
    return { langue, definirLangue: setLangue, t }
  }, [langue])

  return <ContexteLangue.Provider value={valeur}>{children}</ContexteLangue.Provider>
}

export function useLangue() {
  const contexte = useContext(ContexteLangue)
  if (!contexte) {
    return { langue: 'fr', definirLangue: () => {}, t: traduireDepuisFrancais }
  }
  return contexte
}
