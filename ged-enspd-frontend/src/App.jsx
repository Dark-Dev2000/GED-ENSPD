/** Routage global de l’application. Les pages connectées sont regroupées sous
 * RouteProtegee + AppShell ; les pages publiques restent accessibles sans session. */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { FournisseurAuth, useAuth } from './context/AuthContext'
import { FournisseurToast } from './context/ToastContext'
import { FournisseurTheme } from './context/ThemeContext'
import { FournisseurLangue } from './context/LangueContext'
import { RouteProtegee, RouteRoles } from './routes/RouteProtegee'
import { AppShell } from './components/layout/AppShell'

import Accueil from './pages/public/Accueil'
import Connexion from './pages/public/Connexion'
import Inscription from './pages/public/Inscription'
import MotDePasseOublie from './pages/public/MotDePasseOublie'

import Explorateur from './pages/etudiant/Explorateur'
import Recherche from './pages/etudiant/Recherche'
import DetailDocument from './pages/etudiant/DocumentDetail'
import Depot from './pages/etudiant/Depot'
import Scanner from './pages/etudiant/Scanner'
import MesDocuments from './pages/etudiant/MesDocuments'
import Notifications from './pages/etudiant/Notifications'
import Archive from './pages/etudiant/Archive'
import Profil from './pages/etudiant/Profil'
import Parametres from './pages/etudiant/Parametres'

import ModerationDocuments from './pages/moderateur/ModerationDocuments'
import ModerationUtilisateurs from './pages/moderateur/ModerationUtilisateurs'
import Annonces from './pages/moderateur/Annonces'

import RequetesModerateurs from './pages/admin/RequetesModerateurs'
import GestionModerateurs from './pages/admin/GestionModerateurs'
import GestionComptes from './pages/admin/GestionComptes'
import GestionDocuments from './pages/admin/GestionDocuments'
import GestionCommentaires from './pages/admin/GestionCommentaires'
import StructureAcademique from './pages/admin/StructureAcademique'
import JournalActivites from './pages/admin/JournalActivites'

const ROLES_DEPOT = ['ETUDIANT', 'ENSEIGNANT', 'MODERATEUR']
const ROLES_MODERATION = ['MODERATEUR']
const ROLES_ADMIN = ['ADMINISTRATEUR']
const ROLES_ANNONCES = ['ENSEIGNANT', 'MODERATEUR', 'ADMINISTRATEUR']

function Racine() {
  const { utilisateur, statut } = useAuth()
  if (statut === 'chargement') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <Loader2 className="h-7 w-7 animate-spin text-brand-700" aria-label="Chargement" />
      </div>
    )
  }
  return <Navigate to={utilisateur ? '/explorateur' : '/accueil'} replace />
}

function PageIntrouvable() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-surface px-6 text-center">
      <p className="text-5xl font-bold text-brand-800">404</p>
      <p className="text-sm text-slate-600">Cette page n’existe pas ou a été déplacée.</p>
      <a href="/" className="text-sm font-medium text-brand-700 underline underline-offset-4">
        Retour à l’accueil
      </a>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <FournisseurTheme>
        <FournisseurLangue>
          <FournisseurAuth>
            <FournisseurToast>
          <Routes>
            <Route path="/" element={<Racine />} />
            <Route path="/accueil" element={<Accueil />} />
            <Route path="/connexion" element={<Connexion />} />
            <Route path="/inscription" element={<Inscription />} />
            <Route path="/mot-de-passe-oublie" element={<MotDePasseOublie />} />

            <Route element={<RouteProtegee />}>
              <Route element={<AppShell />}>
                <Route path="/explorateur" element={<Explorateur />} />
                <Route path="/recherche" element={<Recherche />} />
                <Route path="/documents/:id" element={<DetailDocument />} />
                <Route
                  path="/depot"
                  element={
                    <RouteRoles roles={ROLES_DEPOT}>
                      <Depot />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/scanner"
                  element={
                    <RouteRoles roles={ROLES_DEPOT}>
                      <Scanner />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/mes-documents"
                  element={
                    <RouteRoles roles={ROLES_DEPOT}>
                      <MesDocuments />
                    </RouteRoles>
                  }
                />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/archive" element={<Archive />} />
                <Route path="/profil" element={<Profil />} />
                <Route path="/parametres" element={<Parametres />} />

                <Route
                  path="/moderation/documents"
                  element={
                    <RouteRoles roles={ROLES_MODERATION}>
                      <ModerationDocuments />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/moderation/utilisateurs"
                  element={
                    <RouteRoles roles={ROLES_MODERATION}>
                      <ModerationUtilisateurs />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/annonces"
                  element={
                    <RouteRoles roles={ROLES_ANNONCES}>
                      <Annonces />
                    </RouteRoles>
                  }
                />

                <Route
                  path="/admin/requetes"
                  element={
                    <RouteRoles roles={ROLES_ADMIN}>
                      <RequetesModerateurs />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/admin/moderateurs"
                  element={
                    <RouteRoles roles={ROLES_ADMIN}>
                      <GestionModerateurs />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/admin/comptes"
                  element={
                    <RouteRoles roles={ROLES_ADMIN}>
                      <GestionComptes />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/admin/documents"
                  element={
                    <RouteRoles roles={ROLES_ADMIN}>
                      <GestionDocuments />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/admin/commentaires"
                  element={
                    <RouteRoles roles={ROLES_ADMIN}>
                      <GestionCommentaires />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/admin/structure"
                  element={
                    <RouteRoles roles={ROLES_ADMIN}>
                      <StructureAcademique />
                    </RouteRoles>
                  }
                />
                <Route
                  path="/admin/journal"
                  element={
                    <RouteRoles roles={ROLES_ADMIN}>
                      <JournalActivites />
                    </RouteRoles>
                  }
                />
              </Route>
            </Route>

            <Route path="*" element={<PageIntrouvable />} />
          </Routes>
            </FournisseurToast>
          </FournisseurAuth>
        </FournisseurLangue>
      </FournisseurTheme>
    </BrowserRouter>
  )
}
