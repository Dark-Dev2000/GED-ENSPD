/** Gestion des modérateurs : désigner (utilisateur + périmètre), révoquer. */

import { useState } from 'react'
import { Shield, ShieldOff, Plus } from 'lucide-react'
import { apiAdmin } from '../../api/admin'
import { apiReferentiels } from '../../api/referentiels'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Carte, EtatVide, Chargement, EtatErreur, Avatar, Badge,
  Liste, Champ,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { Modale } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { nomComplet, formatDate } from '../../utils/formats'
import { LIBELLES_ROLES } from '../../utils/roles'
import { LIBELLES_PERIMETRE } from '../../utils/roles'

function ModaleDesignation({ ouvert, surFermer, surSucces }) {
  const toast = useToast()
  const [utilisateurId, setUtilisateurId] = useState('')
  const [typePerimetre, setTypePerimetre] = useState('DEPARTEMENT')
  const [idCible, setIdCible] = useState('')
  const [chargement, setChargement] = useState(false)
  const { data: comptes } = useApi(() => apiAdmin.comptes({ pageSize: 50 }), [])
  const { data: departements } = useApi(() => apiReferentiels.departements(), [])
  const { data: filieres } = useApi(() => apiReferentiels.filieres(), [])

  const candidats = (comptes?.results || []).filter((c) => ['ETUDIANT', 'ENSEIGNANT', 'MODERATEUR'].includes(c.role))

  const soumettre = async () => {
    setChargement(true)
    try {
      await apiAdmin.designerModerateur({
        utilisateurId: Number(utilisateurId),
        typePerimetre,
        idCible: typePerimetre === 'TRONC_COMMUN' ? null : Number(idCible),
      })
      toast.succes('Modérateur désigné avec son périmètre.')
      surSucces()
    } catch (e) {
      const erreur = extraireErreur(e)
      toast.erreur(erreur.utilisateurId || erreur.typePerimetre || erreur.idCible || erreur.general)
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre="Désigner un modérateur">
      <div className="space-y-4">
        <Champ label="Utilisateur" obligatoire aide="Le rôle précédent de l’utilisateur est conservé : il est restauré en cas de révocation.">
          <Liste value={utilisateurId} onChange={(e) => setUtilisateurId(e.target.value)}>
            <option value="">Choisir un utilisateur…</option>
            {candidats.map((c) => (
              <option key={c.id} value={c.id}>
                {nomComplet(c)} — {LIBELLES_ROLES[c.role]} ({c.matricule})
              </option>
            ))}
          </Liste>
        </Champ>
        <Champ label="Type de périmètre" obligatoire>
          <Liste value={typePerimetre} onChange={(e) => { setTypePerimetre(e.target.value); setIdCible('') }}>
            <option value="DEPARTEMENT">{LIBELLES_PERIMETRE.DEPARTEMENT}</option>
            <option value="FILIERE">{LIBELLES_PERIMETRE.FILIERE}</option>
            <option value="TRONC_COMMUN">{LIBELLES_PERIMETRE.TRONC_COMMUN}</option>
          </Liste>
        </Champ>
        {typePerimetre !== 'TRONC_COMMUN' && (
          <Champ label={typePerimetre === 'DEPARTEMENT' ? 'Département' : 'Filière'} obligatoire>
            <Liste value={idCible} onChange={(e) => setIdCible(e.target.value)}>
              <option value="">Choisir…</option>
              {(typePerimetre === 'DEPARTEMENT' ? departements?.results || [] : filieres?.results || []).map((x) => (
                <option key={x.id} value={x.id}>{x.code} — {x.nom}</option>
              ))}
            </Liste>
          </Champ>
        )}
        <div className="flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
          <Bouton
            onClick={soumettre}
            chargement={chargement}
            disabled={!utilisateurId || (typePerimetre !== 'TRONC_COMMUN' && !idCible)}
          >
            <Plus className="h-4 w-4" />
            Désigner
          </Bouton>
        </div>
      </div>
    </Modale>
  )
}

export default function GestionModerateurs() {
  const toast = useToast()
  const { data, chargement, erreur, recharger } = useApi(() => apiAdmin.moderateurs(), [])
  const [designationOuverte, setDesignationOuverte] = useState(false)
  const [revocation, setRevocation] = useState(null)

  const moderateurs = data?.results || []

  const revoquer = async () => {
    try {
      await apiAdmin.revoquerModerateur(revocation.id)
      toast.succes(`${nomComplet(revocation)} n’est plus modérateur ; son rôle précédent a été restauré.`)
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  return (
    <div>
      <EnTetePage
        titre="Modérateurs"
        description="Désignez les modérateurs et définissez leur périmètre de contrôle : département, filière ou tronc commun."
        actions={
          <Bouton onClick={() => setDesignationOuverte(true)}>
            <Plus className="h-4 w-4" />
            Désigner un modérateur
          </Bouton>
        }
      />

      {chargement ? (
        <Chargement texte="Chargement des modérateurs…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : moderateurs.length === 0 ? (
        <EtatVide icone={Shield} titre="Aucun modérateur désigné" description="Désignez un premier modérateur pour couvrir un département." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {moderateurs.map((m) => (
            <Carte key={m.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar initiales={(m.nomComplet || '?').split(' ').map((x) => x.charAt(0)).join('').slice(0, 2).toUpperCase()} className="h-10 w-10" />
                  <div className="min-w-0 leading-tight">
                    <p className="truncate text-sm font-semibold text-slate-900">{nomComplet(m)}</p>
                    <p className="truncate text-xs text-slate-500">{m.matricule} — désigné le {formatDate(m.dateInscription)}</p>
                  </div>
                </div>
                <Bouton variante="dangerFantome" taille="sm" onClick={() => setRevocation(m)}>
                  <ShieldOff className="h-4 w-4" />
                  Révoquer
                </Bouton>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {m.perimetres?.length ? (
                  m.perimetres.map((p, i) => (
                    <Badge key={i} variante="marque">{p.libelle}</Badge>
                  ))
                ) : (
                  <Badge variante="attention">Sans périmètre — à définir</Badge>
                )}
              </div>
            </Carte>
          ))}
        </div>
      )}

      <ModaleDesignation
        ouvert={designationOuverte}
        surFermer={() => setDesignationOuverte(false)}
        surSucces={() => {
          setDesignationOuverte(false)
          recharger()
        }}
      />

      <DialogueConfirmation
        ouvert={Boolean(revocation)}
        surFermer={() => setRevocation(null)}
        surConfirmer={revoquer}
        titre="Révoquer ce modérateur ?"
        message={`${nomComplet(revocation)} retrouvera son rôle précédent (${revocation ? LIBELLES_ROLES[revocation.role] || 'étudiant' : ''}) et perdra l’accès à la bannette de validation.`}
        variante="danger"
        libelleConfirmation="Révoquer"
      />
    </div>
  )
}
