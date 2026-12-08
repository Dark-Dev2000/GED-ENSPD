import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/inter'
import './styles/index.css'
import App from './App'
import { appliquerTheme, CLE_THEME, VALEURS_THEME } from './context/ThemeContext'
import { CLE_LANGUE, LANGUES_DISPONIBLES } from './context/LangueContext'

// Application du thème et de la langue avant le premier rendu :
// évite le flash d'interface claire au démarrage en mode sombre.
let preferenceInitiale = 'systeme'
try {
  const valeur = localStorage.getItem(CLE_THEME)
  if (VALEURS_THEME.includes(valeur)) preferenceInitiale = valeur
} catch {
  /* stockage indisponible */
}
appliquerTheme(preferenceInitiale)

try {
  const langue = localStorage.getItem(CLE_LANGUE)
  document.documentElement.lang = LANGUES_DISPONIBLES.includes(langue) && langue === 'en' ? 'en' : 'fr'
} catch {
  /* stockage indisponible */
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
