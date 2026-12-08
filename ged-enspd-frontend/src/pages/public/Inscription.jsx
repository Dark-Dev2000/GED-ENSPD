/** Création de compte — réservée aux étudiants. Les rôles enseignant,
 * modérateur et administrateur sont attribués par l’administration. */

import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FileStack, CheckCircle2 } from 'lucide-react'
import { Bouton, Champ, Entree, Liste, Carte } from '../../components/common/ui'
import { apiAuth } from '../../api/auth'
import { apiReferentiels } from '../../api/referentiels'
import { extraireErreur } from '../../api/client'
import { useToast } from '../../context/ToastContext'

const schema = z
  .object({
    prenom: z.string().min(2, 'Prénom requis.').max(60),
    nom: z.string().min(2, 'Nom requis.').max(60),
    matricule: z.string().min(4, 'Matricule requis (ex. : ENSPD-2023-0154).').max(30),
    email: z.string().email('Adresse e-mail invalide.').max(120),
    filiereId: z.string().min(1, 'Sélectionnez votre filière.'),
    promotionId: z.string().min(1, 'Sélectionnez votre promotion.'),
    motDePasse: z.string().min(8, 'Au moins 8 caractères.').max(100),
    confirmation: z.string().min(1, 'Confirmez le mot de passe.'),
  })
  .refine((v) => v.motDePasse === v.confirmation, {
    message: 'Les mots de passe ne correspondent pas.',
    path: ['confirmation'],
  })

export default function Inscription() {
  const [filieres, setFilieres] = useState([])
  const [promotions, setPromotions] = useState([])
  const [erreurGenerale, setErreurGenerale] = useState(null)
  const [succes, setSucces] = useState(false)
  const navigate = useNavigate()
  const toast = useToast()

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) })

  useEffect(() => {
    apiReferentiels.filieres().then((r) => setFilieres(r.results)).catch(() => {})
  }, [])

  const filiereId = watch('filiereId')
  useEffect(() => {
    setPromotions([])
    setValue('promotionId', '')
    if (!filiereId) return undefined
    apiReferentiels.promotions(filiereId).then((r) => setPromotions(r.results)).catch(() => {})
    return undefined
  }, [filiereId, setValue])

  const soumettre = async (valeurs) => {
    setErreurGenerale(null)
    try {
      await apiAuth.inscription({
        prenom: valeurs.prenom.trim(),
        nom: valeurs.nom.trim(),
        matricule: valeurs.matricule.trim(),
        email: valeurs.email.trim(),
        filiereId: Number(valeurs.filiereId),
        promotionId: Number(valeurs.promotionId),
        motDePasse: valeurs.motDePasse,
      })
      setSucces(true)
    } catch (e) {
      const erreur = extraireErreur(e)
      setErreurGenerale(erreur.general)
      ;['matricule', 'email', 'filiereId', 'promotionId', 'motDePasse'].forEach((champ) => {
        if (erreur[champ]) toast.erreur(erreur[champ], champ === 'matricule' ? 'Matricule' : 'Champ invalide')
      })
    }
  }

  if (succes) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <Carte className="w-full max-w-md p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
          <h1 className="mt-4 text-xl font-semibold text-slate-900">Compte créé avec succès</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Votre compte étudiant est actif. Connectez-vous avec votre matricule ou votre e-mail pour accéder à
            l’explorateur des documents.
          </p>
          <div className="mt-6">
            <Bouton onClick={() => navigate('/connexion')} className="w-full">Aller à la connexion</Bouton>
          </div>
        </Carte>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link to="/accueil" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-800 text-white">
              <FileStack className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight text-slate-900">GED ENSPD</span>
          </Link>
          <Link to="/connexion" className="text-sm font-medium text-brand-700 hover:underline underline-offset-4">
            J’ai déjà un compte
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-10">
        <Carte className="w-full max-w-2xl p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Créer un compte étudiant</h1>
          <p className="mt-1 text-sm text-slate-500">
            L’inscription est réservée aux étudiants. Les comptes enseignant, modérateur et administrateur sont
            attribués par l’administration de la plateforme — le rôle ne peut pas être choisi ici.
          </p>

          <form onSubmit={handleSubmit(soumettre)} className="mt-6 space-y-4" noValidate>
            {erreurGenerale && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
                {erreurGenerale}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Champ label="Prénom" obligatoire erreur={errors.prenom?.message} pour="prenom">
                <Entree id="prenom" {...register('prenom')} erreur={Boolean(errors.prenom)} autoComplete="given-name" />
              </Champ>
              <Champ label="Nom" obligatoire erreur={errors.nom?.message} pour="nom">
                <Entree id="nom" {...register('nom')} erreur={Boolean(errors.nom)} autoComplete="family-name" />
              </Champ>
              <Champ label="Matricule" obligatoire erreur={errors.matricule?.message} pour="matricule" aide="Ex. : ENSPD-2023-0154">
                <Entree id="matricule" {...register('matricule')} erreur={Boolean(errors.matricule)} />
              </Champ>
              <Champ label="Adresse e-mail" obligatoire erreur={errors.email?.message} pour="email" aide="L’e-mail institutionnel (@enspd.cm) est recommandé.">
                <Entree id="email" type="email" {...register('email')} erreur={Boolean(errors.email)} autoComplete="email" />
              </Champ>
              <Champ label="Filière" obligatoire erreur={errors.filiereId?.message} pour="filiereId">
                <Liste id="filiereId" {...register('filiereId')} erreur={Boolean(errors.filiereId)}>
                  <option value="">Choisir votre filière…</option>
                  {filieres.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nom}
                      {f.departementId == null ? ' — tronc commun' : ''}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ label="Promotion" obligatoire erreur={errors.promotionId?.message} pour="promotionId">
                <Liste id="promotionId" {...register('promotionId')} erreur={Boolean(errors.promotionId)} disabled={!filiereId}>
                  <option value="">{filiereId ? 'Choisir votre promotion…' : 'Choisissez d’abord une filière'}</option>
                  {promotions.map((p) => (
                    <option key={p.id} value={p.id}>{p.code}</option>
                  ))}
                </Liste>
              </Champ>
              <Champ label="Mot de passe" obligatoire erreur={errors.motDePasse?.message} pour="motDePasse" aide="8 caractères minimum.">
                <Entree id="motDePasse" type="password" {...register('motDePasse')} erreur={Boolean(errors.motDePasse)} autoComplete="new-password" />
              </Champ>
              <Champ label="Confirmation du mot de passe" obligatoire erreur={errors.confirmation?.message} pour="confirmation">
                <Entree id="confirmation" type="password" {...register('confirmation')} erreur={Boolean(errors.confirmation)} autoComplete="new-password" />
              </Champ>
            </div>
            <Bouton type="submit" chargement={isSubmitting} className="w-full sm:w-auto">
              Créer mon compte
            </Bouton>
          </form>
        </Carte>
      </main>
    </div>
  )
}
