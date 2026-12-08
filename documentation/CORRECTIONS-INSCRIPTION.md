# Correction du formulaire d'inscription (création de compte)

**Date :** 8 décembre 2026 · **Périmètre :** front-end React/Vite (le back-end Django est inchangé)

## 1. Diagnostic

Le formulaire de création de compte (`/inscription`) était **complètement inutilisable** :

1. **La liste « Promotion » restait désactivée** après le choix d'une filière —
   impossible de sélectionner sa promotion.
2. **À la soumission, tous les champs remplis étaient rejetés** avec le message
   générique « Required » (message par défaut de zod pour une valeur `undefined`).
   La création de compte était donc impossible.

### Cause racine

Dans `frontend/src/components/common/ui.jsx`, les composants de saisie
`Entree`, `ZoneTexte`, `Liste` (et `CaseACocher`) étaient de simples composants
fonction **sans `React.forwardRef`**. Or la page d'inscription utilise
react-hook-form : `{...register('prenom')}` attache un `ref` au composant.
React 18 jette ce ref (warning « Function components cannot be given refs »)
au lieu de le transmettre à l'élément `<input>`/`<select>` du DOM.

Conséquences en cascade :
- les champs n'étaient **jamais enregistrés** dans react-hook-form → valeurs
  toujours `undefined` malgré la saisie ;
- `watch('filiereId')` ne renvoyait jamais de valeur → l'effet de chargement
  des promotions ne se déclenchait pas → liste « Promotion » désactivée ;
- la validation zod échouait sur tous les champs (« Required »).

Le même bug cassait également le **formulaire de dépôt de documents**
(`frontend/src/components/documents/FormulaireDepot.jsx`), seul autre usage de
`register()` du projet. Les autres pages utilisent des champs contrôlés
(`value`/`onChange`) et n'étaient pas concernées.

Les 51 tests existants ne détectaient pas le défaut : aucune page utilisant
react-hook-form n'était couverte (le serveur simulé était testé directement
via axios, sans rendu de composants).

## 2. Corrections

| Fichier | Changement |
| --- | --- |
| `frontend/src/components/common/ui.jsx` | `Entree`, `ZoneTexte`, `Liste`, `CaseACocher` enveloppés dans `React.forwardRef` avec transmission de la ref à l'élément DOM. API (props) inchangée pour tous les autres usages. |
| `frontend/src/pages/public/Inscription.jsx` | Les erreurs métier du serveur (matricule/e-mail déjà utilisé, filière/promotion inconnue…) sont désormais affichées **en ligne, sous le champ concerné**, via `setError` de react-hook-form (au lieu d'un toast séparé). Suppression du hook `useToast` devenu inutilisé. |
| `frontend/src/pages/Inscription.test.jsx` | **Nouveau** — 4 tests de régression (jsdom + serveur simulé) : activation/chargement des promotions après choix de la filière ; création de compte réelle avec champs remplis ; messages de validation i18n sur formulaire vide ; erreur « Ce matricule est déjà utilisé. » affichée en ligne. |

## 3. Vérifications effectuées

- **Navigateur réel (Chrome, serveur Vite)** : parcours complet
  *inscription → « Compte créé avec succès » → connexion avec le compte
  nouvellement créé → redirection vers `/explorateur`* ✓ ; erreur inline
  « Ce matricule est déjà utilisé. » ✓ ; formulaire de dépôt : promotions
  chargées après choix de la filière ✓.
- **Mode API réelle (VITE_USE_MOCK=false + serveur Django)** : vérification de
  bout en bout sur un serveur Django réel — les promotions sont chargées depuis
  `GET /api/referentiels/promotions/?filiere=N` (format `{results, count}`
  conforme au contrat), l'inscription `POST /api/auth/inscription/` valide le
  couple filière/promotion (refus correct d'une promotion hors filière), le
  compte est créé et la connexion avec ce compte aboutit ✓ (tests curl et
  parcours navigateur complets).
- **Tests unitaires** : `npm test` → **55/55** (51 existants + 4 nouveaux) ✓.
  Vérification anti-régression : en réintroduisant temporairement l'ancien code
  (sans `forwardRef`), les 4 nouveaux tests échouent — ils attrapent bien le bug.
- **Build de production** : `npm run build` ✓ (avertissement de taille de chunk
  préexistant, non bloquant).
- **Back-end** : `python manage.py check` ✓ (aucun problème). Les 48 tests
  pytest nécessitent PostgreSQL et n'ont pas pu être exécutés dans l'environnement
  d'analyse (aucune modification du code Django de l'inscription n'a été faite ;
  la vue et le modèle ont été relus et sont cohérents avec le serveur simulé).

### Symptôme d'un projet non corrigé

Si la liste « Promotion » reste bloquée sur « Choisissez d'abord une filière »
et que la soumission affiche « Required » sous des champs pourtant remplis, la
version **d'origine** est encore en cours d'exécution. Vérifier que
`frontend/src/components/common/ui.jsx` contient bien `forwardRef` (correctif
clé), puis relancer le serveur de développement. Le warning React
« Function components cannot be given refs » dans la console du navigateur
trahit l'ancien code.

## 4. Observations sans impact bloquant (état du projet)

- En mode simulé (`VITE_USE_MOCK` actif par défaut), les données de
  démonstration vivent dans `localStorage` : la base de démonstration peut être
  réinitialisée depuis les paramètres administrateur si un compte de test
  encombre la liste.
- Le champ e-mail accepte toute adresse valide ; le libellé recommande
  l'adresse institutionnelle `@enspd.cm` conformément au cahier des charges.
