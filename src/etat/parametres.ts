import { useSyncExternalStore } from 'react'

/**
 * Paramètres d'affichage, propres à l'appareil (localStorage), communs à tous les personnages.
 * `fiche` : disposition des caractéristiques sur Perso.
 *  - '2024' : feuille du manuel 2024, sauvegarde et compétences sous chaque caractéristique (par défaut) ;
 *  - '2014' : ancienne feuille, caractéristiques en colonne, puis un bloc « Jets de sauvegarde » et un bloc « Compétences ».
 * `interface` : identité graphique, 'carnet' (par défaut, styles-theme.css) ou 'epure' (styles-epure.css), posée en `data-style`.
 * `theme` : 'sombre' (par défaut, table à la lumière tamisée) ou 'clair' ; posé en `data-theme` sur <html>.
 */
export interface Parametres {
  fiche: '2024' | '2014'
  theme: 'sombre' | 'clair'
  interface: 'carnet' | 'epure'
}

const CLE = 'parametres'
const DEFAUT: Parametres = { fiche: '2024', theme: 'sombre', interface: 'carnet' }
const abonnes = new Set<() => void>()
let cache: Parametres | null = null

export function lireParametres(): Parametres {
  if (cache) return cache
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Parametres>
    cache = { fiche: brut.fiche === '2014' ? '2014' : '2024', theme: brut.theme === 'clair' ? 'clair' : 'sombre', interface: brut.interface === 'epure' ? 'epure' : 'carnet' }
  } catch {
    cache = DEFAUT
  }
  return cache
}

export function changerParametres(p: Partial<Parametres>) {
  cache = { ...lireParametres(), ...p }
  localStorage.setItem(CLE, JSON.stringify(cache))
  appliquerTheme()
  abonnes.forEach((f) => f())
}

/** Couleur de la barre du téléphone, accordée au fond de chaque thème. */
const COULEUR_BARRE = {
  carnet: { sombre: '#11151b', clair: '#eceff3' },
  epure: { sombre: '#0a0a0a', clair: '#fafafa' },
}

export function appliquerTheme() {
  const { theme, interface: style } = lireParametres()
  document.documentElement.dataset.theme = theme
  document.documentElement.dataset.style = style
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COULEUR_BARRE[style][theme])
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme === 'clair' ? 'light' : 'dark')
}

export function useParametres(): Parametres {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f)
      return () => abonnes.delete(f)
    },
    lireParametres,
    () => DEFAUT,
  )
}
