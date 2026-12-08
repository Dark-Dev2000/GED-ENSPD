/** Utilitaires de la reconnaissance de texte (OCR) du scanner.
 * tesseract.js renvoie un texte brut qui contient beaucoup de bruit :
 * lignes vides multiples, espaces de fin, tirets de césure — on nettoie
 * ici avant affichage et avant préremplissage du dépôt. */

/** Nettoie le texte brut sorti du moteur OCR :
 * normalise les fins de ligne, supprime les espaces traînantes,
 * compresse les lignes vides (jamais plus d'une ligne séparatrice)
 * et les espaces multiples au sein d'une ligne. */
export function nettoyerTexteOcr(brut) {
  return String(brut || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n')
    .map((ligne) => ligne.trim())
    .join('\n')
    .trim()
}

/** Tronque proprement un texte OCR pour préremplir la description du dépôt :
 * coupe au dernier mot avant la limite (sans couper un mot en deux) et
 * signale la suite par une ellipse. */
export function resumeTexteOcr(texte, max = 1000) {
  const textePropre = nettoyerTexteOcr(texte)
  if (textePropre.length <= max) return textePropre
  const coupe = textePropre.slice(0, max)
  const dernierEspace = coupe.lastIndexOf(' ')
  const tronque = dernierEspace > max * 0.6 ? coupe.slice(0, dernierEspace) : coupe
  return `${tronque.trimEnd()} …`
}

/** Un texte OCR n'est exploitable qu'à partir d'un minimum de caractères
 * significatifs (hors espaces) — en dessous, la photo était probablement
 * vide, floue ou illisible : on prévient l'utilisateur plutôt que de
 * préremplir le dépôt avec du bruit. */
export function estTexteUtilisable(texte, seuil = 12) {
  return texte.replace(/\s/g, '').length >= seuil
}

/** Libellé synthétique du volume reconnu, pour l'interface du scanner. */
export function decrireVolumeTexte(texte) {
  const caracteres = texte.replace(/\s/g, '').length
  const mots = texte.split(/\s+/).filter(Boolean).length
  return `${mots} mot${mots > 1 ? 's' : ''} · ${caracteres} caractères`
}
