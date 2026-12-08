/** Paramètres de la plateforme : apparence (thème clair / sombre / système),
 * langue (français / anglais), changement de mot de passe, déconnexion et
 * suppression du compte (avec confirmation). Les préférences de thème et de
 * langue sont conservées localement sur l'appareil. */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Trash2, KeyRound, UserRound, Sun, Moon, Monitor, Languages, Check, Palette } from 'lucide-react'
import { apiAuth } from '../../api/auth'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useTheme, VALEURS_THEME } from '../../context/ThemeContext'
import { useLangue, LANGUES_DISPONIBLES } from '../../context/LangueContext'
import {
  Bouton, Carte, EnTetePage, Champ, Entree,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'

const ICONES_THEME = { clair: Sun, sombre: Moon, systeme: Monitor }

/** Aperçu miniature du rendu de chaque thème : deux teintes, sans dégradé.
 * Couleurs explicites (valeurs arbitraires Tailwind) pour que chaque aperçu
 * reste fidèle, quel que soit le thème actif de l'interface. */
function ApercuTheme({ theme }) {
  const surfaces = {
    clair: { fond: 'bg-[#FFFFFF]', barre: 'bg-[#00355F]', texte: 'bg-[#E2E8F0]', bordure: 'border-[#E2E8F0]' },
    sombre: { fond: 'bg-[#101A2C]', barre: 'bg-[#00355F]', texte: 'bg-[#283650]', bordure: 'border-[#253248]' },
    systeme: { fond: 'bg-[#FFFFFF]', barre: 'bg-[#101A2C]', texte: 'bg-[#E2E8F0]', bordure: 'border-[#E2E8F0]' },
  }[theme]
  return (
    <div className={`flex h-14 w-full flex-col justify-end overflow-hidden rounded-lg border ${surfaces.bordure} ${surfaces.fond} p-1.5`}>
      <div className="space-y-1">
        <div className={`h-1.5 w-3/4 rounded-full ${surfaces.texte}`} />
        <div className={`h-1.5 w-1/2 rounded-full ${surfaces.texte}`} />
      </div>
      <div className={`-mx-1.5 -mb-1.5 mt-2 h-3.5 ${surfaces.barre}`} />
    </div>
  )
}

export default function Parametres() {
  const { utilisateur, deconnexion } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { preference, definirTheme } = useTheme()
  const { langue, definirLangue, t } = useLangue()

  const [ancien, setAncien] = useState('')
  const [nouveau, setNouveau] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [chargementMdp, setChargementMdp] = useState(false)
  const [erreurMdp, setErreurMdp] = useState(null)

  const [suppressionOuverte, setSuppressionOuverte] = useState(false)
  const [motDePasseSuppression, setMotDePasseSuppression] = useState('')
  const [chargementSuppression, setChargementSuppression] = useState(false)

  const changerMotDePasse = async (e) => {
    e.preventDefault()
    setChargementMdp(true)
    setErreurMdp(null)
    try {
      await apiAuth.changerMotDePasse({ ancien, nouveau, confirmation })
      toast.succes(t('parametres.toastMdp'))
      setAncien('')
      setNouveau('')
      setConfirmation('')
    } catch (err) {
      const erreurs = extraireErreur(err)
      setErreurMdp(erreurs.ancien || erreurs.nouveau || erreurs.confirmation || erreurs.general)
    } finally {
      setChargementMdp(false)
    }
  }

  const supprimerCompte = async () => {
    setChargementSuppression(true)
    try {
      await apiAuth.supprimerProfil()
      toast.info(t('parametres.toastSupprime'))
      deconnexion()
      navigate('/accueil')
    } catch (err) {
      toast.erreur(extraireErreur(err).general)
      setChargementSuppression(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <EnTetePage titre={t('parametres.titre')} description={t('parametres.description')} />

      <div className="space-y-5">
        {/* ---------------------------------------------------------------- Apparence */}
        <Carte className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Palette className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {t('parametres.apparence.titre')}
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">{t('parametres.apparence.description')}</p>
          <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-400">{t('parametres.apparence.theme')}</p>
          <div role="radiogroup" aria-label={t('parametres.apparence.theme')} className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {VALEURS_THEME.map((valeur) => {
              const Icone = ICONES_THEME[valeur]
              const selectionne = preference === valeur
              return (
                <button
                  key={valeur}
                  type="button"
                  role="radio"
                  aria-checked={selectionne}
                  onClick={() => definirTheme(valeur)}
                  className={`relative flex cursor-pointer flex-col gap-2.5 rounded-xl border p-3.5 text-left transition-colors ${
                    selectionne ? 'border-brand-700 bg-brand-50/40' : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${selectionne ? 'bg-brand-800 text-white' : 'bg-slate-100 text-slate-600'}`}>
                      <Icone className="h-4 w-4" aria-hidden="true" />
                    </span>
                    {selectionne && (
                      <span className="animer-battement flex h-5 w-5 items-center justify-center rounded-full bg-brand-700 text-white">
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <ApercuTheme theme={valeur} />
                  <div>
                    <p className={`text-[13px] font-semibold ${selectionne ? 'text-brand-800' : 'text-slate-800'}`}>
                      {t(`parametres.apparence.${valeur}`)}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-500">{t(`parametres.apparence.${valeur}Desc`)}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </Carte>

        {/* ------------------------------------------------------------------- Langue */}
        <Carte className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Languages className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {t('parametres.langue.titre')}
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">{t('parametres.langue.description')}</p>
          <div role="radiogroup" aria-label={t('parametres.langue.titre')} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {LANGUES_DISPONIBLES.map((code) => {
              const selectionne = langue === code
              return (
                <button
                  key={code}
                  type="button"
                  role="radio"
                  aria-checked={selectionne}
                  onClick={() => definirLangue(code)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                    selectionne ? 'border-brand-700 bg-brand-50/40' : 'border-slate-300 bg-white hover:border-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className={`text-[13px] font-semibold ${selectionne ? 'text-brand-800' : 'text-slate-800'}`}>
                      {t(`parametres.langue.${code}`)}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-slate-500">{t(`parametres.langue.${code}Desc`)}</p>
                  </div>
                  {selectionne ? (
                    <span className="animer-battement flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="h-5 w-5 shrink-0 rounded-full border border-slate-300" aria-hidden="true" />
                  )}
                </button>
              )
            })}
          </div>
          <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-500">
            {t('parametres.langue.note')}
          </p>
        </Carte>

        {/* ----------------------------------------------------------------- Sécurité */}
        <Carte className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {t('parametres.securite.changerTitre')}
          </h2>
          <form onSubmit={changerMotDePasse} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3" noValidate>
            <Champ label={t('parametres.securite.ancien')} obligatoire>
              <Entree type="password" value={ancien} onChange={(e) => setAncien(e.target.value)} autoComplete="current-password" />
            </Champ>
            <Champ label={t('parametres.securite.nouveau')} obligatoire aide={t('parametres.securite.nouveauAide')}>
              <Entree type="password" value={nouveau} onChange={(e) => setNouveau(e.target.value)} autoComplete="new-password" />
            </Champ>
            <Champ label={t('parametres.securite.confirmation')} obligatoire>
              <Entree type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="new-password" />
            </Champ>
            {erreurMdp && (
              <p className="sm:col-span-3 text-xs font-medium text-red-700" role="alert">{erreurMdp}</p>
            )}
            <div className="sm:col-span-3">
              <Bouton type="submit" chargement={chargementMdp} disabled={!ancien || !nouveau || !confirmation}>
                {t('parametres.securite.bouton')}
              </Bouton>
            </div>
          </form>
        </Carte>

        {/* ------------------------------------------------------------------ Session */}
        <Carte className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <UserRound className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {t('parametres.session.titre')}
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">{t('parametres.session.texte')}</p>
          <Bouton
            variante="secondaire"
            className="mt-3"
            onClick={() => {
              deconnexion()
              navigate('/accueil')
            }}
          >
            <LogOut className="h-4 w-4" />
            {t('parametres.session.bouton')}
          </Bouton>
        </Carte>

        {/* ------------------------------------------------------------- Zone de danger */}
        <Carte className="border-red-200 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {t('parametres.danger.titre')}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{t('parametres.danger.texte')}</p>
          <Bouton variante="dangerFantome" className="mt-3" onClick={() => setSuppressionOuverte(true)}>
            {t('parametres.danger.bouton')}
          </Bouton>
        </Carte>
      </div>

      <DialogueConfirmation
        ouvert={suppressionOuverte}
        surFermer={() => setSuppressionOuverte(false)}
        surConfirmer={supprimerCompte}
        titre={t('parametres.danger.dialogueTitre')}
        variante="danger"
        libelleConfirmation={t('parametres.danger.confirmer')}
        libelleAnnulation={t('commun.annuler')}
        message={
          <div className="space-y-2">
            <p>{t('parametres.danger.message1')}</p>
            <p>{t('parametres.danger.message2')}</p>
            <Entree
              type="password"
              placeholder={t('parametres.danger.placeholder')}
              value={motDePasseSuppression}
              onChange={(e) => setMotDePasseSuppression(e.target.value)}
              autoComplete="current-password"
              aria-label={t('parametres.danger.placeholder')}
            />
          </div>
        }
        chargement={chargementSuppression}
      />
    </div>
  )
}
