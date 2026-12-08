/** Gardes de routes : authentification requise et restriction par rôle.
 * Le rôle est déduit du compte — jamais choisi par l’utilisateur.
 * Utilisable comme route de mise en page (Outlet) ou comme wrapper (children). */

import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Chargement } from '../components/common/ui'

function EnChargement(texte) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface">
      <Chargement className="h-auto" texte={texte} />
    </div>
  )
}

export function RouteProtegee({ children }) {
  const { utilisateur, statut } = useAuth()
  const location = useLocation()

  if (statut === 'chargement') return EnChargement('Vérification de la session…')
  if (!utilisateur) {
    return <Navigate to="/connexion" state={{ depuis: `${location.pathname}${location.search}` }} replace />
  }
  return children || <Outlet />
}

/** Restreint l’accès d’une page à certains rôles (redirection silencieuse). */
export function RouteRoles({ roles, children }) {
  const { utilisateur, statut } = useAuth()
  const location = useLocation()

  if (statut === 'chargement') return EnChargement('Vérification des droits…')
  if (!utilisateur) {
    return <Navigate to="/connexion" state={{ depuis: `${location.pathname}${location.search}` }} replace />
  }
  if (!roles.includes(utilisateur.role)) {
    return <Navigate to="/explorateur" replace />
  }
  return children
}
