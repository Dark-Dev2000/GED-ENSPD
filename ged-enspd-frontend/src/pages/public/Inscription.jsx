/** Création de compte — réservée aux étudiants. Les rôles enseignant,
 * modérateur et administrateur sont attribués par l'administration. */

import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FileStack, CheckCircle2 } from 'lucide-react'
import { Bouton, Champ, Entree, Liste, Carte } from '../../components/common/ui'
import { apiAuth } from '../../api/auth'
import { apiReferentiels } from '../../api/referentiels'
import { extraireErreur } from '../../api/client'
import { useLangue } from '../../context/LangueContext'

export default function Inscription() {
  const [filieres, setFilieres] = useState([])
  const [promotions, setPromotions] = useState([])
  const [erreurReferentiels, setErreurReferentiels] = useState(false)
  const [erreurGenerale, setErreurGenerale] = useState(null)
  const [succes, setSucces] = useState(false)
  const navigate = useNavigate()
  const { t } = useLangue()

  // Le schéma de validation est reconstruit avec les libellés de la langue active.
  const schema = useMemo(
    () =>
      z
        .object({
          prenom: z.string().min(2, t('inscription.erreurs.prenom')).max(60),
          nom: z.string().min(2, t('inscription.erreurs.nom')).max(60),
          matricule: z.string().min(4, t('inscription.erreurs.matricule')).max(30),
          email: z.string().email(t('inscription.erreurs.email')).max(120),
          filiereId: z.string().min(1, t('inscription.erreurs.filiere')),
          promotionId: z.string().min(1, t('inscription.erreurs.promotion')),
          motDePasse: z.string().min(8, t('inscription.erreurs.mdpCourt')).max(100),
          confirmation: z.string().min(1, t('inscription.erreurs.confirmation')),
        })
        .refine((v) => v.motDePasse === v.confirmation, {
          message: t('inscription.erreurs.correspondent'),
          path: ['confirmation'],
        }),
    [t]
  )

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) })

  const filiereId = watch('filiereId')

  // Les référentiels sont publics côté API ; en cas d'indisponibilité du serveur
  // (API non démarrée, réseau), l'erreur est affichée avec un bouton Réessayer.
  const chargerReferentiels = () => {
    setErreurReferentiels(false)
    apiReferentiels.filieres().then((r) => setFilieres(r.results)).catch(() => setErreurReferentiels(true))
    if (filiereId) {
      apiReferentiels.promotions(filiereId).then((r) => setPromotions(r.results)).catch(() => setErreurReferentiels(true))
    }
  }

  useEffect(() => {
    chargerReferentiels()
    // au premier rendu uniquement (rechargement manuel via « Réessayer »)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    setPromotions([])
    setValue('promotionId', '')
    if (!filiereId) return undefined
    apiReferentiels.promotions(filiereId).then((r) => setPromotions(r.results)).catch(() => setErreurReferentiels(true))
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
      // Les erreurs métier (matricule/e-mail déjà utilisés, filière/promotion
      // inconnue…) s'affichent en ligne, sous le champ concerné.
      ;['prenom', 'nom', 'matricule', 'email', 'filiereId', 'promotionId', 'motDePasse'].forEach((champ) => {
        if (erreur[champ]) setError(champ, { type: 'serveur', message: erreur[champ] })
      })
    }
  }

  if (succes) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface px-4">
        <Carte className="w-full max-w-md p-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
          <h1 className="mt-4 text-xl font-semibold text-slate-900">{t('inscription.succesTitre')}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('inscription.succesTexte')}</p>
          <div className="mt-6">
            <Bouton onClick={() => navigate('/connexion')} className="w-full">{t('inscription.succesBouton')}</Bouton>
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
            {t('inscription.dejaCompte')}
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-10">
        <Carte className="w-full max-w-2xl p-6 sm:p-8">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{t('inscription.titre')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('inscription.sousTitre')}</p>

          <form onSubmit={handleSubmit(soumettre)} className="mt-6 space-y-4" noValidate>
            {erreurGenerale && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
                {erreurGenerale}
              </div>
            )}
            {erreurReferentiels && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900" role="alert">
                <span>{t('inscription.erreurReferentiels')}</span>
                <button
                  type="button"
                  onClick={chargerReferentiels}
                  className="font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700"
                >
                  {t('inscription.reessayer')}
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Champ label={t('inscription.prenomLabel')} obligatoire erreur={errors.prenom?.message} pour="prenom">
                <Entree id="prenom" {...register('prenom')} erreur={Boolean(errors.prenom)} autoComplete="given-name" />
              </Champ>
              <Champ label={t('inscription.nomLabel')} obligatoire erreur={errors.nom?.message} pour="nom">
                <Entree id="nom" {...register('nom')} erreur={Boolean(errors.nom)} autoComplete="family-name" />
              </Champ>
              <Champ label={t('inscription.matriculeLabel')} obligatoire erreur={errors.matricule?.message} pour="matricule" aide={t('inscription.matriculeAide')}>
                <Entree id="matricule" {...register('matricule')} erreur={Boolean(errors.matricule)} />
              </Champ>
              <Champ label={t('inscription.emailLabel')} obligatoire erreur={errors.email?.message} pour="email" aide={t('inscription.emailAide')}>
                <Entree id="email" type="email" {...register('email')} erreur={Boolean(errors.email)} autoComplete="email" />
              </Champ>
              <Champ label={t('inscription.filiereLabel')} obligatoire erreur={errors.filiereId?.message} pour="filiereId">
                <Liste id="filiereId" {...register('filiereId')} erreur={Boolean(errors.filiereId)}>
                  <option value="">{t('inscription.filierePlaceholder')}</option>
                  {filieres.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.nom}
                      {f.departementId == null ? t('inscription.troncCommun') : ''}
                    </option>
                  ))}
                </Liste>
              </Champ>
              <Champ label={t('inscription.promotionLabel')} obligatoire erreur={errors.promotionId?.message} pour="promotionId">
                <Liste id="promotionId" {...register('promotionId')} erreur={Boolean(errors.promotionId)} disabled={!filiereId}>
                  <option value="">{filiereId ? t('inscription.promotionPlaceholder') : t('inscription.promotionDAbord')}</option>
                  {promotions.map((p) => (
                    <option key={p.id} value={p.id}>{p.code}</option>
                  ))}
                </Liste>
              </Champ>
              <Champ label={t('inscription.mdpLabel')} obligatoire erreur={errors.motDePasse?.message} pour="motDePasse" aide={t('inscription.mdpAide')}>
                <Entree id="motDePasse" type="password" {...register('motDePasse')} erreur={Boolean(errors.motDePasse)} autoComplete="new-password" />
              </Champ>
              <Champ label={t('inscription.confirmationLabel')} obligatoire erreur={errors.confirmation?.message} pour="confirmation">
                <Entree id="confirmation" type="password" {...register('confirmation')} erreur={Boolean(errors.confirmation)} autoComplete="new-password" />
              </Champ>
            </div>
            <Bouton type="submit" chargement={isSubmitting} className="w-full sm:w-auto">
              {t('inscription.bouton')}
            </Bouton>
          </form>
        </Carte>
      </main>
    </div>
  )
}
