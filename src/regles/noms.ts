import { regles } from './pack'
import type { IdCarac } from './types'

export const nomCompetence = (id: string) => regles.competences.liste.find((c) => c.id === id)?.nom ?? id
export const nomCarac = (id: IdCarac) => regles.caracteristiques.liste.find((c) => c.id === id)?.nom ?? id
export const abrevCarac = (id: IdCarac) => regles.caracteristiques.liste.find((c) => c.id === id)?.abrev ?? id
export const metres = (m: number) => `${String(m).replace('.', ',')} m`

/** Identifiant à partir d'un nom : minuscules, sans accents, tirets. */
export function slug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[’']/g, '-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/** Comparaison de recherche : insensible à la casse et aux accents. */
export function correspond(texte: string, recherche: string): boolean {
  if (!recherche.trim()) return true
  const t = slug(texte)
  return slug(recherche)
    .split('-')
    .filter(Boolean)
    .every((mot) => t.includes(mot))
}

export const NOMS_TEMPS: Record<string, string> = { action: 'Action', bonus: 'Action Bonus', reaction: 'Réaction', long: 'Plus long' }

/** Styles de jeu des sorts, dans l'ordre d'affichage. */
export const STYLES_SORT: { id: string; nom: string; aide: string }[] = [
  { id: 'degats', nom: 'Dégâts', aide: 'Blesser une ou plusieurs cibles' },
  { id: 'controle', nom: 'Contrôle', aide: 'Entraver, renverser, neutraliser, gêner' },
  { id: 'protection', nom: 'Protection', aide: 'CA, pv temporaires, résistances' },
  { id: 'soins', nom: 'Soins', aide: 'Rendre des pv, guérir, ramener à la vie' },
  { id: 'renfort', nom: 'Renfort', aide: 'Rendre un allié meilleur' },
  { id: 'deplacement', nom: 'Déplacement', aide: 'Téléporter, voler, aller plus vite' },
  { id: 'savoir', nom: 'Détection', aide: 'Percevoir, communiquer, apprendre' },
  { id: 'ruse', nom: 'Ruse', aide: 'Illusions, déguisements, charmes, discrétion' },
  { id: 'creatures', nom: 'Créatures', aide: 'Convoquer ou animer des alliés' },
  { id: 'pratique', nom: 'Pratique', aide: 'Petits effets utiles hors combat' },
]
export const nomStyle = (id: string) => STYLES_SORT.find((s) => s.id === id)?.nom ?? id
/** Style principal d'un sort (le premier), « pratique » s'il n'en a pas. */
export const stylePrincipal = (s: { styles?: string[] }) => s.styles?.[0] ?? 'pratique'
