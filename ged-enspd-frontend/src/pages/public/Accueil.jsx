/** Page d’accueil publique : présente la plateforme, ses fonctionnalités,
 * le parcours de dépôt et les rôles disponibles. Elle renvoie vers la
 * connexion et la création de compte étudiant. */

import { Link } from 'react-router-dom'
import {
  FolderTree, Search, ShieldCheck, GitBranch, BellRing, Archive, Upload, FileStack, FileText,
  GraduationCap, Presentation, Shield, UserCog, ArrowRight, CheckCircle2, MessagesSquare,
} from 'lucide-react'
import { Bouton, Carte, BadgeStatut, BadgeVisibilite } from '../../components/common/ui'
import { useAuth } from '../../context/AuthContext'
import { LIBELLES_ROLES } from '../../utils/roles'

const FONCTIONNALITES = [
  {
    icone: FolderTree,
    titre: 'Classement par structure académique',
    texte: 'Documents rangés par département, filière, promotion et module : chaque document a une place claire, pour les 10 départements de l’école.',
  },
  {
    icone: Search,
    titre: 'Recherche multicritère',
    texte: 'Recherche plein texte insensible aux accents et à la casse, avec filtres par type, département, filière, promotion, module, année ou auteur.',
  },
  {
    icone: ShieldCheck,
    titre: 'Validation avant diffusion',
    texte: 'Tout dépôt étudiant est contrôlé par le modérateur du périmètre concerné avant publication — motifs de rejet explicites.',
  },
  {
    icone: GitBranch,
    titre: 'Historique complet des versions',
    texte: 'Chaque dépôt crée une version horodatée avec son auteur et son commentaire ; retour en arrière possible à tout moment.',
  },
  {
    icone: BellRing,
    titre: 'Diffusion ciblée et notifications',
    texte: 'Les nouveaux documents et les annonces sont notifiés à la promotion, la filière ou le département visé — fini les annonces noyées dans WhatsApp.',
  },
  {
    icone: Archive,
    titre: 'Archivage des documents obsolètes',
    texte: 'Les documents dépassés restent consultables dans un espace d’archive, séparé de la documentation courante.',
  },
]

const ETAPES = [
  {
    numero: '1',
    titre: 'Déposez ou scannez',
    texte: 'Importez un fichier déjà numérique, rédigez un document directement dans la plateforme, ou scannez un support papier depuis la caméra du téléphone. Les métadonnées d’indexation (type, filière, promotion, module) sont demandées au dépôt.',
  },
  {
    numero: '2',
    titre: 'Un modérateur contrôle',
    texte: 'Le dépôt arrive dans la bannette de validation du modérateur du périmètre concerné. Validé : le document est publié selon sa visibilité. Rejeté : le motif est communiqué et une correction peut être renvoyée.',
  },
  {
    numero: '3',
    titre: 'La diffusion est ciblée',
    texte: 'Les utilisateurs couverts par la visibilité reçoivent une notification. Les documents restent classés, recherchables, versionnés — et archivés lorsqu’ils deviennent obsolètes.',
  },
]

const ROLES = [
  { icone: GraduationCap, titre: 'Étudiant', texte: 'Créer un compte, déposer et rechercher des documents, suivre ses dépôts, recevoir les notifications.' },
  { icone: Presentation, titre: 'Enseignant', texte: 'Publier directement ses supports avec ciblage de diffusion : cours, TD, annales — sans passage par la modération.' },
  { icone: Shield, titre: 'Modérateur', texte: 'Valider ou rejeter les dépôts de son périmètre, avertir les utilisateurs, faire des annonces ciblées.' },
  { icone: UserCog, titre: 'Administrateur', texte: 'Gérer les comptes, la structure académique, les requêtes des modérateurs et le journal d’activités.' },
]

const CHIFFRES = [
  { valeur: '97,1 %', libelle: 'des étudiants recevaient leurs documents via les groupes WhatsApp' },
  { valeur: '43,2 %', libelle: 'des répondants sans système de classement fiable sur leur appareil' },
  { valeur: '102', libelle: 'étudiants interrogés lors de la collecte des besoins' },
  { valeur: '10', libelle: 'départements couverts, de la classe préparatoire au cycle master' },
]

function ApercuInterface() {
  return (
    <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-carte">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-800 text-white">
            <FileStack className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-[13px] font-bold text-slate-900">GED ENSPD</p>
            <p className="text-[11px] text-slate-500">Explorateur — GIT</p>
          </div>
        </div>
        <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500">2026-2027</span>
      </div>
      <div className="space-y-2.5 py-3">
        {[
          { titre: 'Polycopié — Algorithmique avancée', module: 'Génie Logiciel — ING3', statut: 'VALIDE', visibilite: 'PUBLIC' },
          { titre: 'Compte rendu TP 4 — Sockets TCP/IP', module: 'Réseaux informatiques', statut: 'VALIDE', visibilite: 'FILIERE' },
          { titre: 'Emploi du temps — Semestre 6', module: 'Génie Logiciel — ING3', statut: 'EN_ATTENTE', visibilite: 'PROMOTION' },
        ].map((d) => (
          <div key={d.titre} className="rounded-xl border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-slate-800">{d.titre}</p>
                <p className="truncate text-[11px] text-slate-500">{d.module}</p>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <div className="mt-2 flex gap-1.5">
              <BadgeStatut statut={d.statut} />
              <BadgeVisibilite visibilite={d.visibilite} />
            </div>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
        Commentaires, versions et téléchargement contrôlé par les droits d’accès
      </div>
    </div>
  )
}

export default function Accueil() {
  const { utilisateur } = useAuth()

  return (
    <div className="min-h-screen bg-surface">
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
            <a href="#fonctionnalites" className="transition-colors hover:text-brand-800">Fonctionnalités</a>
            <a href="#deroulement" className="transition-colors hover:text-brand-800">Comment ça marche</a>
            <a href="#roles" className="transition-colors hover:text-brand-800">Rôles</a>
          </nav>
          <div className="flex items-center gap-2">
            {utilisateur ? (
              <Link to="/explorateur">
                <Bouton taille="sm">Ouvrir la plateforme</Bouton>
              </Link>
            ) : (
              <>
                <Link to="/connexion">
                  <Bouton variante="secondaire" taille="sm">Se connecter</Bouton>
                </Link>
                <Link to="/inscription" className="hidden sm:block">
                  <Bouton taille="sm">Créer un compte</Bouton>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-contenu items-center gap-10 px-4 py-14 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[13px] font-medium text-brand-800">
              Projet étudiant — École Nationale Supérieure Polytechnique de Douala
            </p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900 sm:text-4xl lg:text-[2.6rem]">
              La documentation de l’ENSPD, enfin au même endroit.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              GED ENSPD centralise, classe et sécurise les documents utiles à toutes les filières et à toutes
              les promotions : cours, fiches de TD, annales, comptes rendus de TP, rapports et formulaires
              officiels. Déposez un document une fois — il reste trouvable, versionné et diffusable pour tout le monde.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link to="/connexion">
                <Bouton taille="lg">
                  Se connecter
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Bouton>
              </Link>
              <Link to="/inscription">
                <Bouton variante="secondaire" taille="lg">Créer un compte étudiant</Bouton>
              </Link>
            </div>
            <ul className="mt-6 space-y-1.5 text-sm text-slate-600">
              {['Classement par département, filière et promotion', 'Recherche insensible aux accents et à la casse', 'Validation par un modérateur avant diffusion'].map((point) => (
                <li key={point} className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="mx-auto w-full max-w-md">
            <ApercuInterface />
            <p className="mt-3 text-center text-xs text-slate-400">
              Aperçu de l’explorateur — chaque document porte son statut et sa visibilité
            </p>
          </div>
        </section>

        {/* Chiffres issus de l’enquête */}
        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto grid max-w-contenu grid-cols-2 gap-6 px-4 py-8 lg:grid-cols-4 lg:px-8">
            {CHIFFRES.map((c) => (
              <div key={c.valeur}>
                <p className="text-2xl font-bold text-brand-800">{c.valeur}</p>
                <p className="mt-1 text-[13px] leading-snug text-slate-500">{c.libelle}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Fonctionnalités */}
        <section id="fonctionnalites" className="mx-auto max-w-contenu px-4 py-14 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Tout ce qu’une GED doit faire — et rien de superflu</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Les fonctionnalités suivantes reprennent le cahier des charges du projet, priorisées par l’enquête
              menée auprès des étudiants de l’école.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FONCTIONNALITES.map((f) => (
              <Carte key={f.titre} className="p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <f.icone className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3.5 text-sm font-semibold text-slate-900">{f.titre}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{f.texte}</p>
              </Carte>
            ))}
          </div>
        </section>

        {/* Comment ça marche */}
        <section id="deroulement" className="border-y border-slate-200 bg-white">
          <div className="mx-auto max-w-contenu px-4 py-14 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Le parcours d’un document, du dépôt à l’archive</h2>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {ETAPES.map((e) => (
                <div key={e.numero} className="relative rounded-xl border border-slate-200 bg-surface p-5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-800 text-sm font-bold text-white">{e.numero}</span>
                  <h3 className="mt-3.5 flex items-center gap-2 text-sm font-semibold text-slate-900">
                    {e.numero === '1' && <Upload className="h-4 w-4 text-slate-400" aria-hidden="true" />}
                    {e.titre}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{e.texte}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Rôles */}
        <section id="roles" className="mx-auto max-w-contenu px-4 py-14 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Quatre rôles, des droits clairs</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Le rôle est déduit du compte — il n’est jamais choisi librement à l’inscription. Les comptes
              enseignants, modérateurs et administrateurs sont attribués par l’administration.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES.map((r) => (
              <Carte key={r.titre} className="p-5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <r.icone className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3.5 text-sm font-semibold text-slate-900">{r.titre}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">{r.texte}</p>
              </Carte>
            ))}
          </div>
        </section>

        {/* Appel à l’action */}
        <section className="mx-auto max-w-contenu px-4 pb-16 lg:px-8">
          <div className="rounded-2xl border border-brand-200 bg-brand-50 px-6 py-10 text-center sm:px-10">
            <h2 className="text-xl font-bold text-brand-900 sm:text-2xl">Prêt à ranger vos documents une fois pour toutes ?</h2>
            <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-brand-800/80">
              Connectez-vous avec votre matricule ou votre e-mail institutionnel, explorez les documents de votre
              promotion et déposez votre première contribution. Les comptes de démonstration sont présentés sur la page de connexion.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/connexion">
                <Bouton taille="lg">Se connecter</Bouton>
              </Link>
              <Link to="/inscription">
                <Bouton variante="secondaire" taille="lg">Créer un compte</Bouton>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-contenu flex-col items-center justify-between gap-3 px-4 py-6 text-center text-xs text-slate-500 sm:flex-row sm:text-left lg:px-8">
          <p>
            GED ENSPD — Projet de gestion électronique des documents, conçu par les étudiants de Génie Logiciel 3,
            dans le cadre du cours « Concepts généraux des systèmes d’information ». Année académique 2026-2027.
          </p>
          <p>École Nationale Supérieure Polytechnique de Douala</p>
        </div>
      </footer>
    </div>
  )
}
