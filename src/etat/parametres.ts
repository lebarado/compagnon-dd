import { useSyncExternalStore } from 'react'

/**
 * Paramètres d'affichage, propres à l'appareil (localStorage), communs à tous les personnages.
 * `fiche` : disposition des caractéristiques sur Perso.
 *  - '2024' : feuille du manuel 2024, sauvegarde et compétences sous chaque caractéristique (par défaut) ;
 *  - '2014' : ancienne feuille, caractéristiques en colonne, puis un bloc « Jets de sauvegarde » et un bloc « Compétences ».
 */
export interface Parametres {
  fiche: '2024' | '2014'
}

const CLE = 'parametres'
const DEFAUT: Parametres = { fiche: '2024' }
const abonnes = new Set<() => void>()
let cache: Parametres | null = null

export function lireParametres(): Parametres {
  if (cache) return cache
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) ?? '{}') as Partial<Parametres>
    cache = { fiche: brut.fiche === '2014' ? '2014' : '2024' }
  } catch {
    cache = DEFAUT
  }
  return cache
}

export function changerParametres(p: Partial<Parametres>) {
  cache = { ...lireParametres(), ...p }
  localStorage.setItem(CLE, JSON.stringify(cache))
  abonnes.forEach((f) => f())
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
