/** Page d'accueil publique : le parcours « fil conducteur » relie les sections
 * de la page — une ligne se dessine au fil du défilement depuis les
 * fonctionnalités jusqu'aux rôles, un document voyage le long du fil, chaque
 * étape franchie allume un point de contrôle, les trois étapes du pipeline
 * s'allument à tour de rôle et chaque rôle est mis en avant en boucle.
 * Aucun dégradé ni effet lumineux : animations CSS sobles uniquement,
 * désactivées si l'utilisateur demande une réduction des animations. */

import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FolderTree, Search, ShieldCheck, GitBranch, BellRing, Archive, Upload, FileStack, FileText,
  GraduationCap, Presentation, Shield, UserCog, ArrowRight, CheckCircle2, Bell, Users, Loader2,
  ChevronDown, Send,
} from 'lucide-react'
import { Bouton, Carte } from '../../components/common/ui'
import { useAuth } from '../../context/AuthContext'
import { useLangue } from '../../context/LangueContext'

/* --------------------------------------------------------------- utilitaires */

const DELAI_FILET_REVELATION = 6000
const DUREE_ETAPE = 3000
const DUREE_ROLE = 3200

/** Détecte la préférence « réduire les animations » du système. */
function useMouvementReduit() {
  const [reduit, setReduit] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  )
  useEffect(() => {
    const requete = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!requete) return undefined
    const maj = () => setReduit(requete.matches)
    maj()
    requete.addEventListener?.('change', maj)
    return () => requete.removeEventListener?.('change', maj)
  }, [])
  return reduit
}

/** Apparition progressive au défilement (IntersectionObserver).
 * Un filet de sécurité révèle le contenu même si l'observateur ne se déclenche
 * jamais (navigateur atypique, capture pleine page) : jamais de zone vide. */
function Reveler({ children, className = '', delai = 0 }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const noeud = ref.current
    if (!noeud || typeof IntersectionObserver !== 'function') {
      setVisible(true)
      return undefined
    }
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) {
          setVisible(true)
          observateur.disconnect()
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -36px 0px' }
    )
    observateur.observe(noeud)
    const filet = window.setTimeout(() => setVisible(true), DELAI_FILET_REVELATION)
    return () => {
      observateur.disconnect()
      window.clearTimeout(filet)
    }
  }, [])

  return (
    <div ref={ref} className={`reveler ${visible ? 'reveler-visible' : ''} ${className}`} style={{ transitionDelay: `${delai}ms` }}>
      {children}
    </div>
  )
}

/** Renvoie [réf, visible] : devient vrai une fois l'élément entré dans le
 * viewport (avec filet de sécurité), pour démarrer un cycle d'animation. */
function useVisibleUneFois(seuil = 0.2) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const noeud = ref.current
    if (!noeud || typeof IntersectionObserver !== 'function') {
      setVisible(true)
      return undefined
    }
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) {
          setVisible(true)
          observateur.disconnect()
        }
      },
      { threshold: seuil }
    )
    observateur.observe(noeud)
    const filet = window.setTimeout(() => setVisible(true), DELAI_FILET_REVELATION)
    return () => {
      observateur.disconnect()
      window.clearTimeout(filet)
    }
  }, [seuil])

  return [ref, visible]
}

/** Renvoie [réf, franchi] : vrai dès que l'élément a croisé le milieu du
 * viewport — sert à allumer les points de contrôle du fil conducteur. */
function useNoeudFranchi() {
  const ref = useRef(null)
  const [franchi, setFranchi] = useState(false)

  useEffect(() => {
    const noeud = ref.current
    if (!noeud || typeof IntersectionObserver !== 'function') {
      setFranchi(true)
      return undefined
    }
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (entree.isIntersecting) {
          setFranchi(true)
          observateur.disconnect()
        }
      },
      { rootMargin: '-42% 0px -42% 0px', threshold: 0 }
    )
    observateur.observe(noeud)
    return () => observateur.disconnect()
  }, [])

  return [ref, franchi]
}

/** Progression 0 → 1 du fil conducteur, liée au défilement (rAF throttlé).
 * Le fil est complet quand le bas du conteneur atteint 72 % du viewport. */
function useProgresFil(ref, reduit) {
  const [progres, setProgres] = useState(reduit ? 1 : 0)

  useEffect(() => {
    if (reduit) return undefined
    const noeud = ref.current
    if (!noeud) return undefined
    let requete = 0
    const mesurer = () => {
      requete = 0
      const rect = noeud.getBoundingClientRect()
      if (rect.height <= 0) return
      const ancrage = window.innerHeight * 0.72
      const p = (ancrage - rect.top) / rect.height
      setProgres(Math.min(1, Math.max(0, p)))
    }
    const surDefilement = () => {
      if (!requete) requete = window.requestAnimationFrame(mesurer)
    }
    mesurer()
    window.addEventListener('scroll', surDefilement, { passive: true })
    window.addEventListener('resize', surDefilement)
    return () => {
      window.removeEventListener('scroll', surDefilement)
      window.removeEventListener('resize', surDefilement)
      if (requete) window.cancelAnimationFrame(requete)
    }
  }, [ref, reduit])

  return progres
}

/** Compteur numérique animé, déclenché à l'entrée dans le viewport. */
function CompteurAnime({ fin, decimales = 0, suffixe = '' }) {
  const ref = useRef(null)
  const [valeur, setValeur] = useState(0)
  const { langue } = useLangue()

  useEffect(() => {
    const noeud = ref.current
    if (!noeud || typeof IntersectionObserver !== 'function') {
      setValeur(fin)
      return undefined
    }
    let animation = 0
    let filet = 0
    const lancerComptage = () => {
      const debut = performance.now()
      const duree = 1300
      const avancer = (maintenant) => {
        const progres = Math.min((maintenant - debut) / duree, 1)
        const amorti = 1 - Math.pow(1 - progres, 3)
        setValeur(fin * amorti)
        if (progres < 1) animation = requestAnimationFrame(avancer)
      }
      animation = requestAnimationFrame(avancer)
    }
    const observateur = new IntersectionObserver(
      ([entree]) => {
        if (!entree.isIntersecting) return
        observateur.disconnect()
        window.clearTimeout(filet)
        lancerComptage()
      },
      { threshold: 0.4 }
    )
    observateur.observe(noeud)
    filet = window.setTimeout(() => {
      observateur.disconnect()
      lancerComptage()
    }, DELAI_FILET_REVELATION)
    return () => {
      observateur.disconnect()
      window.clearTimeout(filet)
      cancelAnimationFrame(animation)
    }
  }, [fin])

  const texte = valeur.toLocaleString(langue === 'en' ? 'en-US' : 'fr-FR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  })
  return (
    <p ref={ref} className="text-2xl font-bold text-brand-800">
      {texte}
      {suffixe}
    </p>
  )
}

/* ------------------------------------------------------- barre de progression */

/** Fine barre de progression de lecture, collée en haut de la page. */
function BarreProgression({ reduit }) {
  const [progres, setProgres] = useState(0)

  useEffect(() => {
    if (reduit) return undefined
    let requete = 0
    const mesurer = () => {
      requete = 0
      const hauteur = document.documentElement.scrollHeight - window.innerHeight
      setProgres(hauteur > 0 ? Math.min(1, Math.max(0, window.scrollY / hauteur)) : 0)
    }
    const surDefilement = () => {
      if (!requete) requete = window.requestAnimationFrame(mesurer)
    }
    mesurer()
    window.addEventListener('scroll', surDefilement, { passive: true })
    window.addEventListener('resize', surDefilement)
    return () => {
      window.removeEventListener('scroll', surDefilement)
      window.removeEventListener('resize', surDefilement)
      if (requete) window.cancelAnimationFrame(requete)
    }
  }, [reduit])

  if (reduit) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2px]" aria-hidden="true">
      <div className="h-full bg-brand-700" style={{ width: `${progres * 100}%` }} />
    </div>
  )
}

/* ------------------------------------------------------------ fil conducteur */

/** Enveloppe des sections « fonctionnalités → déroulement → rôles » : une
 * ligne verticale se dessine au fil du défilement et un document voyage
 * le long du fil. Les enfants ne sont pas re-rendus pendant le défilement
 * (référence stable) : seuls la ligne et le marqueur se mettent à jour. */
function FilParcours({ children, reduit }) {
  const ref = useRef(null)
  const progres = useProgresFil(ref, reduit)

  return (
    <div ref={ref} className="relative">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="mx-auto h-full max-w-contenu px-4 lg:px-8">
          <div className="relative h-full">
            {/* Ligne de base + portion dessinée + marqueur voyageur */}
            <div className="absolute bottom-12 top-16 left-[10px] w-[2px] rounded-full bg-slate-200">
              <div className="w-full rounded-full bg-brand-700" style={{ height: `${progres * 100}%` }} />
              {!reduit && progres > 0 && (
                <div
                  className="absolute left-0 flex h-[30px] w-[30px] -translate-x-[14px] -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-brand-800 shadow-survol"
                  style={{ top: `${progres * 100}%` }}
                >
                  <FileText className="h-3.5 w-3.5 text-white" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {children}
    </div>
  )
}

/** Point de contrôle du fil : s'allume quand le lecteur passe devant. */
function NoeudFil({ label }) {
  const [ref, franchi] = useNoeudFranchi()
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`absolute -left-[51px] top-1 flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors duration-500 sm:-left-[67px] ${
        franchi ? 'border-brand-800 bg-brand-800 text-white' : 'border-slate-300 bg-white text-slate-300'
      }`}
    >
      <CheckCircle2 className={`h-3.5 w-3.5 transition-opacity duration-500 ${franchi ? 'opacity-100' : 'opacity-0'}`} />
      <span className="sr-only">{label}</span>
    </span>
  )
}

/* ------------------------------------------------------------- scène animée */

const CYCLE_SCENE = [
  { etat: 'depot', duree: 3400 },
  { etat: 'attente', duree: 4200 },
  { etat: 'valide', duree: 5200 },
]

/** Carte animée : un document suit son parcours réel dans la plateforme —
 * dépôt, attente de validation, publication avec notification ciblée. */
function SceneAnimee() {
  const { t } = useLangue()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % CYCLE_SCENE.length), CYCLE_SCENE[index].duree)
    return () => window.clearTimeout(id)
  }, [index])

  const etat = CYCLE_SCENE[index].etat
  const configuration = {
    depot: {
      badge: 'border-slate-200 bg-slate-100 text-slate-600',
      icone: Loader2,
      iconeSpin: true,
      libelle: t('accueil.scene.statutDepot'),
      progression: '58%',
      barre: 'bg-brand-700',
      pied: t('accueil.scene.fileAttente'),
      iconePied: Bell,
    },
    attente: {
      badge: 'border-amber-200 bg-amber-50 text-amber-800',
      icone: Loader2,
      iconeSpin: true,
      libelle: t('accueil.scene.statutAttente'),
      progression: '84%',
      barre: 'bg-amber-500',
      pied: t('accueil.scene.fileAttente'),
      iconePied: Bell,
    },
    valide: {
      badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      icone: CheckCircle2,
      iconeSpin: false,
      libelle: t('accueil.scene.statutValide'),
      progression: '100%',
      barre: 'bg-emerald-600',
      pied: t('accueil.scene.diffuse'),
      iconePied: Users,
    },
  }[etat]

  return (
    <div className="relative mx-auto w-full max-w-md">
      {/* Carte flottante : notification de publication */}
      <div
        className="animer-flottement absolute -right-3 -top-7 z-10 hidden w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-survol sm:block"
        style={{ animationDelay: '0.9s' }}
        aria-hidden="true"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <BellRing className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">{t('accueil.scene.notificationTitre')}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{t('accueil.scene.notificationTexte')}</p>
          </div>
        </div>
      </div>

      {/* Carte flottante : historique des versions */}
      <div
        className="animer-flottement absolute -left-4 bottom-12 z-10 hidden w-44 rounded-xl border border-slate-200 bg-white p-3 shadow-survol sm:block"
        style={{ animationDelay: '2.4s' }}
        aria-hidden="true"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
            <GitBranch className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">{t('accueil.scene.versionTitre')}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{t('accueil.scene.versionTexte')}</p>
          </div>
        </div>
      </div>

      {/* Carte principale : le document suit son parcours */}
      <Carte className="relative overflow-hidden p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-800 text-white">
              <FileStack className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="leading-tight">
              <p className="text-[13px] font-bold text-slate-900">GED ENSPD</p>
              <p className="text-[11px] text-slate-500">{t('accueil.scene.explorateur')}</p>
            </div>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500">2026-2027</span>
        </div>

        <div className="py-4">
          <div className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-slate-800">{t('accueil.scene.documentTitre')}</p>
                <p className="truncate text-[11px] text-slate-500">{t('accueil.scene.documentModule')}</p>
              </div>
            </div>
            <div className="mt-3">
              <span key={etat} className={`animer-battement inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${configuration.badge}`}>
                <configuration.icone className={`h-3.5 w-3.5 ${configuration.iconeSpin ? 'animate-spin' : ''}`} aria-hidden="true" />
                {configuration.libelle}
              </span>
            </div>
            <div className="mt-3.5 h-1.5 rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-[2200ms] ease-out ${configuration.barre}`}
                style={{ width: configuration.progression }}
              />
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-[11px] leading-snug text-slate-500">
            {etat === 'valide' ? (
              <Users className="animer-battement h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <configuration.iconePied className="animer-pulsation h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            )}
            {configuration.pied}
          </div>
        </div>
      </Carte>

      <p className="mt-3 text-center text-xs text-slate-400">{t('accueil.scene.legende')}</p>
    </div>
  )
}

/* ------------------------------------------------------------------ contenu */

const FONCTIONNALITES = [
  { icone: FolderTree, titre: 'f1titre', texte: 'f1texte' },
  { icone: Search, titre: 'f2titre', texte: 'f2texte' },
  { icone: ShieldCheck, titre: 'f3titre', texte: 'f3texte' },
  { icone: GitBranch, titre: 'f4titre', texte: 'f4texte' },
  { icone: BellRing, titre: 'f5titre', texte: 'f5texte' },
  { icone: Archive, titre: 'f6titre', texte: 'f6texte' },
]

const ETAPES = [
  { numero: '1', icone: Upload, titre: 'etape1titre', texte: 'etape1texte' },
  { numero: '2', icone: ShieldCheck, titre: 'etape2titre', texte: 'etape2texte' },
  { numero: '3', icone: Send, titre: 'etape3titre', texte: 'etape3texte' },
]

const ROLES = [
  { icone: GraduationCap, titre: 'role1titre', texte: 'role1texte' },
  { icone: Presentation, titre: 'role2titre', texte: 'role2texte' },
  { icone: Shield, titre: 'role3titre', texte: 'role3texte' },
  { icone: UserCog, titre: 'role4titre', texte: 'role4texte' },
]

const CHIFFRES = [
  { fin: 97.1, decimales: 1, suffixe: ' %', libelle: 'chiffre1' },
  { fin: 43.2, decimales: 1, suffixe: ' %', libelle: 'chiffre2' },
  { fin: 102, decimales: 0, suffixe: '', libelle: 'chiffre3' },
  { fin: 10, decimales: 0, suffixe: '', libelle: 'chiffre4' },
]

/* -------------------------------------------------- pipeline « comment ça marche » */

/** Pipeline animé : les trois étapes s'allument l'une après l'autre en
 * boucle, les connecteurs entre cartes suivent, une barre de progression
 * montre le document avancer dans l'étape courante. Pause au survol. */
function EtapesAnimees({ reduit }) {
  const { t } = useLangue()
  const [actif, setActif] = useState(0)
  const [pause, setPause] = useState(false)
  const [refGrille, visible] = useVisibleUneFois(0.25)

  useEffect(() => {
    if (reduit || pause || !visible) return undefined
    const id = window.setTimeout(() => setActif((a) => (a + 1) % ETAPES.length), DUREE_ETAPE)
    return () => window.clearTimeout(id)
  }, [actif, pause, visible, reduit])

  return (
    <div
      ref={refGrille}
      className="mt-10 flex flex-col gap-3 md:flex-row md:items-stretch md:gap-0"
      onMouseEnter={() => setPause(true)}
      onMouseLeave={() => setPause(false)}
    >
      {ETAPES.map((e, index) => {
        const enCours = !reduit && index === actif
        const terminee = !reduit && index < actif
        return (
          <Fragment key={e.numero}>
            {index > 0 && (
              <div className="flex shrink-0 items-center justify-center py-1 md:w-9 md:py-0" aria-hidden="true">
                <ChevronDown
                  className={`h-4 w-4 transition-colors duration-300 md:hidden ${index <= actif ? 'text-brand-700' : 'text-slate-300'}`}
                />
                <ArrowRight
                  className={`hidden h-4 w-4 transition-colors duration-300 md:block ${index <= actif ? 'text-brand-700' : 'text-slate-300'}`}
                />
              </div>
            )}
            <Reveler delai={index * 130} className="min-w-0 flex-1">
              <div
                className={`relative h-full overflow-hidden rounded-xl border bg-surface p-5 transition-all duration-300 ${
                  enCours ? 'border-brand-300 shadow-survol' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors duration-300 ${
                      enCours || terminee ? 'border-brand-800 bg-brand-800 text-white' : 'border-slate-300 bg-white text-slate-400'
                    }`}
                  >
                    {terminee ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : e.numero}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs font-medium">
                    <span className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${enCours ? 'animer-pulsation bg-brand-700' : terminee ? 'bg-emerald-500' : 'bg-slate-300'}`} aria-hidden="true" />
                    <span key={`${index}-${actif}`} className={`animer-fondu ${enCours ? 'text-brand-800' : 'text-slate-400'}`}>
                      {enCours ? t('accueil.etapeEnCours') : terminee ? t('accueil.etapeTerminee') : t('accueil.etapeAVenir')}
                    </span>
                  </span>
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors duration-300 ${
                      enCours ? 'bg-brand-800 text-white' : 'bg-brand-50 text-brand-700'
                    }`}
                  >
                    <e.icone className="h-[18px] w-[18px]" aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-slate-900">{t(`accueil.${e.titre}`)}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{t(`accueil.${e.texte}`)}</p>
                {enCours && (
                  <div className="absolute inset-x-0 bottom-0 h-[3px] bg-slate-200/70">
                    <div key={actif} className="animer-remplissage h-full bg-brand-700" style={{ animationDuration: `${DUREE_ETAPE}ms` }} />
                  </div>
                )}
              </div>
            </Reveler>
          </Fragment>
        )
      })}
    </div>
  )
}

/* --------------------------------------------------- vitrine animée des rôles */

/** Vitrine des rôles : chaque rôle est mis en avant à tour de rôle (cadre,
 * icône inversée, barre de progression) puis le suivant prend le relais.
 * Pause au survol ; statique si l'utilisateur demande moins d'animations. */
function RolesAnimees({ reduit }) {
  const { t } = useLangue()
  const [actif, setActif] = useState(0)
  const [pause, setPause] = useState(false)
  const [refGrille, visible] = useVisibleUneFois(0.25)

  useEffect(() => {
    if (reduit || pause || !visible) return undefined
    const id = window.setTimeout(() => setActif((a) => (a + 1) % ROLES.length), DUREE_ROLE)
    return () => window.clearTimeout(id)
  }, [actif, pause, visible, reduit])

  return (
    <div>
      <div
        ref={refGrille}
        className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        onMouseEnter={() => setPause(true)}
        onMouseLeave={() => setPause(false)}
      >
        {ROLES.map((r, index) => {
          const misEnAvant = !reduit && index === actif
          return (
            <Reveler key={r.titre} delai={(index % 4) * 90} className="h-full">
              <div
                className={`relative h-full overflow-hidden rounded-xl border bg-white p-5 transition-all duration-300 ${
                  misEnAvant ? 'border-brand-700 shadow-survol' : 'border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors duration-300 ${
                      misEnAvant ? 'bg-brand-800 text-white' : 'bg-brand-50 text-brand-700'
                    }`}
                  >
                    <r.icone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className={`text-xs font-bold tracking-[0.2em] transition-colors duration-300 ${misEnAvant ? 'text-brand-800' : 'text-slate-300'}`}>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-slate-900">{t(`accueil.${r.titre}`)}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{t(`accueil.${r.texte}`)}</p>
                {misEnAvant && (
                  <div className="absolute inset-x-0 bottom-0 h-[3px] bg-slate-100">
                    <div key={actif} className="animer-remplissage h-full bg-brand-700" style={{ animationDuration: `${DUREE_ROLE}ms` }} />
                  </div>
                )}
              </div>
            </Reveler>
          )
        })}
      </div>
      {!reduit && <p className="mt-4 text-center text-xs text-slate-400">{t('accueil.rolesLegende')}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------- page */

export default function Accueil() {
  const { utilisateur } = useAuth()
  const { t } = useLangue()
  const reduit = useMouvementReduit()

  return (
    <div className="min-h-screen bg-surface">
      <BarreProgression reduit={reduit} />

      {/* En-tête */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-contenu items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-800 text-white">
              <FileStack className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold tracking-tight text-slate-900">GED ENSPD</span>
              <span className="block text-[11px] text-slate-500">Gestion électronique des documents</span>
            </span>
          </div>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex" aria-label="Navigation de la page d’accueil">
            <a href="#fonctionnalites" className="transition-colors hover:text-brand-800">{t('accueil.navFonctionnalites')}</a>
            <a href="#deroulement" className="transition-colors hover:text-brand-800">{t('accueil.navDeroulement')}</a>
            <a href="#roles" className="transition-colors hover:text-brand-800">{t('accueil.navRoles')}</a>
          </nav>
          <div className="flex items-center gap-2">
            {utilisateur ? (
              <Link to="/explorateur">
                <Bouton taille="sm">{t('accueil.ctaOuvrir')}</Bouton>
              </Link>
            ) : (
              <>
                <Link to="/connexion">
                  <Bouton variante="secondaire" taille="sm">{t('accueil.ctaConnexion')}</Bouton>
                </Link>
                <Link to="/inscription" className="hidden sm:block">
                  <Bouton taille="sm">{t('connexion.creerCompte')}</Bouton>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Héros : texte en apparition progressive + scène animée */}
        <section className="mx-auto grid max-w-contenu grid-cols-1 items-center gap-12 px-4 py-14 sm:gap-10 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div>
            <p className="animer-apparition mb-3 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[13px] font-medium text-brand-800">
              {t('accueil.badge')}
            </p>
            <h1
              className="animer-apparition text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[2.6rem]"
              style={{ animationDelay: '80ms' }}
            >
              {t('accueil.titre')}
            </h1>
            <p className="animer-apparition mt-4 max-w-xl text-base leading-relaxed text-slate-600" style={{ animationDelay: '160ms' }}>
              {t('accueil.sousTitre')}
            </p>
            <div className="animer-apparition mt-7 flex flex-wrap items-center gap-3" style={{ animationDelay: '240ms' }}>
              <Link to="/connexion" className="w-full sm:w-auto">
                <Bouton taille="lg" className="w-full sm:w-auto">
                  {t('accueil.ctaConnexion')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Bouton>
              </Link>
              <Link to="/inscription" className="w-full sm:w-auto">
                <Bouton variante="secondaire" taille="lg" className="w-full sm:w-auto">{t('accueil.ctaInscription')}</Bouton>
              </Link>
            </div>
            <ul className="animer-apparition mt-6 space-y-1.5 text-sm text-slate-600" style={{ animationDelay: '320ms' }}>
              {[t('accueil.point1'), t('accueil.point2'), t('accueil.point3')].map((point) => (
                <li key={point} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="animer-apparition" style={{ animationDelay: '200ms' }}>
            <SceneAnimee />
          </div>
        </section>

        {/* Chiffres issus de l'enquête — compteurs animés */}
        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto grid max-w-contenu grid-cols-2 gap-6 px-4 py-8 lg:grid-cols-4 lg:px-8">
            {CHIFFRES.map((c) => (
              <div key={c.libelle}>
                <CompteurAnime fin={c.fin} decimales={c.decimales} suffixe={c.suffixe} />
                <p className="mt-1 text-[13px] leading-snug text-slate-500">{t(`accueil.${c.libelle}`)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Parcours animé : le fil conducteur relie les trois sections */}
        <FilParcours reduit={reduit}>
          {/* Fonctionnalités — point de contrôle 1 */}
          <section id="fonctionnalites" className="scroll-mt-20 py-14">
            <div className="mx-auto max-w-contenu px-4 lg:px-8">
              <div className="pl-12 sm:pl-16">
                <div className="relative">
                  <NoeudFil label={t('accueil.navFonctionnalites')} />
                  <Reveler className="mx-auto max-w-2xl text-center">
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t('accueil.fonctionnalitesTitre')}</h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">{t('accueil.fonctionnalitesSousTitre')}</p>
                    {!reduit && <p className="mt-2 text-xs text-slate-400">{t('accueil.filLegende')}</p>}
                  </Reveler>
                </div>
                <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {FONCTIONNALITES.map((f, index) => (
                    <Reveler key={f.titre} delai={(index % 3) * 90 + Math.floor(index / 3) * 60}>
                      <Carte className="h-full p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-survol">
                        <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                          <f.icone className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <h3 className="mt-3.5 text-sm font-semibold text-slate-900">{t(`accueil.${f.titre}`)}</h3>
                        <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{t(`accueil.${f.texte}`)}</p>
                      </Carte>
                    </Reveler>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Comment ça marche — point de contrôle 2, pipeline animé */}
          <section id="deroulement" className="scroll-mt-20 border-y border-slate-200 bg-white py-14">
            <div className="mx-auto max-w-contenu px-4 lg:px-8">
              <div className="pl-12 sm:pl-16">
                <div className="relative">
                  <NoeudFil label={t('accueil.navDeroulement')} />
                  <Reveler className="mx-auto max-w-2xl text-center">
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t('accueil.deroulementTitre')}</h2>
                  </Reveler>
                </div>
                <EtapesAnimees reduit={reduit} />
              </div>
            </div>
          </section>

          {/* Rôles — point de contrôle 3, vitrine animée */}
          <section id="roles" className="scroll-mt-20 py-14">
            <div className="mx-auto max-w-contenu px-4 lg:px-8">
              <div className="pl-12 sm:pl-16">
                <div className="relative">
                  <NoeudFil label={t('accueil.navRoles')} />
                  <Reveler className="mx-auto max-w-2xl text-center">
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t('accueil.rolesTitre')}</h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">{t('accueil.rolesSousTitre')}</p>
                  </Reveler>
                </div>
                <RolesAnimees reduit={reduit} />
              </div>
            </div>
          </section>
        </FilParcours>

        {/* Appel à l'action */}
        <section className="mx-auto max-w-contenu px-4 pb-16 lg:px-8">
          <Reveler>
            <div className="rounded-2xl border border-brand-200 bg-brand-50 px-6 py-10 text-center sm:px-10">
              <h2 className="text-xl font-bold text-brand-900 sm:text-2xl">{t('accueil.ctaTitre')}</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-brand-800/80">{t('accueil.ctaTexte')}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link to="/connexion">
                  <Bouton taille="lg">{t('accueil.ctaConnexion')}</Bouton>
                </Link>
                <Link to="/inscription">
                  <Bouton variante="secondaire" taille="lg">{t('accueil.ctaInscription')}</Bouton>
                </Link>
              </div>
            </div>
          </Reveler>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-contenu flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs text-slate-500 sm:flex-row sm:text-left lg:px-8">
          <p>{t('accueil.footerLigne1')}</p>
          <p>{t('accueil.footerLigne2')}</p>
        </div>
      </footer>
    </div>
  )
}
