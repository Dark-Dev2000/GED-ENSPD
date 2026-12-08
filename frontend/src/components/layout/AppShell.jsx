/** Coquille de l'application connectée : barre latérale, barre supérieure,
 * navigation mobile flottante et zone de contenu (Outlet). */

import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, Bell, LogOut, Search, MoreHorizontal, FileStack } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useLangue } from '../../context/LangueContext'
import { useApi } from '../../hooks/useApi'
import { apiCommunication } from '../../api/communication'
import { sectionsNavigation, liensNavMobile } from './NavConfig'
import { Avatar, BoutonIcone, MenuDeroulant, ElementMenu } from '../common/ui'
import { initiales, nomComplet } from '../../utils/formats'
import { LIBELLES_ROLES } from '../../utils/roles'

function Logo() {
  const { t } = useLangue()
  return (
    <Link to="/explorateur" className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-800 text-white">
        <FileStack className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight text-slate-900">GED ENSPD</span>
        <span className="block text-[11px] text-slate-500">{t('nav.logoSousTitre')}</span>
      </span>
    </Link>
  )
}

function ContenuLateral({ surNaviguer, afficherLogo = true }) {
  const { utilisateur, deconnexion } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { t } = useLangue()
  const sections = sectionsNavigation(utilisateur.role, t)

  const seDeconnecter = () => {
    deconnexion()
    toast.info(t('nav.deconnexionMessage'))
    navigate('/accueil')
  }

  return (
    <div className="flex h-full flex-col">
      {afficherLogo && (
        <div className="px-5 py-4">
          <Logo />
        </div>
      )}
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
          <BoutonIcone label={t('commun.seDeconnecter')} onClick={seDeconnecter}>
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
  const { t } = useLangue()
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

  const liensMobile = liensNavMobile(utilisateur.role, t)

  return (
    <div className="min-h-screen bg-surface">
      {/* Barre latérale — desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <ContenuLateral />
      </aside>

      {/* Tiroir — mobile */}
      {tiroirOuvert && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button type="button" className="animer-fondu absolute inset-0 bg-slate-900/40" aria-label={t('nav.menuFermer')} onClick={() => setTiroirOuvert(false)} />
          <aside className="animer-tiroir absolute inset-y-0 left-0 flex w-72 flex-col border-r border-slate-200 bg-white shadow-survol">
            <div className="flex items-center justify-between px-5 pt-4">
              <Logo />
              <BoutonIcone label={t('nav.menuFermer')} onClick={() => setTiroirOuvert(false)}>
                <X className="h-5 w-5" />
              </BoutonIcone>
            </div>
            <div className="min-h-0 flex-1">
              <ContenuLateral surNaviguer={() => setTiroirOuvert(false)} afficherLogo={false} />
            </div>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Barre supérieure */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-contenu items-center gap-3 px-4 lg:px-8">
            <BoutonIcone label={t('nav.menuOuvrir')} className="lg:hidden" onClick={() => setTiroirOuvert(true)}>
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
                  placeholder={t('nav.recherchePlaceholder')}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 transition-colors focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                  aria-label={t('nav.recherche')}
                />
              </div>
            </form>

            <div className="ml-auto flex items-center gap-1">
              {/* Recherche accessible sur mobile : la barre globale est masquée en dessous de lg */}
              <Link to="/recherche" className="lg:hidden" aria-label={t('nav.recherche')}>
                <BoutonIcone label={t('nav.recherche')}>
                  <Search className="h-5 w-5" />
                </BoutonIcone>
              </Link>
              <Link to="/notifications" className="relative" aria-label={`${t('nav.notifications')} (${nonLues})`}>
                <BoutonIcone label={t('nav.notifications')}>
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
                <ElementMenu onClick={() => navigate('/profil')}>{t('nav.monProfil')}</ElementMenu>
                <ElementMenu onClick={() => navigate('/parametres')}>{t('nav.parametres')}</ElementMenu>
                <ElementMenu onClick={() => navigate('/notifications')}>{t('nav.notificationsAnnonces')}</ElementMenu>
              </MenuDeroulant>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-contenu px-4 pb-28 pt-6 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Barre de navigation inférieure flottante — mobile */}
      <nav className="fixed inset-x-0 bottom-0 z-30 lg:hidden" aria-label="Navigation principale">
        <div className="mx-auto max-w-lg px-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.625rem)]">
          <div className="flex h-16 items-stretch justify-around rounded-2xl border border-slate-200 bg-white/95 shadow-survol backdrop-blur">
            {liensMobile.map((lien) => (
              <NavLink
                key={lien.chemin}
                to={lien.chemin}
                end={lien.fin}
                className={({ isActive: actif }) =>
                  `relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                    actif ? 'text-brand-800' : 'text-slate-500'
                  }`
                }
              >
                {({ isActive: actif }) => (
                  <>
                    <span className={`relative inline-flex items-center justify-center rounded-full px-3 py-0.5 ${actif ? 'bg-brand-50' : ''}`}>
                      <lien.icone className="h-5 w-5" aria-hidden="true" />
                      {lien.chemin === '/notifications' && nonLues > 0 && (
                        <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                          {nonLues > 9 ? '9+' : nonLues}
                        </span>
                      )}
                    </span>
                    {lien.libelle}
                  </>
                )}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={() => setTiroirOuvert(true)}
              className="flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-500"
            >
              <span className="inline-flex items-center justify-center rounded-full px-3 py-0.5">
                <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
              </span>
              {t('nav.plus')}
            </button>
          </div>
        </div>
      </nav>
    </div>
  )
}
