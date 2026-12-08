/** Gestion des comptes : recherche, création, changement de rôle, validation
 * des comptes enseignants en attente, suspension, réactivation, suppression. */

import { useState } from 'react'
import { Search, UserPlus, CheckCircle2, PauseCircle, PlayCircle, Trash2, UserCheck } from 'lucide-react'
import { apiAdmin } from '../../api/admin'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, EnTetePage, Tableau, Badge, EtatVide, Chargement, EtatErreur, Avatar, Entree, Liste, Champ,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { Modale } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { nomComplet, formatDate, initiales } from '../../utils/formats'
import { LIBELLES_ROLES, LIBELLES_STATUT_COMPTE } from '../../utils/roles'

const BADGE_STATUT = {
  ACTIF: { variante: 'succes' },
  SUSPENDU: { variante: 'danger' },
  EN_ATTENTE_VALIDATION: { variante: 'attention' },
  SUPPRIME: { variante: 'neutre' },
}

function ModaleCreation({ ouvert, surFermer, surSucces }) {
  const toast = useToast()
  const [donnees, setDonnees] = useState({ prenom: '', nom: '', matricule: '', email: '', motDePasse: '', role: 'ENSEIGNANT' })
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState(null)

  const maj = (cle, valeur) => setDonnees((d) => ({ ...d, [cle]: valeur }))

  const soumettre = async () => {
    setChargement(true)
    setErreur(null)
    try {
      await apiAdmin.creerCompte(donnees)
      toast.succes(`Compte ${LIBELLES_ROLES[donnees.role]} créé pour ${donnees.prenom} ${donnees.nom}.`)
      surSucces()
    } catch (e) {
      const erreurs = extraireErreur(e)
      setErreur(Object.entries(erreurs).filter(([c]) => c !== 'general').map(([c, m]) => `${c} : ${m}`).join(' ') || erreurs.general)
    } finally {
      setChargement(false)
    }
  }

  return (
    <Modale ouvert={ouvert} surFermer={surFermer} titre="Créer un compte">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Champ label="Prénom" obligatoire><Entree value={donnees.prenom} onChange={(e) => maj('prenom', e.target.value)} /></Champ>
        <Champ label="Nom" obligatoire><Entree value={donnees.nom} onChange={(e) => maj('nom', e.target.value)} /></Champ>
        <Champ label="Matricule" obligatoire><Entree value={donnees.matricule} onChange={(e) => maj('matricule', e.target.value)} placeholder="ENS-0046" /></Champ>
        <Champ label="E-mail" obligatoire><Entree type="email" value={donnees.email} onChange={(e) => maj('email', e.target.value)} placeholder="prenom.nom@enspd.cm" /></Champ>
        <Champ label="Rôle" obligatoire>
          <Liste value={donnees.role} onChange={(e) => maj('role', e.target.value)}>
            {Object.entries(LIBELLES_ROLES).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </Liste>
        </Champ>
        <Champ label="Mot de passe initial" obligatoire aide="8 caractères minimum ; à communiquer de manière sûre.">
          <Entree value={donnees.motDePasse} onChange={(e) => maj('motDePasse', e.target.value)} />
        </Champ>
        {erreur && <p className="sm:col-span-2 text-xs font-medium text-red-700" role="alert">{erreur}</p>}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Bouton variante="secondaire" onClick={surFermer} disabled={chargement}>Annuler</Bouton>
        <Bouton onClick={soumettre} chargement={chargement} disabled={!donnees.prenom || !donnees.nom || !donnees.matricule || !donnees.email || donnees.motDePasse.length < 8}>
          <UserPlus className="h-4 w-4" />
          Créer le compte
        </Bouton>
      </div>
    </Modale>
  )
}

export default function GestionComptes() {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [filtreRole, setFiltreRole] = useState('')
  const [filtreStatut, setFiltreStatut] = useState('')
  const { data, chargement, erreur, recharger } = useApi(
    () => apiAdmin.comptes({ q: q || undefined, role: filtreRole || undefined, statut: filtreStatut || undefined, pageSize: 50 }),
    [q, filtreRole, filtreStatut]
  )
  const [creationOuverte, setCreationOuverte] = useState(false)
  const [suppression, setSuppression] = useState(null)

  const comptes = data?.results || []

  const majCompte = async (compte, donnees, message) => {
    try {
      await apiAdmin.majCompte(compte.id, donnees)
      toast.succes(message)
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  const validerEnseignant = async (compte) => {
    try {
      await apiAdmin.validerEnseignant(compte.id)
      toast.succes(`Compte enseignant de ${nomComplet(compte)} validé.`)
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  const supprimer = async () => {
    try {
      await apiAdmin.supprimerCompte(suppression.id)
      toast.succes(`Compte de ${nomComplet(suppression)} supprimé.`)
      recharger()
    } catch (e) {
      toast.erreur(extraireErreur(e).general)
    }
  }

  return (
    <div>
      <EnTetePage
        titre="Comptes"
        description="Attribution des rôles, validation des enseignants, suspensions et suppressions de comptes."
        actions={
          <Bouton onClick={() => setCreationOuverte(true)}>
            <UserPlus className="h-4 w-4" />
            Créer un compte
          </Bouton>
        }
      />

      {/* Filtres */}
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Entree
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nom, matricule, e-mail…"
            className="pl-9"
            aria-label="Rechercher un compte"
          />
        </div>
        <div className="w-full sm:w-48">
          <Liste value={filtreRole} onChange={(e) => setFiltreRole(e.target.value)} aria-label="Filtre par rôle">
            <option value="">Tous les rôles</option>
            {Object.entries(LIBELLES_ROLES).map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </Liste>
        </div>
        <div className="w-full sm:w-48">
          <Liste value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value)} aria-label="Filtre par statut">
            <option value="">Tous les statuts</option>
            {Object.entries(LIBELLES_STATUT_COMPTE).filter(([code]) => code !== 'SUPPRIME').map(([code, libelle]) => (
              <option key={code} value={code}>{libelle}</option>
            ))}
          </Liste>
        </div>
      </div>

      {chargement ? (
        <Chargement texte="Chargement des comptes…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : comptes.length === 0 ? (
        <EtatVide icone={Search} titre="Aucun compte trouvé" description="Ajustez la recherche ou les filtres." />
      ) : (
        <Tableau entetes={['Utilisateur', 'Matricule', 'Rôle', 'Statut', 'Actions']}>
          {comptes.map((c) => {
            const badge = BADGE_STATUT[c.statutCompte] || BADGE_STATUT.neutre
            const soiMeme = c.role === 'ADMINISTRATEUR'
            return (
              <tr key={c.id} className="transition-colors hover:bg-slate-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar initiales={initiales(c.prenom, c.nom)} className="h-8 w-8" />
                    <div className="leading-tight">
                      <p className="font-medium text-slate-800">{nomComplet(c)}</p>
                      <p className="text-xs text-slate-400">{c.email} — inscrit {formatDate(c.dateInscription)}</p>
                    </div>
                  </div>
                </td>
                <td data-label="Matricule" className="px-4 py-3 font-mono text-[13px] text-slate-600">{c.matricule}</td>
                <td data-label="Rôle" className="px-4 py-3">
                  <div className="w-full sm:w-40">
                    <Liste
                      value={c.role}
                      onChange={(e) => majCompte(c, { role: e.target.value }, `Rôle de ${nomComplet(c)} changé en ${LIBELLES_ROLES[e.target.value]}.`)}
                      disabled={soiMeme}
                      className="py-1.5 text-[13px]"
                      aria-label={`Rôle de ${nomComplet(c)}`}
                    >
                      {Object.entries(LIBELLES_ROLES).map(([code, libelle]) => (
                        <option key={code} value={code}>{libelle}</option>
                      ))}
                    </Liste>
                  </div>
                </td>
                <td data-label="Statut" className="px-4 py-3">
                  <div className="flex flex-col gap-1.5">
                    <Badge variante={badge.variante}>{LIBELLES_STATUT_COMPTE[c.statutCompte]}</Badge>
                    {c.role === 'ENSEIGNANT' && c.statutCompte === 'EN_ATTENTE_VALIDATION' && (
                      <Bouton taille="sm" onClick={() => validerEnseignant(c)}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valider
                      </Bouton>
                    )}
                  </div>
                </td>
                <td data-label="Actions" className="px-4 py-3">
                  <div className="flex flex-wrap gap-1.5">
                    {c.statutCompte === 'ACTIF' && (
                      <Bouton
                        variante="secondaire"
                        taille="sm"
                        disabled={soiMeme}
                        onClick={() => majCompte(c, { statutCompte: 'SUSPENDU' }, `Compte de ${nomComplet(c)} suspendu.`)}
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Suspendre
                      </Bouton>
                    )}
                    {c.statutCompte === 'SUSPENDU' && (
                      <Bouton
                        taille="sm"
                        onClick={() => majCompte(c, { statutCompte: 'ACTIF' }, `Compte de ${nomComplet(c)} réactivé.`)}
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Réactiver
                      </Bouton>
                    )}
                    {c.statutCompte === 'EN_ATTENTE_VALIDATION' && c.role !== 'ENSEIGNANT' && (
                      <Bouton
                        taille="sm"
                        onClick={() => majCompte(c, { statutCompte: 'ACTIF' }, `Compte de ${nomComplet(c)} activé.`)}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Activer
                      </Bouton>
                    )}
                    <Bouton variante="dangerFantome" taille="sm" disabled={soiMeme} onClick={() => setSuppression(c)} aria-label={`Supprimer le compte de ${nomComplet(c)}`}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Bouton>
                  </div>
                </td>
              </tr>
            )
          })}
        </Tableau>
      )}

      <ModaleCreation
        ouvert={creationOuverte}
        surFermer={() => setCreationOuverte(false)}
        surSucces={() => {
          setCreationOuverte(false)
          recharger()
        }}
      />

      <DialogueConfirmation
        ouvert={Boolean(suppression)}
        surFermer={() => setSuppression(null)}
        surConfirmer={supprimer}
        titre={`Supprimer le compte de ${suppression ? nomComplet(suppression) : ''} ?`}
        variante="danger"
        libelleConfirmation="Supprimer le compte"
        message={`L’utilisateur n’aura plus accès à la plateforme. Ses dépôts restent en ligne et seront traités par l’administration. Cette action est réversible uniquement par restauration directe en base — en production, préférez la suspension si le doute persiste.`}
      />
    </div>
  )
}
