/** Temporisation de la saisie pour la recherche en temps réel. */

import { useEffect, useState } from 'react'

export function useDebounce(valeur, delai = 300) {
  const [differe, setDiffere] = useState(valeur)
  useEffect(() => {
    const t = window.setTimeout(() => setDiffere(valeur), delai)
    return () => window.clearTimeout(t)
  }, [valeur, delai])
  return differe
}
