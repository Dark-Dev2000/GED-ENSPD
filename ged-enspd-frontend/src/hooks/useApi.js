/** Hook de chargement de données : état de chargement, erreur et rechargement. */

import { useCallback, useEffect, useRef, useState } from 'react'

export function useApi(fonction, deps = []) {
  const [etat, setEtat] = useState({ data: null, chargement: true, erreur: null })
  const ref = useRef(fonction)
  ref.current = fonction
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let vivant = true
    setEtat((precedent) => ({ ...precedent, chargement: true, erreur: null }))
    Promise.resolve()
      .then(() => ref.current())
      .then((data) => {
        if (vivant) setEtat({ data, chargement: false, erreur: null })
      })
      .catch((erreur) => {
        if (vivant) setEtat({ data: null, chargement: false, erreur })
      })
    return () => {
      vivant = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const recharger = useCallback(() => setTick((t) => t + 1), [])
  return { ...etat, recharger }
}
