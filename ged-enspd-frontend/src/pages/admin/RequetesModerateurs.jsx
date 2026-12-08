/** Requêtes des modérateurs : suggestions de suppression de documents et de
 * comptes, à accepter ou refuser avec motif. L’exécution est faite par
 * l’API (suppression du document ou du compte) et l’émetteur est notifié. */

import { useState } from 'react'
import { Inbox, FileX2, UserX, Check, X } from 'lucide-react'
import { apiAdmin } from '../../api/admin'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Onglets, Badge, EtatVide, Chargement, EtatErreur, Carte, ZoneTexte, Champ,
} from '../../components/common/ui'
import { extraireErreur } from '../../api/client'
import { dateRelative } from '../../utils/formats'
import { LIBELLES_TYPE_REQUETE, LIBELLES_STATUT_REQUETE } from '../../utils/roles'

function CarteRequete({ requete, surAccepter, surRefuser }) {
  const enAttente = requete.statut === 'EN_ATTENTE'
  return (
    <Carte className="p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-3">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${requete.type === 'SUPPRESSION_DOCUMENT' ? 'bg-brand-50 text-brand-700' : 'bg-violet-50 text-violet-700'}`}>
            {requete.type === 'SUPPRESSION_DOCUMENT' ? <FileX2 className="h-5 w-5" aria-hidden="true" /> : <UserX className="h-5 w-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variante={requete.type === 'SUPPRESSION_DOCUMENT' ? 'marque' : 'info'}>
                {LIBELLES_TYPE_REQUETE[requete.type]}
              </Badge>
              <Badge variante={requete.statut === 'EN_ATTENTE' ? 'attention' : requete.statut === 'TRAITEE' ? 'succes' : 'danger'}>
                {LIBELLES_STATUT_REQUETE[requete.statut]}
              </Badge>
            </div>
            <p className="mt-1.5 text-sm text-slate-800">
              <span className="font-medium">{requete.cibleLabel}</span>
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
              Motif de l’émetteur : {requete.motif}
            </p>
            <p className="mt-1.5 text-xs text-slate-400">
              Émise par {requete.emetteur?.nomComplet} — {dateRelative(requete.date)}
              {requete.traiteePar && ` — traitée par ${requete.traiteePar.nomComplet}`}
            </p>
            {requete.decisionMotif && (
              <p className="mt-1.5 text-[13px] text-slate-500">
                Décision : {requete.decisionAdmin === 'ACCEPTA' ? 'acceptée' : 'refusée'} — {requete.decisionMotif}
              </p>
            )}
          </div>
        </div>
        {enAttente && (
          <div className="flex items-center gap-2 sm:shrink-0">
            <Bouton taille="sm" onClick={surAccepter}>
              <Check className="h-4 w-4" />
              Accepter
            </Bouton>
            <Bouton variante="danger" taille="sm" onClick={surRefuser}>
              <X className="h-4 w-4" />
              Refuser
            </Bouton>
          </div>
        )}
      </div>
    </Carte>
  )
}

export default function RequetesModerateurs() {
  const toast = useToast()
  const [statut, setStatut] = useState('EN_ATTENTE')
  const [action, setAction] = useState(null) // { requete, acceptee }
  const [motif, setMotif] = useState('')
  const [chargementTraitement, setChargementTraitement] = useState(false)

  const { data, chargement, erreur, recharger } = useApi(() => apiAdmin.requetes({ statut, pageSize: 50 }), [statut])
  const requetes = data?.results || []

  const traiter = async () => {
    setChargementTraitement(true)
    try {
      await apiAdmin.traiterRequete(action.requete.id, { acceptee: action.acceptee, motif: motif.trim() })
      toast.succes(
        action.acceptee
          ? 'Requête acceptée : la suppression a été exécutée et l’émetteur notifié.'
          : 'Requête refusée : l’émetteur est notifié du motif.'
      )
      setAction(null)
      setMotif('')
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).motif || extraireErreur(e).general)
    } finally {
      setChargementTraitement(false)
    }
  }

  return (
    <div>
      <EnTetePage
        titre="Requêtes des modérateurs"
        description="Suggestions de suppression de documents et de comptes : décidez en connaissance de cause, avec motif."
      />

      <Onglets
        onglets={[
          { valeur: 'EN_ATTENTE', libelle: 'En attente', compteur: statut === 'EN_ATTENTE' ? (data?.count ?? null) : null },
          { valeur: 'TRAITEE', libelle: 'Acceptées' },
          { valeur: 'REJETEE', libelle: 'Refusées' },
        ]}
        actif={statut}
        surChangement={setStatut}
        className="mb-5"
      />

      {chargement ? (
        <Chargement texte="Chargement des requêtes…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : requetes.length === 0 ? (
        <EtatVide
          icone={Inbox}
          titre="Aucune requête dans cet onglet"
          description="Les suggestions de suppression émises par les modérateurs arriveront ici."
        />
      ) : (
        <div className="space-y-3">
          {requetes.map((r) => (
            <CarteRequete
              key={r.id}
              requete={r}
              surAccepter={() => setAction({ requete: r, acceptee: true })}
              surRefuser={() => setAction({ requete: r, acceptee: false })}
            />
          ))}
        </div>
      )}

      {/* Confirmation avec motif */}
      {action && (
        <Carte className="mt-5 border-brand-200 bg-brand-50/40 p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            {action.acceptee ? 'Accepter la requête' : 'Refuser la requête'} — {action.requete.cibleLabel}
          </h2>
          <p className="mt-1 text-[13px] text-slate-600">
            {action.acceptee
              ? 'La suppression sera exécutée immédiatement (document retiré de la plateforme ou compte désactivé).'
              : 'Le motif du refus est obligatoire et sera transmis à l’émetteur de la requête.'}
          </p>
          <Champ
            className="mt-3"
            label={action.acceptee ? 'Motif (facultatif)' : 'Motif du refus'}
            obligatoire={!action.acceptee}
            erreur={motif.length > 0 && motif.trim().length < 3 && !action.acceptee ? 'Au moins 3 caractères.' : null}
          >
            <ZoneTexte value={motif} onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : document sans valeur, doublon confirmé…" />
          </Champ>
          <div className="mt-4 flex justify-end gap-2">
            <Bouton variante="secondaire" onClick={() => { setAction(null); setMotif('') }} disabled={chargement}>
              Annuler
            </Bouton>
            <Bouton
              variante={action.acceptee ? 'primaire' : 'danger'}
              chargement={chargementTraitement}
              onClick={traiter}
              disabled={!action.acceptee && motif.trim().length < 3}
            >
              {action.acceptee ? 'Accepter et exécuter' : 'Refuser'}
            </Bouton>
          </div>
        </Carte>
      )}
    </div>
  )
}
