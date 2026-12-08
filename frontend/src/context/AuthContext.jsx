/** Contexte de session : utilisateur courant, connexion, déconnexion. */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiAuth } from '../api/auth'
import { lireAuth, ecrireAuth, effacerAuth } from '../api/authStorage'

const ContexteAuth = createContext(null)

export function FournisseurAuth({ children }) {
  const [etat, setEtat] = useState({ utilisateur: null, statut: 'chargement' })

  const verifierSession = useCallback(async () => {
    const stocke = lireAuth()
    if (!stocke?.access) {
      setEtat({ utilisateur: null, statut: 'deconnecte' })
      return null
    }
    try {
      const utilisateur = await apiAuth.profil()
      ecrireAuth({ ...stocke, utilisateur })
      setEtat({ utilisateur, statut: 'connecte' })
      return utilisateur
    } catch {
      effacerAuth()
      setEtat({ utilisateur: null, statut: 'deconnecte' })
      return null
    }
  }, [])

  useEffect(() => {
    verifierSession()
  }, [verifierSession])

  const connexion = useCallback(async (identifiant, motDePasse) => {
    const { access, refresh, utilisateur } = await apiAuth.connexion(identifiant, motDePasse)
    ecrireAuth({ access, refresh, utilisateur })
    setEtat({ utilisateur, statut: 'connecte' })
    return utilisateur
  }, [])

  const deconnexion = useCallback(() => {
    effacerAuth()
    setEtat({ utilisateur: null, statut: 'deconnecte' })
  }, [])

  const majUtilisateur = useCallback((partiel) => {
    setEtat((precedent) => {
      const utilisateur = { ...precedent.utilisateur, ...partiel }
      const stocke = lireAuth()
      if (stocke) ecrireAuth({ ...stocke, utilisateur })
      return { ...precedent, utilisateur }
    })
  }, [])

  const valeur = useMemo(
    () => ({ ...etat, connexion, deconnexion, majUtilisateur, verifierSession }),
    [etat, connexion, deconnexion, majUtilisateur, verifierSession]
  )

  return <ContexteAuth.Provider value={valeur}>{children}</ContexteAuth.Provider>
}

export function useAuth() {
  const ctx = useContext(ContexteAuth)
  if (!ctx) throw new Error('useAuth doit être utilisé à l’intérieur de FournisseurAuth.')
  return ctx
}
