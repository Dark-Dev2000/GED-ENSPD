/** Fil de commentaires d’un document avec ajout et signalement d’un commentaire. */

import { useState } from 'react'
import { MessageSquare, Flag } from 'lucide-react'
import { apiDocuments } from '../../api/documents'
import { useToast } from '../../context/ToastContext'
import { Bouton, Champ, ZoneTexte, Avatar, Badge, EtatVide } from '../common/ui'
import { Modale } from '../common/Modal'
import { dateRelative } from '../../utils/formats'
import { extraireErreur } from '../../api/client'

export function Commentaires({ documentId, commentaires, peutCommenter, surAjout }) {
  const toast = useToast()
  const [contenu, setContenu] = useState('')
  const [chargement, setChargement] = useState(false)
  const [signalement, setSignalement] = useState(null)
  const [motifSignalement, setMotifSignalement] = useState('')
  const [envoiSignalement, setEnvoiSignalement] = useState(false)

  const publier = async (e) => {
    e.preventDefault()
    if (!contenu.trim()) return
    setChargement(true)
    try {
      await apiDocuments.ajouterCommentaire(documentId, contenu.trim())
      setContenu('')
      toast.succes('Commentaire publié.')
      surAjout()
    } catch (erreurRequete) {
      toast.erreur(extraireErreur(erreurRequete).contenu || extraireErreur(erreurRequete).general)
    } finally {
      setChargement(false)
    }
  }

  const envoyerSignalement = async () => {
    setEnvoiSignalement(true)
    try {
      await apiDocuments.signaler(documentId, `Commentaire : ${motifSignalement.trim()}`)
      toast.info('Signalement transmis à l’administration.')
      setSignalement(null)
      setMotifSignalement('')
    } catch (e) {
      toast.erreur(extraireErreur(e).motif || extraireErreur(e).general)
    } finally {
      setEnvoiSignalement(false)
    }
  }

  return (
    <div>
      <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
        <MessageSquare className="h-4 w-4 text-slate-400" aria-hidden="true" />
        Commentaires ({commentaires.length})
      </h2>

      <div className="space-y-3">
        {commentaires.length === 0 && (
          <p className="rounded-xl border border-dashed border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
            Aucun commentaire pour le moment.
          </p>
        )}
        {commentaires.map((c) => (
          <div key={c.id} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
            <Avatar initiales={(c.auteur?.nomComplet || '?').split(' ').map((m) => m.charAt(0)).join('').slice(0, 2).toUpperCase()} className="h-8 w-8" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-slate-800">{c.auteur?.nomComplet}</span>
                {c.auteur?.role === 'ENSEIGNANT' && <Badge variante="marque">Enseignant</Badge>}
                {c.auteur?.role === 'MODERATEUR' && <Badge variante="marque">Modérateur</Badge>}
                {c.auteur?.role === 'ADMINISTRATEUR' && <Badge variante="info">Administration</Badge>}
                {c.statutModeration === 'REJETE' && <Badge variante="danger">Masqué</Badge>}
                <span className="text-xs text-slate-400">{dateRelative(c.date)}</span>
              </div>
              <p className={`mt-1 text-sm leading-relaxed ${c.statutModeration === 'REJETE' ? 'italic text-slate-400' : 'text-slate-600'}`}>{c.contenu}</p>
            </div>
            {c.statutModeration === 'VALIDE' && (
              <button
                type="button"
                onClick={() => setSignalement(c)}
                className="self-start rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                title="Signaler ce commentaire"
                aria-label="Signaler ce commentaire"
              >
                <Flag className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      {peutCommenter && (
        <form onSubmit={publier} className="mt-4">
          <ZoneTexte
            value={contenu}
            onChange={(e) => setContenu(e.target.value)}
            placeholder="Poser une question ou partager un commentaire utile…"
            maxLength={1000}
            aria-label="Nouveau commentaire"
          />
          <div className="mt-2 flex justify-end">
            <Bouton type="submit" taille="sm" chargement={chargement} disabled={!contenu.trim()}>
              Publier le commentaire
            </Bouton>
          </div>
        </form>
      )}

      <Modale ouvert={Boolean(signalement)} surFermer={() => setSignalement(null)} titre="Signaler ce commentaire" taille="sm">
        <Champ label="Motif du signalement" obligatoire aide="L’administration recevra votre signalement et traitera ce commentaire.">
          <ZoneTexte
            value={motifSignalement}
            onChange={(e) => setMotifSignalement(e.target.value)}
            placeholder="Ex. : publicité, contenu hors sujet, propos inappropriés…"
          />
        </Champ>
        <div className="mt-4 flex justify-end gap-2">
          <Bouton variante="secondaire" onClick={() => setSignalement(null)}>Annuler</Bouton>
          <Bouton variante="danger" onClick={envoyerSignalement} chargement={envoiSignalement} disabled={motifSignalement.trim().length < 3}>
            Signaler
          </Bouton>
        </div>
      </Modale>
    </div>
  )
}
