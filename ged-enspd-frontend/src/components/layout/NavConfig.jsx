/** Configuration de la navigation : sections et liens selon le rôle connecté. */

import {
  LayoutGrid, Search, Archive, Upload, FolderCheck, Bell, ShieldCheck, Users,
  Megaphone, Inbox, Shield, FileText, MessageSquare, Database, ScrollText,
} from 'lucide-react'
import { peutDeposer } from '../../utils/roles'

export function sectionsNavigation(role) {
  const sections = [
    {
      titre: null,
      liens: [
        { chemin: '/explorateur', libelle: 'Explorateur', icone: LayoutGrid, fin: true },
        { chemin: '/recherche', libelle: 'Recherche', icone: Search },
        { chemin: '/archive', libelle: 'Archive', icone: Archive, fin: true },
      ],
    },
  ]

  const espace = []
  if (peutDeposer(role)) {
    espace.push({ chemin: '/depot', libelle: 'Dépôt', icone: Upload, fin: true })
    espace.push({ chemin: '/mes-documents', libelle: 'Mes documents', icone: FolderCheck, fin: true })
  }
  espace.push({ chemin: '/notifications', libelle: 'Notifications', icone: Bell, fin: true })
  sections.push({ titre: 'Mon espace', liens: espace })

  if (role === 'MODERATEUR') {
    sections.push({
      titre: 'Modération',
      liens: [
        { chemin: '/moderation/documents', libelle: 'Bannette de validation', icone: ShieldCheck, fin: true },
        { chemin: '/moderation/utilisateurs', libelle: 'Utilisateurs du périmètre', icone: Users, fin: true },
        { chemin: '/annonces', libelle: 'Annonces', icone: Megaphone, fin: true },
      ],
    })
  }

  if (role === 'ADMINISTRATEUR') {
    sections.push({
      titre: 'Administration',
      liens: [
        { chemin: '/annonces', libelle: 'Annonces', icone: Megaphone, fin: true },
        { chemin: '/admin/requetes', libelle: 'Requêtes', icone: Inbox, fin: true },
        { chemin: '/admin/moderateurs', libelle: 'Modérateurs', icone: Shield, fin: true },
        { chemin: '/admin/comptes', libelle: 'Comptes', icone: Users, fin: true },
        { chemin: '/admin/documents', libelle: 'Documents', icone: FileText, fin: true },
        { chemin: '/admin/commentaires', libelle: 'Commentaires', icone: MessageSquare, fin: true },
        { chemin: '/admin/structure', libelle: 'Structure académique', icone: Database, fin: true },
        { chemin: '/admin/journal', libelle: "Journal d’activités", icone: ScrollText, fin: true },
      ],
    })
  }

  return sections
}

/** Liens de la barre de navigation inférieure (mobile). */
export function liensNavMobile(role) {
  const liens = [
    { chemin: '/explorateur', libelle: 'Accueil', icone: LayoutGrid, fin: true },
    { chemin: '/recherche', libelle: 'Recherche', icone: Search },
  ]
  if (peutDeposer(role)) liens.push({ chemin: '/depot', libelle: 'Déposer', icone: Upload, fin: true })
  liens.push({ chemin: '/notifications', libelle: 'Notifications', icone: Bell, fin: true })
  return liens
}
