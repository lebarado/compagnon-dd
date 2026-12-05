import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'
import './styles-moteur.css'
import '@fontsource/cinzel/600.css'
import '@fontsource/cinzel/700.css'
import './styles-theme.css'

// Toucher un champ de nombre sélectionne sa valeur : on tape directement la nouvelle, sans effacer l'ancienne.
document.addEventListener('focusin', (e) => {
  const champ = e.target
  if (champ instanceof HTMLInputElement && (champ.type === 'number' || champ.inputMode === 'numeric')) {
    // Les champs `number` ne gèrent pas setSelectionRange : select() après la pose du curseur.
    setTimeout(() => champ.select(), 0)
  }
})

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
