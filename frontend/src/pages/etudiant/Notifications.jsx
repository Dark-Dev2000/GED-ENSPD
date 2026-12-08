/** Notifications et annonces : deux onglets — notifications personnelles
 * (dépôts validés ou rejetés, nouveaux documents, avertissements, requêtes)
 * et annonces reçues des modérateurs et de l’administration. */

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell, Megaphone, CheckCheck, FileCheck2, FileX2, FilePlus2, AlertTriangle,
  Inbox, Megaphone as AnnonceIcone, ShieldQuestion, UserCheck, Clock,
} from 'lucide-react'
import { apiCommunication } from '../../api/communication'
import { useAuth } from '../../context/AuthContext'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Onglets, Badge, EtatVide, Chargement, EtatErreur, Carte, Avatar,
} from '../../components/common/ui'
import { extraireErreur } from '../../api/client'
import { dateRelative, formatDate } from '../../utils/formats'
import { LIBELLES_TYPE_NOTIFICATION } from '../../utils/roles'

const ICONE_PAR_TYPE = {
  DEPOT_VALIDE: { icone: FileCheck2, classe: 'bg-emerald-50 text-emerald-600' },
  DEPOT_REJETE: { icone: FileX2, classe: 'bg-red-50 text-red-600' },
  DEPOT_A_EXAMINER: { icone: Clock, classe: 'bg-amber-50 text-amber-600' },
  RELANCE_MODERATEUR: { icone: Clock, classe: 'bg-amber-50 text-amber-600' },
  NOUVEAU_DOCUMENT: { icone: FilePlus2, classe: 'bg-sky-50 text-sky-600' },
  ANNONCE: { icone: Megaphone, classe: 'bg-brand-50 text-brand-700' },
  AVERTISSEMENT: { icone: AlertTriangle, classe: 'bg-red-50 text-red-600' },
  REQUETE_ADMIN: { icone: ShieldQuestion, classe: 'bg-violet-50 text-violet-600' },
  REQUETE_TRAITEE: { icone: ShieldQuestion, classe: 'bg-violet-50 text-violet-600' },
  COMPTE_VALIDE: { icone: UserCheck, classe: 'bg-emerald-50 text-emerald-600' },
}

export default function Notifications() {
  const [onglet, setOnglet] = useState('notifications')
  const navigate = useNavigate()
  const toast = useToast()
  const { recharger: rechargerCompteur } = useApi(() => apiCommunication.compteurNonLues(), [])
  const { data, chargement, erreur, recharger } = useApi(
    () => (onglet === 'annonces' ? apiCommunication.annonces({ boite: 'recues', pageSize: 50 }) : apiCommunication.notifications({ pageSize: 50 })),
    [onglet]
  )
  const { data: annoncesEnvoi } = useApi(
    () => apiCommunication.annonces({ boite: 'envoyees', pageSize: 20 }),
    []
  )

  const marquerLue = async (n) => {
    if (n.lu) return
    try {
      await apiCommunication.marquerLue(n.id)
      recharger()
      rechargerCompteur()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  const toutMarquerLu = async () => {
    try {
      await apiCommunication.toutMarquerLu()
      toast.succes('Toutes les notifications sont marquées comme lues.')
      recharger()
      rechargerCompteur()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  const cliquerNotification = async (n) => {
    await marquerLue(n)
    if (n.lien && n.lien.startsWith('/')) navigate(n.lien)
  }

  const nonLues = data?.results?.filter((n) => !n.lu).length || 0

  return (
    <div className="mx-auto max-w-3xl">
      <EnTetePage
        titre="Notifications et annonces"
        description="Suivi de vos dépôts, des nouveaux documents qui vous sont destinés et des annonces officielles."
        actions={
          onglet === 'notifications' && nonLues > 0 ? (
            <Bouton variante="secondaire" onClick={toutMarquerLu}>
              <CheckCheck className="h-4 w-4" />
              Tout marquer comme lu
            </Bouton>
          ) : null
        }
      />

      <Onglets
        onglets={[
          { valeur: 'notifications', libelle: 'Notifications', compteur: nonLues || null },
          { valeur: 'annonces', libelle: 'Annonces' },
        ]}
        actif={onglet}
        surChangement={setOnglet}
        className="mb-5"
      />

      {chargement ? (
        <Chargement texte="Chargement…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : onglet === 'notifications' ? (
        data?.results?.length ? (
          <ul className="space-y-2.5">
            {data.results.map((n) => {
              const conf = ICONE_PAR_TYPE[n.type] || ICONE_PAR_TYPE.ANNONCE
              const Icone = conf.icone
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => cliquerNotification(n)}
                    className={`flex w-full cursor-pointer items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                      n.lu ? 'border-slate-200 bg-white hover:border-slate-300' : 'border-brand-200 bg-brand-50/60 hover:border-brand-300'
                    }`}
                  >
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${conf.classe}`}>
                      <Icone className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm ${n.lu ? 'font-medium text-slate-800' : 'font-semibold text-slate-900'}`}>{n.titre}</span>
                        {!n.lu && <span className="h-2 w-2 rounded-full bg-brand-600" aria-label="Non lue" />}
                        <Badge variante="neutre" className="ml-auto shrink-0">{LIBELLES_TYPE_NOTIFICATION[n.type] || n.type}</Badge>
                      </span>
                      <span className="mt-1 block text-[13px] leading-relaxed text-slate-600">{n.contenu}</span>
                      <span className="mt-1 block text-xs text-slate-400">{dateRelative(n.date)}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <EtatVide icone={Bell} titre="Aucune notification" description="Vous serez notifié ici des validations de dépôts, des nouveaux documents et des avertissements." />
        )
      ) : data?.results?.length ? (
        <ul className="space-y-3">
          {data.results.map((a) => (
            <li key={a.id}>
              <Carte className="p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <AnnonceIcone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">{a.titre}</h3>
                      <Badge variante="marque">
                        {a.typeCible === 'ECOLE' ? "Toute l’école" : a.typeCible === 'DEPARTEMENT' ? 'Département' : a.typeCible === 'FILIERE' ? 'Filière' : 'Promotion'}
                      </Badge>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-600">{a.contenu}</p>
                    <p className="mt-2 text-xs text-slate-400">
                      {a.auteur?.nomComplet} — {formatDate(a.datePublication)}
                    </p>
                  </div>
                </div>
              </Carte>
            </li>
          ))}
        </ul>
      ) : (
        <EtatVide icone={Megaphone} titre="Aucune annonce" description="Les annonces de votre département, filière et promotion apparaîtront ici." />
      )}
    </div>
  )
}
