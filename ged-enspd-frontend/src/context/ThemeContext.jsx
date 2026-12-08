/** Préférence de thème : « clair », « sombre » ou « systeme ».
 * Applique la classe `dark` sur <html>, met à jour `color-scheme` et
 * persiste le choix localement. Les styles sombres sont définis dans
 * styles/index.css (bloc `.dark`). */

import { createContext, useContext, useEffect, useMemo, useState } from 'react'

export const CLE_THEME = 'ged_theme'
export const VALEURS_THEME = ['clair', 'sombre', 'systeme']

function lirePreference() {
  try {
    const valeur = localStorage.getItem(CLE_THEME)
    return VALEURS_THEME.includes(valeur) ? valeur : 'systeme'
  } catch {
    return 'systeme'
  }
}

/** Applique le thème sur le document et renvoie true si le mode sombre est actif. */
export function appliquerTheme(preference) {
  const racine = document.documentElement
  const mediaSombre =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : { matches: false }
  const sombre = preference === 'sombre' || (preference === 'systeme' && mediaSombre.matches)
  racine.classList.toggle('dark', sombre)
  racine.style.colorScheme = sombre ? 'dark' : 'light'
  return sombre
}

const ContexteTheme = createContext(null)

export function FournisseurTheme({ children }) {
  const [preference, setPreference] = useState(lirePreference)
  const [sombreActif, setSombreActif] = useState(() => appliquerTheme(lirePreference()))

  useEffect(() => {
    try {
      localStorage.setItem(CLE_THEME, preference)
    } catch {
      /* stockage indisponible : le thème reste actif pour la session */
    }
    setSombreActif(appliquerTheme(preference))

    const mediaSombre =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null
    const surChangement = () => {
      if (preference === 'systeme') setSombreActif(appliquerTheme('systeme'))
    }
    mediaSombre?.addEventListener?.('change', surChangement)
    return () => mediaSombre?.removeEventListener?.('change', surChangement)
  }, [preference])

  const valeur = useMemo(
    () => ({ preference, sombre: sombreActif, definirTheme: setPreference }),
    [preference, sombreActif]
  )

  return <ContexteTheme.Provider value={valeur}>{children}</ContexteTheme.Provider>
}

export function useTheme() {
  const contexte = useContext(ContexteTheme)
  if (!contexte) {
    // Hors fournisseur (tests, rendus isolés) : repli neutre et inoffensif.
    return { preference: 'clair', sombre: false, definirTheme: () => {} }
  }
  return contexte
}
