/** Profil et paramètres : informations du compte, changement de mot de passe,
 * suppression du compte (avec confirmation) et déconnexion. */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Trash2, KeyRound, UserRound } from 'lucide-react'
import { apiAuth } from '../../api/auth'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, Carte, EnTetePage, Champ, Entree, Avatar, Badge,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { formatDate, initiales, nomComplet } from '../../utils/formats'
import { LIBELLES_ROLES, LIBELLES_STATUT_COMPTE } from '../../utils/roles'

export default function Profil() {
  const { utilisateur, deconnexion, majUtilisateur } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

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
      toast.succes('Mot de passe mis à jour.')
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
      toast.info('Votre compte a été supprimé. Vos dépôts restent sur la plateforme et seront traités par l’administration.')
      deconnexion()
      navigate('/accueil')
    } catch (err) {
      toast.erreur(extraireErreur(err).general)
      setChargementSuppression(false)
    }
  }

  const badgeStatut = {
    ACTIF: 'succes',
    SUSPENDU: 'danger',
    EN_ATTENTE_VALIDATION: 'attention',
  }[utilisateur.statutCompte] || 'neutre'

  return (
    <div className="mx-auto max-w-3xl">
      <EnTetePage titre="Profil et paramètres" description="Votre compte, votre sécurité et vos préférences." />

      <div className="space-y-5">
        {/* Informations du compte */}
        <Carte className="p-5">
          <div className="flex items-start gap-4">
            <Avatar initiales={initiales(utilisateur.prenom, utilisateur.nom)} className="h-14 w-14 text-base" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-slate-900">{nomComplet(utilisateur)}</h2>
                <Badge variante="marque">{LIBELLES_ROLES[utilisateur.role]}</Badge>
                <Badge variante={badgeStatut}>{LIBELLES_STATUT_COMPTE[utilisateur.statutCompte]}</Badge>
              </div>
              <dl className="mt-3 grid gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
                <div className="flex gap-2">
                  <dt className="text-slate-500">Matricule :</dt>
                  <dd className="font-medium text-slate-800">{utilisateur.matricule}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">E-mail :</dt>
                  <dd className="truncate font-medium text-slate-800">{utilisateur.email}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">Filière :</dt>
                  <dd className="font-medium text-slate-800">{utilisateur.filiere?.nom || '—'}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="text-slate-500">Promotion :</dt>
                  <dd className="font-medium text-slate-800">{utilisateur.promotion?.code || '—'}</dd>
                </div>
                <div className="flex gap-2 sm:col-span-2">
                  <dt className="text-slate-500">Membre depuis :</dt>
                  <dd className="font-medium text-slate-800">{formatDate(utilisateur.dateInscription)}</dd>
                </div>
              </dl>
            </div>
          </div>
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-400">
            Le rôle est déduit du compte : il est attribué par l’administration et ne peut pas être modifié ici.
            Les modifications de nom se font auprès de l’administration de la plateforme.
          </p>
        </Carte>

        {/* Changement de mot de passe */}
        <Carte className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Changer de mot de passe
          </h2>
          <form onSubmit={changerMotDePasse} className="mt-4 grid gap-4 sm:grid-cols-3" noValidate>
            <Champ label="Mot de passe actuel" obligatoire>
              <Entree type="password" value={ancien} onChange={(e) => setAncien(e.target.value)} autoComplete="current-password" />
            </Champ>
            <Champ label="Nouveau mot de passe" obligatoire aide="8 caractères minimum.">
              <Entree type="password" value={nouveau} onChange={(e) => setNouveau(e.target.value)} autoComplete="new-password" />
            </Champ>
            <Champ label="Confirmation" obligatoire>
              <Entree type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="new-password" />
            </Champ>
            {erreurMdp && (
              <p className="sm:col-span-3 text-xs font-medium text-red-700" role="alert">{erreurMdp}</p>
            )}
            <div className="sm:col-span-3">
              <Bouton type="submit" chargement={chargementMdp} disabled={!ancien || !nouveau || !confirmation}>
                Mettre à jour le mot de passe
              </Bouton>
            </div>
          </form>
        </Carte>

        {/* Session */}
        <Carte className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <UserRound className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Session
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">
            Votre session est sécurisée par un jeton d’accès expirant automatiquement, renouvelé en arrière-plan.
          </p>
          <Bouton
            variante="secondaire"
            className="mt-3"
            onClick={() => {
              deconnexion()
              navigate('/accueil')
            }}
          >
            <LogOut className="h-4 w-4" />
            Se déconnecter
          </Bouton>
        </Carte>

        {/* Danger zone */}
        <Carte className="border-red-200 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Supprimer mon compte
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
            Cette action retire votre accès à la plateforme. Les documents que vous avez déposés restent
            publiés ou en attente et seront traités par l’administration.
          </p>
          <Bouton variante="dangerFantome" className="mt-3" onClick={() => setSuppressionOuverte(true)}>
            Supprimer définitivement mon compte
          </Bouton>
        </Carte>
      </div>

      <DialogueConfirmation
        ouvert={suppressionOuverte}
        surFermer={() => setSuppressionOuverte(false)}
        surConfirmer={supprimerCompte}
        titre="Supprimer votre compte ?"
        variante="danger"
        libelleConfirmation="Supprimer définitivement"
        message={
          <div className="space-y-2">
            <p>Cette action est <strong>irréversible</strong> : votre accès à la plateforme sera retiré.</p>
            <p>Pour confirmer, votre mot de passe est demandé.</p>
            <Entree
              type="password"
              placeholder="Mot de passe actuel"
              value={motDePasseSuppression}
              onChange={(e) => setMotDePasseSuppression(e.target.value)}
              autoComplete="current-password"
              aria-label="Mot de passe de confirmation"
            />
          </div>
        }
        chargement={chargementSuppression}
      />
    </div>
  )
}
