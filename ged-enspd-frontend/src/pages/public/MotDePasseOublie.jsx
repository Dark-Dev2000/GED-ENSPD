/** Mot de passe oublié : envoi d’un lien de réinitialisation.
 * En mode simulé, l’e-mail n’est pas réellement envoyé (le message le précise). */

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { FileStack, CheckCircle2, MailCheck } from 'lucide-react'
import { Bouton, Champ, Entree, Carte } from '../../components/common/ui'
import { apiAuth } from '../../api/auth'
import { extraireErreur } from '../../api/client'

export default function MotDePasseOublie() {
  const [email, setEmail] = useState('')
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState(null)
  const [envoye, setEnvoye] = useState(false)

  const soumettre = async (e) => {
    e.preventDefault()
    setChargement(true)
    setErreur(null)
    try {
      await apiAuth.motDePasseOublie(email.trim())
      setEnvoye(true)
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
          <Link to="/connexion" className="text-sm font-medium text-brand-700 hover:underline underline-offset-4">
            Retour à la connexion
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <Carte className="w-full max-w-md p-6">
          {envoye ? (
            <div className="text-center">
              <MailCheck className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
              <h1 className="mt-3 text-lg font-semibold text-slate-900">Vérifiez votre boîte de réception</h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Si un compte existe pour <strong>{email}</strong>, un lien de réinitialisation vient d’être envoyé.
                <span className="mt-2 block rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
                  Mode démonstration : l’envoi d’e-mails sera assuré par le back-end Django. Utilisez pour l’instant
                  les comptes de démonstration de la page de connexion.
                </span>
              </p>
              <Link to="/connexion" className="mt-5 inline-block">
                <Bouton>Retour à la connexion</Bouton>
              </Link>
            </div>
          ) : (
            <>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">Mot de passe oublié</h1>
              <p className="mt-1 text-sm text-slate-500">
                Indiquez l’adresse e-mail associée à votre compte : vous recevrez un lien de réinitialisation.
              </p>
              <form onSubmit={soumettre} className="mt-5 space-y-4" noValidate>
                {erreur && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
                    {erreur}
                  </div>
                )}
                <Champ label="Adresse e-mail" obligatoire pour="email">
                  <Entree
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="prenom.nom@enspd.cm"
                    autoComplete="email"
                  />
                </Champ>
                <Bouton type="submit" chargement={chargement} className="w-full">
                  Envoyer le lien de réinitialisation
                </Bouton>
              </form>
              <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Le lien expire après 24 heures et ne modifie jamais votre mot de passe sans votre action.
              </p>
            </>
          )}
        </Carte>
      </main>
    </div>
  )
}
