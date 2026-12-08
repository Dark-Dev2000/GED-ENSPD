/** Configuration de la navigation : sections et liens selon le rôle connecté.
 * Les libellés passent par la fonction de traduction t (LangueContext). */

import {
  LayoutGrid, Search, Archive, Upload, ScanLine, FolderCheck, Bell, ShieldCheck, Users,
  Megaphone, Inbox, Shield, FileText, MessageSquare, Database, ScrollText,
  UserRound, Settings,
} from 'lucide-react'
import { peutDeposer } from '../../utils/roles'

export function sectionsNavigation(role, t = (cle) => cle) {
  const sections = [
    {
      titre: null,
      liens: [
        { chemin: '/explorateur', libelle: t('nav.explorateur'), icone: LayoutGrid, fin: true },
        { chemin: '/recherche', libelle: t('nav.recherche'), icone: Search },
        { chemin: '/archive', libelle: t('nav.archive'), icone: Archive, fin: true },
      ],
    },
  ]

  const espace = []
  if (peutDeposer(role)) {
    espace.push({ chemin: '/depot', libelle: t('nav.depot'), icone: Upload, fin: true })
    espace.push({ chemin: '/scanner', libelle: t('nav.scanner'), icone: ScanLine, fin: true })
    espace.push({ chemin: '/mes-documents', libelle: t('nav.mesDocuments'), icone: FolderCheck, fin: true })
  }
  espace.push({ chemin: '/notifications', libelle: t('nav.notifications'), icone: Bell, fin: true })
  sections.push({ titre: t('nav.sectionEspace'), liens: espace })

  if (role === 'MODERATEUR') {
    sections.push({
      titre: t('nav.sectionModeration'),
      liens: [
        { chemin: '/moderation/documents', libelle: t('nav.bannette'), icone: ShieldCheck, fin: true },
        { chemin: '/moderation/utilisateurs', libelle: t('nav.utilisateursPerimetre'), icone: Users, fin: true },
        { chemin: '/annonces', libelle: t('nav.annonces'), icone: Megaphone, fin: true },
      ],
    })
  }

  if (role === 'ADMINISTRATEUR') {
    sections.push({
      titre: t('nav.sectionAdmin'),
      liens: [
        { chemin: '/annonces', libelle: t('nav.annonces'), icone: Megaphone, fin: true },
        { chemin: '/admin/requetes', libelle: t('nav.requetes'), icone: Inbox, fin: true },
        { chemin: '/admin/moderateurs', libelle: t('nav.moderateurs'), icone: Shield, fin: true },
        { chemin: '/admin/comptes', libelle: t('nav.comptes'), icone: Users, fin: true },
        { chemin: '/admin/documents', libelle: t('nav.documents'), icone: FileText, fin: true },
        { chemin: '/admin/commentaires', libelle: t('nav.commentaires'), icone: MessageSquare, fin: true },
        { chemin: '/admin/structure', libelle: t('nav.structure'), icone: Database, fin: true },
        { chemin: '/admin/journal', libelle: t('nav.journal'), icone: ScrollText, fin: true },
      ],
    })
  }

  sections.push({
    titre: t('nav.sectionCompte'),
    liens: [
      { chemin: '/profil', libelle: t('nav.profil'), icone: UserRound, fin: true },
      { chemin: '/parametres', libelle: t('nav.parametres'), icone: Settings, fin: true },
    ],
  })

  return sections
}

/** Liens de la barre de navigation inférieure (mobile). */
export function liensNavMobile(role, t = (cle) => cle) {
  const liens = [
    { chemin: '/explorateur', libelle: t('nav.accueilMobile'), icone: LayoutGrid, fin: true },
    { chemin: '/recherche', libelle: t('nav.recherche'), icone: Search },
  ]
  if (peutDeposer(role)) liens.push({ chemin: '/depot', libelle: t('nav.deposer'), icone: Upload, fin: true })
  liens.push({ chemin: '/notifications', libelle: t('nav.notifications'), icone: Bell, fin: true })
  return liens
}
