/** Connexion : identifiant (matricule ou e-mail) + mot de passe.
 * Le rôle est déduit du compte — aucun choix de profil à l’écran.
 * Comptes de démonstration proposés pour l’évaluation. */

import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, FileStack, Info } from 'lucide-react'
import { Bouton, Champ, Entree, Carte } from '../../components/common/ui'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useLangue } from '../../context/LangueContext'
import { extraireErreur } from '../../api/client'

const COMPTES_DEMO = [
  { identifiant: 'ENSPD-2023-0154', cleRole: 'roleEtudiante' },
  { identifiant: 'ENS-0042', cleRole: 'roleEnseignante' },
  { identifiant: 'MOD-0017', cleRole: 'roleModerateur' },
  { identifiant: 'ADM-0001', cleRole: 'roleAdmin' },
]

export default function Connexion() {
  const [identifiant, setIdentifiant] = useState('')
  const [motDePasse, setMotDePasse] = useState('')
  const [afficherMdp, setAfficherMdp] = useState(false)
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState(null)
  const { connexion } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useLangue()
  const depuis = location.state?.depuis

  const soumettre = async (e) => {
    e.preventDefault()
    setChargement(true)
    setErreur(null)
    try {
      const utilisateur = await connexion(identifiant.trim(), motDePasse)
      toast.succes(`Bienvenue, ${utilisateur.prenom} !`)
      navigate(depuis || '/explorateur', { replace: true })
    } catch (e2) {
      setErreur(extraireErreur(e2).general)
    } finally {
      setChargement(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <Link to="/accueil" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-800 text-white">
              <FileStack className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900">GED ENSPD</span>
          </Link>
          <Link to="/inscription" className="text-sm font-medium text-brand-700 hover:underline underline-offset-4">
            {t('connexion.creerCompte')}
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">{t('connexion.titre')}</h1>
            <p className="mt-1 text-sm text-slate-500">
              {t('connexion.sousTitre')}
            </p>
          </div>

          <Carte className="p-6">
            <form onSubmit={soumettre} className="space-y-4" noValidate>
              {erreur && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
                  {erreur}
                </div>
              )}
              <Champ label={t('connexion.identifiantLabel')} obligatoire pour="identifiant">
                <Entree
                  id="identifiant"
                  autoComplete="username"
                  placeholder={t('connexion.identifiantPlaceholder')}
                  value={identifiant}
                  onChange={(e) => setIdentifiant(e.target.value)}
                />
              </Champ>
              <Champ label={t('connexion.mdpLabel')} obligatoire pour="motDePasse">
                <div className="relative">
                  <Entree
                    id="motDePasse"
                    type={afficherMdp ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder={t('connexion.mdpPlaceholder')}
                    value={motDePasse}
                    onChange={(e) => setMotDePasse(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setAfficherMdp((a) => !a)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-400 transition-colors hover:text-slate-600"
                    aria-label={afficherMdp ? t('connexion.masquerMdp') : t('connexion.afficherMdp')}
                  >
                    {afficherMdp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Champ>
              <div className="flex items-center justify-between">
                <Link to="/mot-de-passe-oublie" className="text-sm text-brand-700 hover:underline underline-offset-4">
                  {t('connexion.mdpOublie')}
                </Link>
              </div>
              <Bouton type="submit" chargement={chargement} className="w-full">
                {t('connexion.bouton')}
              </Bouton>
            </form>
          </Carte>

          <Carte className="border-dashed bg-white/70 p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold text-slate-700">
              <Info className="h-4 w-4 text-slate-400" aria-hidden="true" />
              {t('connexion.comptesDemoTitre')} <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">ged2026</code>)
            </p>
            <ul className="mt-2.5 space-y-1.5">
              {COMPTES_DEMO.map((c) => (
                <li key={c.identifiant}>
                  <button
                    type="button"
                    onClick={() => {
                      setIdentifiant(c.identifiant)
                      setMotDePasse('ged2026')
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-[13px] transition-colors hover:border-brand-300 hover:bg-brand-50/60"
                  >
                    <span className="font-mono text-slate-700">{c.identifiant}</span>
                    <span className="truncate text-slate-500">{t(`connexion.${c.cleRole}`)}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-400">
              {t('connexion.comptesDemoNote')}
            </p>
          </Carte>
        </div>
      </main>
    </div>
  )
}
