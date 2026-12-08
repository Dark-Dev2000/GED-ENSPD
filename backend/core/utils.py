"""Utilitaires partagés : normalisation du texte, années académiques, extraits."""
import unicodedata

# Années académiques proposées dans les formulaires (identiques au front).
ANNEES_ACADEMIQUES = ['2026-2027', '2025-2026', '2024-2025']

NIVEAUX_ORDRE = ['CP1', 'CP2', 'ING1', 'ING2', 'ING3', 'M1', 'M2']

PLAFOND_TAILLE_OCTETS = 20 * 1024 * 1024  # 20 Mo — cahier des charges
SEUIL_AVERTISSEMENTS_SUSPENSION = 2

ROLES_VALIDES = ['ETUDIANT', 'ENSEIGNANT', 'MODERATEUR', 'ADMINISTRATEUR']


def sans_accents(chaine):
    """Supprime les accents d'une chaîne (recherche insensible aux accents)."""
    decompose = unicodedata.normalize('NFD', str(chaine or ''))
    return ''.join(c for c in decompose if not unicodedata.combining(c))


def normaliser(chaine):
    """Minuscules + sans accents + espaces compactés (identique au front)."""
    return ' '.join(sans_accents(chaine).lower().split())


def slugifier(texte):
    """Version ASCII d'un titre, utilisée pour nommer les fichiers téléchargés."""
    import re

    brut = re.sub(r'[^a-z0-9]+', '-', normaliser(texte)).strip('-')
    return (brut[:60].rstrip('-') or 'document')


def extrait(texte, longueur=120):
    """Premiers caractères d'un texte, pour les notifications."""
    t = ' '.join(str(texte or '').split())
    return t[: max(0, longueur - 1)] + '…' if len(t) > longueur else t
