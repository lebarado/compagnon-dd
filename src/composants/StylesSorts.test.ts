import { describe, expect, it } from 'vitest'
import { aLeStyle, etiquetteDegats, etiquetteStyles, grouperSorts } from './StylesSorts'
import type { Sort } from '../regles/types'

const sort = (id: string, niveau: number, styles?: string[]): Sort =>
  ({ id, nom: id, niveau, styles, ecole: '', classes: [], incantation: 'action', portee: '', composantes: '', duree: '', page: 239, resume: '' }) as Sort

describe('styles des sorts', () => {
  const sorts = [sort('b', 1, ['controle', 'degats']), sort('a', 0, ['degats']), sort('c', 2)]

  it('range par style principal, dans l’ordre des styles', () => {
    const g = grouperSorts(sorts, 'style')
    expect(g.map((x) => x.cle)).toEqual(['degats', 'controle', 'pratique'])
    expect(g[0].sorts.map((s) => s.id)).toEqual(['a'])
  })

  it('reste par niveau avec un pack sans styles', () => {
    expect(grouperSorts([sort('x', 1), sort('y', 0)], 'style').map((x) => x.titre)).toEqual(['Sorts mineurs', 'Niveau 1'])
  })

  it('range par niveau', () => {
    expect(grouperSorts(sorts, 'niveau').map((x) => x.titre)).toEqual(['Sorts mineurs', 'Niveau 1', 'Niveau 2'])
  })

  it('filtre sur tous les styles d’un sort', () => {
    expect(sorts.filter((s) => aLeStyle(s, 'degats')).map((s) => s.id)).toEqual(['b', 'a'])
    expect(etiquetteStyles(sorts[0])).toBe('Contrôle, Dégâts · ')
    expect(etiquetteStyles(sorts[2])).toBe('')
  })
})

describe('dégâts des sorts', () => {
  const avec = (id: string, moyenne: number | undefined, types: string[], zone: boolean) => ({ ...sort(id, 1, ['degats']), degats: { moyenne, types, zone } }) as Sort
  const sorts = [avec('boule', 28, ['feu'], true), avec('trait', 5.5, ['feu'], false), avec('orbe', 13.5, ['acide', 'froid'], false), avec('arme', undefined, [], false), sort('bouclier', 1, ['protection'])]

  it('classe par puissance, la plus forte moyenne d’abord', () => {
    const g = grouperSorts(sorts, 'puissance')
    expect(g.map((x) => [x.cle, x.sorts.map((s) => s.id).join()])).toEqual([
      ['gros', 'boule'],
      ['moyens', 'orbe'],
      ['petits', 'trait'],
      ['variables', 'arme'],
      ['sans', 'bouclier'],
    ])
  })

  it('classe par élément, un sort à deux éléments dans les deux', () => {
    const g = grouperSorts(sorts, 'element')
    expect(g.map((x) => x.titre)).toEqual(['Acide', 'Feu', 'Froid', 'Divers', 'Sans dégâts'])
    expect(g[1].sorts.map((s) => s.id)).toEqual(['boule', 'trait'])
  })

  it('résume les dégâts en une ligne', () => {
    expect(etiquetteDegats(sorts[0])).toBe('Gros dégâts ≈ 28 · feu · zone')
    expect(etiquetteDegats(sorts[4])).toBe('')
  })
})
