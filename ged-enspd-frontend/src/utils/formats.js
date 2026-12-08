/**
 * Utilitaires de formatage partagés par toute l’application.
 */

/** Supprime les accents d’une chaîne (pour une recherche insensible aux accents). */
export function supprimerAccents(chaine) {
  return String(chaine ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

/** Normalisation complète : minuscules + sans accents + espaces compactés. */
export function normaliser(chaine) {
  return supprimerAccents(chaine).toLowerCase().replace(/\s+/g, ' ').trim()
}

const formatDateCourte = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
const formatDateComplete = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
})

/** « 12 nov. 2026 » */
export function formatDate(iso) {
  if (!iso) return '—'
  return formatDateCourte.format(new Date(iso))
}

/** « 12 nov. 2026, 14:30 » */
export function formatDateHeure(iso) {
  if (!iso) return '—'
  return formatDateComplete.format(new Date(iso))
}

/** « il y a 3 j » / « il y a 2 h » / « à l’instant » */
export function dateRelative(iso) {
  if (!iso) return '—'
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60000)
  if (minutes < 1) return "à l’instant"
  if (minutes < 60) return `il y a ${minutes} min`
  const heures = Math.floor(minutes / 60)
  if (heures < 24) return `il y a ${heures} h`
  const jours = Math.floor(heures / 24)
  if (jours < 31) return `il y a ${jours} j`
  return formatDate(iso)
}

/** Taille lisible : « 1,2 Mo » */
export function formatTaille(octets) {
  if (octets == null || Number.isNaN(Number(octets))) return '—'
  const o = Number(octets)
  if (o < 1024) return `${o} o`
  if (o < 1024 * 1024) return `${(o / 1024).toFixed(0)} Ko`
  return `${(o / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`
}

/** Initiales pour les avatars : « Nadège Tchoumi » → « NT » */
export function initiales(prenom, nom) {
  const p = (prenom || '').trim().charAt(0)
  const n = (nom || '').trim().charAt(0)
  return ((p + n) || '?').toUpperCase()
}

/** Nom complet : « Nadège Tchoumi » */
export function nomComplet(entite) {
  if (!entite) return '—'
  return [entite.prenom, entite.nom].filter(Boolean).join(' ') || '—'
}

export const LIBELLES_STATUT = {
  EN_ATTENTE: 'En attente',
  VALIDE: 'Validé',
  REJETE: 'Rejeté',
  ARCHIVE: 'Archivé',
  SUPPRIME: 'Supprimé',
}

export const LIBELLES_VISIBILITE = {
  PUBLIC: 'Public',
  FILIERE: 'Filière',
  PROMOTION: 'Promotion',
  DEPARTEMENT: 'Département',
  RESTREINT: 'Restreint',
}

/** Aide courte affichée à côté du sélecteur de visibilité. */
export const AIDES_VISIBILITE = {
  PUBLIC: 'Visible par tous les utilisateurs connectés de l’école.',
  FILIERE: 'Visible par les membres de la filière concernée.',
  PROMOTION: 'Visible par les membres de la promotion concernée.',
  DEPARTEMENT: 'Visible par les membres du département concerné.',
  RESTREINT: 'Visible uniquement par l’auteur et l’administration (ex. relevés de notes).',
}

export const LIBELLES_ORIGINE = {
  IMPORT: 'Import',
  CREATION: 'Création directe',
  SCAN: 'Scan',
}

/** Années académiques proposées dans les formulaires. */
export const ANNEES_ACADEMIQUES = ['2026-2027', '2025-2026', '2024-2025']

/** Niveaux de promotion utilisés par la plateforme. */
export const NIVEAUX = [
  { code: 'CP1', libelle: 'Classe préparatoire intégrée — 1re année' },
  { code: 'CP2', libelle: 'Classe préparatoire intégrée — 2e année' },
  { code: 'ING1', libelle: 'Cycle ingénieur — 1re année' },
  { code: 'ING2', libelle: 'Cycle ingénieur — 2e année' },
  { code: 'ING3', libelle: 'Cycle ingénieur — 3e année' },
  { code: 'M1', libelle: 'Cycle master — 1re année' },
  { code: 'M2', libelle: 'Cycle master — 2e année' },
]

/** Surligne les occurrences de `motif` dans `texte` (retourne un tableau de segments). */
export function segmentsSurlignes(texte, motif) {
  const brut = String(texte ?? '')
  const terme = normaliser(motif)
  if (!terme) return [{ texte: brut, surligne: false }]
  const sansAccents = supprimerAccents(brut)
  const segments = []
  let curseur = 0
  let index = sansAccents.toLowerCase().indexOf(terme)
  while (index !== -1) {
    if (index > curseur) segments.push({ texte: brut.slice(curseur, index), surligne: false })
    segments.push({ texte: brut.slice(index, index + terme.length), surligne: true })
    curseur = index + terme.length
    index = sansAccents.toLowerCase().indexOf(terme, curseur)
  }
  if (curseur < brut.length) segments.push({ texte: brut.slice(curseur), surligne: false })
  return segments
}
