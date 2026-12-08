/** Coquille de l’application connectée : barre latérale, barre supérieure,
 * navigation mobile et zone de contenu (Outlet). */

import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, Bell, LogOut, Search, MoreHorizontal, FileStack } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useApi } from '../../hooks/useApi'
import { apiCommunication } from '../../api/communication'
import { sectionsNavigation, liensNavMobile } from './NavConfig'
import { Avatar, BoutonIcone, MenuDeroulant, ElementMenu } from '../common/ui'
import { initiales, nomComplet, dateRelative } from '../../utils/formats'
import { LIBELLES_ROLES } from '../../utils/roles'

function Logo() {
  return (
    <Link to="/explorateur" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-800 text-white">
        <FileStack className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight text-slate-900">GED ENSPD</span>
        <span className="block text-[11px] text-slate-500">Gestion des documents</span>
      </span>
    </Link>
  )
}

function ContenuLateral({ surNaviguer }) {
  const { utilisateur, deconnexion } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const sections = sectionsNavigation(utilisateur.role)

  const seDeconnecter = () => {
    deconnexion()
    toast.info('Vous êtes déconnecté. À bientôt !')
    navigate('/accueil')
  }

  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-4">
        <Logo />
      </div>
      <nav className="flex-1 overflow-y-auto defilement-discret px-3 pb-4">
        {sections.map((section, index) => (
          <div key={section.titre || 'principal'} className={index > 0 ? 'mt-5' : ''}>
            {section.titre && (
              <p className="px-3 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{section.titre}</p>
            )}
            <ul className="space-y-0.5">
              {section.liens.map((lien) => (
                <li key={lien.chemin}>
                  <NavLink
                    to={lien.chemin}
                    end={lien.fin}
                    onClick={surNaviguer}
                    className={({ isActive: actif }) =>
                      `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${
                        actif ? 'bg-brand-50 font-medium text-brand-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <lien.icone className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    {lien.libelle}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <Avatar initiales={initiales(utilisateur.prenom, utilisateur.nom)} />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-slate-800">{nomComplet(utilisateur)}</p>
            <p className="truncate text-xs text-slate-500">{LIBELLES_ROLES[utilisateur.role]}</p>
          </div>
          <BoutonIcone label="Se déconnecter" onClick={seDeconnecter}>
            <LogOut className="h-4 w-4" />
          </BoutonIcone>
        </div>
      </div>
    </div>
  )
}

export function AppShell() {
  const { utilisateur } = useAuth()
  const location = useLocation()
  const [tiroirOuvert, setTiroirOuvert] = useState(false)
  const [recherche, setRecherche] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    setTiroirOuvert(false)
  }, [location.pathname])

  // Compteur de notifications non lues, rafraîchi à chaque navigation
  const { data: compteur } = useApi(() => apiCommunication.compteurNonLues(), [location.pathname])
  const nonLues = compteur?.total || 0

  const envoyerRecherche = (e) => {
    e.preventDefault()
    if (recherche.trim()) {
      navigate(`/recherche?q=${encodeURIComponent(recherche.trim())}`)
      setRecherche('')
    }
  }

  const liensMobile = liensNavMobile(utilisateur.role)

  return (
    <div className="min-h-screen bg-surface">
      {/* Barre latérale — desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <ContenuLateral />
      </aside>

      {/* Tiroir — mobile */}
      {tiroirOuvert && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button type="button" className="absolute inset-0 bg-slate-900/40" aria-label="Fermer le menu" onClick={() => setTiroirOuvert(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-slate-200 bg-white shadow-survol">
            <div className="flex items-center justify-between px-5 pt-4">
              <Logo />
              <BoutonIcone label="Fermer le menu" onClick={() => setTiroirOuvert(false)}>
                <X className="h-5 w-5" />
              </BoutonIcone>
            </div>
            <div className="h-[calc(100%-4rem)]">
              <ContenuLateral surNaviguer={() => setTiroirOuvert(false)} />
            </div>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Barre supérieure */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-contenu items-center gap-3 px-4 lg:px-8">
            <BoutonIcone label="Ouvrir le menu" className="lg:hidden" onClick={() => setTiroirOuvert(true)}>
              <Menu className="h-5 w-5" />
            </BoutonIcone>
            <div className="lg:hidden">
              <Logo />
            </div>

            <form onSubmit={envoyerRecherche} className="ml-2 hidden flex-1 lg:block lg:max-w-xl" role="search">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
                <input
                  value={recherche}
                  onChange={(e) => setRecherche(e.target.value)}
                  placeholder="Rechercher un document (insensible aux accents)…"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  aria-label="Recherche globale"
                />
              </div>
            </form>

            <div className="ml-auto flex items-center gap-1.5">
              <Link to="/notifications" className="relative" aria-label={`Notifications (${nonLues} non lues)`}>
                <BoutonIcone label="Notifications">
                  <Bell className="h-5 w-5" />
                </BoutonIcone>
                {nonLues > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                    {nonLues > 9 ? '9+' : nonLues}
                  </span>
                )}
              </Link>
              <MenuDeroulant
                aligne="droite"
                declencheur={
                  <button type="button" className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-slate-100">
                    <Avatar initiales={initiales(utilisateur.prenom, utilisateur.nom)} className="h-8 w-8" />
                    <span className="hidden text-left leading-tight sm:block">
                      <span className="block max-w-40 truncate text-sm font-medium text-slate-800">{nomComplet(utilisateur)}</span>
                      <span className="block text-[11px] text-slate-500">{LIBELLES_ROLES[utilisateur.role]}</span>
                    </span>
                  </button>
                }
              >
                <ElementMenu onClick={() => navigate('/profil')}>Profil et paramètres</ElementMenu>
                <ElementMenu onClick={() => navigate('/notifications')}>Notifications et annonces</ElementMenu>
              </MenuDeroulant>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-contenu px-4 pb-24 pt-6 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Barre de navigation inférieure — mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white lg:hidden" aria-label="Navigation principale">
        <div className="mx-auto flex h-14 max-w-lg items-stretch justify-around">
          {liensMobile.map((lien) => (
            <NavLink
              key={lien.chemin}
              to={lien.chemin}
              end={lien.fin}
              className={({ isActive: actif }) =>
                `relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  actif ? 'text-brand-800' : 'text-slate-500'
                }`
              }
            >
              <lien.icone className="h-5 w-5" aria-hidden="true" />
              {lien.libelle}
              {lien.chemin === '/notifications' && nonLues > 0 && (
                <span className="absolute right-3 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                  {nonLues > 9 ? '9+' : nonLues}
                </span>
              )}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={() => setTiroirOuvert(true)}
            className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-500"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            Plus
          </button>
        </div>
      </nav>
    </div>
  )
}
