/** Profil : informations du compte. La personnalisation (thème, langue) et la
 * sécurité (mot de passe, déconnexion, suppression du compte) se règlent dans
 * la page Paramètres. */

import { useNavigate } from 'react-router-dom'
import { Settings } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useLangue } from '../../context/LangueContext'
import { Bouton, Carte, EnTetePage, Avatar, Badge } from '../../components/common/ui'
import { formatDate, initiales, nomComplet } from '../../utils/formats'
import { LIBELLES_ROLES, LIBELLES_STATUT_COMPTE } from '../../utils/roles'

export default function Profil() {
  const { utilisateur } = useAuth()
  const { t } = useLangue()
  const navigate = useNavigate()

  const badgeStatut = {
    ACTIF: 'succes',
    SUSPENDU: 'danger',
    EN_ATTENTE_VALIDATION: 'attention',
  }[utilisateur.statutCompte] || 'neutre'

  const lignes = [
    { libelle: t('profil.matricule'), valeur: utilisateur.matricule },
    { libelle: t('profil.email'), valeur: utilisateur.email, tronquer: true },
    { libelle: t('profil.filiere'), valeur: utilisateur.filiere?.nom || '—' },
    { libelle: t('profil.promotion'), valeur: utilisateur.promotion?.code || '—' },
    { libelle: t('profil.membreDepuis'), valeur: formatDate(utilisateur.dateInscription), pleine: true },
  ]

  return (
    <div className="mx-auto max-w-3xl">
      <EnTetePage titre={t('profil.titre')} description={t('profil.description')} />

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
              <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 text-[13px] sm:grid-cols-2">
                {lignes.map((ligne) => (
                  <div key={ligne.libelle} className={ligne.pleine ? 'flex gap-2 sm:col-span-2' : 'flex gap-2'}>
                    <dt className="text-slate-500">{ligne.libelle}</dt>
                    <dd className={ligne.tronquer ? 'min-w-0 truncate font-medium text-slate-800' : 'font-medium text-slate-800'}>
                      {ligne.valeur}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-400">
            {t('profil.note')}
          </p>
        </Carte>

        {/* Renvoi vers les paramètres */}
        <Carte className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Settings className="h-4 w-4 text-slate-400" aria-hidden="true" />
            {t('profil.actionsTitre')}
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">{t('profil.actionsTexte')}</p>
          <Bouton className="mt-3" onClick={() => navigate('/parametres')}>
            {t('profil.boutonParametres')}
          </Bouton>
        </Carte>
      </div>
    </div>
  )
}
