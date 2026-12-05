import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'
import './styles-moteur.css'
import '@fontsource-variable/manrope'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/jetbrains-mono'
import './styles-theme.css'
import './styles-epure.css'
import { appliquerTheme } from './etat/parametres'

appliquerTheme()

// Toucher un champ de nombre sélectionne sa valeur : on tape directement la nouvelle, sans effacer l'ancienne.
document.addEventListener('focusin', (e) => {
  const champ = e.target
  if (champ instanceof HTMLInputElement && (champ.type === 'number' || champ.inputMode === 'numeric')) {
    // Les champs `number` ne gèrent pas setSelectionRange : select() après la pose du curseur.
    setTimeout(() => champ.select(), 0)
  }
})

// Clavier du téléphone : la hauteur qu'il cache (`--clavier`) remonte les panneaux du bas au-dessus de lui.
// Chrome Android redimensionne déjà la page (interactive-widget) ; ceci couvre les autres navigateurs.
const vv = window.visualViewport
if (vv) {
  const majClavier = () => {
    const cache = Math.max(0, window.innerHeight - vv.height - vv.offsetTop)
    document.documentElement.style.setProperty('--clavier', `${Math.round(cache)}px`)
    // Le champ actif reste visible au-dessus du clavier.
    if (cache > 0 && document.activeElement instanceof HTMLElement && document.activeElement.closest('.feuille')) {
      document.activeElement.scrollIntoView({ block: 'nearest' })
    }
  }
  vv.addEventListener('resize', majClavier)
  vv.addEventListener('scroll', majClavier)
}

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
