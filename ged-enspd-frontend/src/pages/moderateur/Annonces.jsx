/** Annonces : création ciblée (enseignant, modérateur, administrateur) et
 * consultation. Le modérateur est limité à son périmètre ; l’administrateur
 * peut cibler toute l’école et gérer toutes les annonces. */

import { useEffect, useMemo, useState } from 'react'
import { Megaphone, Trash2, Send } from 'lucide-react'
import { apiCommunication } from '../../api/communication'
import { apiReferentiels } from '../../api/referentiels'
import { useAuth } from '../../context/AuthContext'
import { useApi } from '../../hooks/useApi'
import { useToast } from '../../context/ToastContext'
import {
  Bouton, Carte, EnTetePage, Onglets, Champ, Entree, ZoneTexte, Liste, Badge,
  EtatVide, Chargement, EtatErreur,
} from '../../components/common/ui'
import { DialogueConfirmation } from '../../components/common/Modal'
import { extraireErreur } from '../../api/client'
import { formatDate } from '../../utils/formats'
import { LIBELLES_TYPE_CIBLE, LIBELLES_ROLES } from '../../utils/roles'

export default function Annonces() {
  const { utilisateur } = useAuth()
  const toast = useToast()
  const admin = utilisateur.role === 'ADMINISTRATEUR'

  const [onglet, setOnglet] = useState('recues')
  const [titre, setTitre] = useState('')
  const [contenu, setContenu] = useState('')
  const [typeCible, setTypeCible] = useState('')
  const [idCible, setIdCible] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [suppression, setSuppression] = useState(null)
  const [chargementEnvoi, setChargementEnvoi] = useState(false)

  const { data, chargement, erreur, recharger } = useApi(
    () => apiCommunication.annonces({ boite: onglet, pageSize: 50 }),
    [onglet]
  )
  const { data: departements } = useApi(() => apiReferentiels.departements(), [])
  const { data: filieres } = useApi(() => apiReferentiels.filieres(), [])
  const { data: promotions } = useApi(() => apiReferentiels.promotions(), [])

  const ciblesAutorisees = admin ? ['ECOLE', 'DEPARTEMENT', 'FILIERE', 'PROMOTION'] : ['DEPARTEMENT', 'FILIERE', 'PROMOTION']

  useEffect(() => {
    if (!ciblesAutorisees.includes(typeCible)) setTypeCible('')
  }, [typeCible, admin]) // eslint-disable-line react-hooks/exhaustive-deps

  const optionsCible = useMemo(() => {
    if (typeCible === 'DEPARTEMENT') return departements?.results?.map((d) => ({ valeur: d.id, libelle: `${d.code} — ${d.nom}` })) || []
    if (typeCible === 'FILIERE') return filieres?.results?.map((f) => ({ valeur: f.id, libelle: f.nom })) || []
    if (typeCible === 'PROMOTION') return promotions?.results?.map((p) => ({ valeur: p.id, libelle: p.code })) || []
    return []
  }, [typeCible, departements, filieres, promotions])

  const publier = async (e) => {
    e.preventDefault()
    setChargementEnvoi(true)
    try {
      await apiCommunication.creerAnnonce({ titre: titre.trim(), contenu: contenu.trim(), typeCible, idCible: idCible || null })
      toast.succes('Annonce publiée : les utilisateurs de la cible sont notifiés.')
      setTitre('')
      setContenu('')
      setTypeCible('')
      setIdCible('')
      setOnglet('envoyees')
      recharger()
    } catch (err) {
      const erreur = extraireErreur(err)
      toast.erreur(erreur.titre || erreur.contenu || erreur.typeCible || erreur.idCible || erreur.general)
    } finally {
      setChargementEnvoi(false)
    }
  }

  const supprimerAnnonce = async () => {
    try {
      await apiCommunication.supprimerAnnonce(suppression.id)
      toast.succes('Annonce supprimée.')
      recharger()
    } catch (err) {
      toast.erreur(extraireErreur(err).general)
    }
  }

  const annonces = data?.results || []
  const peutCreer = ['ENSEIGNANT', 'MODERATEUR', 'ADMINISTRATEUR'].includes(utilisateur.role)

  return (
    <div>
      <EnTetePage
        titre="Annonces"
        description={
          admin
            ? 'Publiez des annonces vers n’importe quel groupe et gérez toutes les annonces de la plateforme.'
            : 'Publiez des annonces à un groupe de votre périmètre ; les utilisateurs ciblés sont notifiés.'
        }
      />

      {peutCreer && (
        <Carte className="mb-6 p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Send className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Nouvelle annonce
          </h2>
          <form onSubmit={publier} className="mt-4 space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Champ label="Titre" obligatoire>
                <Entree value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Ex. : Changement de salle du cours de jeudi" maxLength={150} />
              </Champ>
              <div className="grid grid-cols-2 gap-3">
                <Champ label="Cible" obligatoire>
                  <Liste value={typeCible} onChange={(e) => { setTypeCible(e.target.value); setIdCible('') }}>
                    <option value="">Choisir…</option>
                    {ciblesAutorisees.map((c) => (
                      <option key={c} value={c}>{LIBELLES_TYPE_CIBLE[c]}</option>
                    ))}
                  </Liste>
                </Champ>
                <Champ label="Groupe ciblé" obligatoire={typeCible !== 'ECOLE' && Boolean(typeCible)}>
                  <Liste value={idCible} onChange={(e) => setIdCible(e.target.value)} disabled={typeCible === 'ECOLE' || !typeCible}>
                    <option value={typeCible === 'ECOLE' ? '' : ''}>{typeCible === 'ECOLE' ? 'Toute l’école' : typeCible ? 'Choisir…' : '—'}</option>
                    {optionsCible.map((o) => (
                      <option key={o.valeur} value={o.valeur}>{o.libelle}</option>
                    ))}
                  </Liste>
                </Champ>
              </div>
            </div>
            <Champ label="Contenu" obligatoire>
              <ZoneTexte value={contenu} onChange={(e) => setContenu(e.target.value)} placeholder="Rédigez l’annonce : contexte, horaires, consignes…" maxLength={2000} />
            </Champ>
            <div className="flex justify-end">
              <Bouton type="submit" chargement={chargementEnvoi} disabled={!titre.trim() || !contenu.trim() || !typeCible || (typeCible !== 'ECOLE' && !idCible)}>
                <Megaphone className="h-4 w-4" />
                Publier l’annonce
              </Bouton>
            </div>
          </form>
        </Carte>
      )}

      <Onglets
        onglets={[
          { valeur: 'recues', libelle: 'Reçues' },
          { valeur: 'envoyees', libelle: 'Mes publications' },
          ...(admin ? [{ valeur: 'toutes', libelle: 'Toutes' }] : []),
        ]}
        actif={onglet}
        surChangement={setOnglet}
        className="mb-5"
      />

      {chargement ? (
        <Chargement texte="Chargement des annonces…" />
      ) : erreur ? (
        <EtatErreur message={extraireErreur(erreur).general} surReessayer={recharger} />
      ) : annonces.length === 0 ? (
        <EtatVide icone={Megaphone} titre="Aucune annonce" description={onglet === 'recues' ? 'Les annonces de votre département, filière et promotion apparaîtront ici.' : 'Vous n’avez publié aucune annonce.'} />
      ) : (
        <div className="space-y-3">
          {annonces.map((a) => (
            <Carte key={a.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{a.titre}</h3>
                    <Badge variante="marque">{LIBELLES_TYPE_CIBLE[a.typeCible] || a.typeCible}</Badge>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-slate-600">{a.contenu}</p>
                  <p className="mt-2 text-xs text-slate-400">
                    {a.auteur?.nomComplet} ({LIBELLES_ROLES[a.auteur?.role] || ''}) — {formatDate(a.datePublication)}
                  </p>
                </div>
                {(admin || a.auteurId === utilisateur.id) && (
                  <Bouton variante="dangerFantome" taille="sm" onClick={() => setSuppression(a)} aria-label="Supprimer l’annonce">
                    <Trash2 className="h-4 w-4" />
                  </Bouton>
                )}
              </div>
            </Carte>
          ))}
        </div>
      )}

      <DialogueConfirmation
        ouvert={Boolean(suppression)}
        surFermer={() => setSuppression(null)}
        surConfirmer={supprimerAnnonce}
        titre="Supprimer cette annonce ?"
        message={`« ${suppression?.titre} » ne sera plus visible dans le fil des utilisateurs.`}
        variante="danger"
        libelleConfirmation="Supprimer"
      />
    </div>
  )
}
