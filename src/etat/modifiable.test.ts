import { beforeAll, describe, expect, it } from 'vitest'
import { bmDe, classeArmure, competence, initiative, maitriseSauvegarde, mainsNues, ressourceMax, sauvegarde, vitesse } from '../regles/calculs'
import { reducteur } from './personnage'
import { chargerPackTest, moine, packPresent } from '../test/pack'

describe.skipIf(!packPresent)('valeurs fixées à la main', () => {
  beforeAll(() => {
    chargerPackTest()
  })

  it('remplacent le calcul, puis y reviennent', () => {
    const p = moine(1)
    const q = reducteur(p, { type: 'fiche', fiche: { ca: 18, initiative: 5, vitesse: 10.5, bm: 3 } })!
    expect([classeArmure(q), initiative(q), vitesse(q), bmDe(q)]).toEqual([18, 5, 10.5, 3])
    // Le bonus de maîtrise fixé se répercute sur les jets maîtrisés.
    expect(sauvegarde(q, 'dex')).toBe(sauvegarde(p, 'dex') + 1)
    const r = reducteur(q, { type: 'fiche', fiche: { ca: undefined, bm: undefined } })!
    expect(classeArmure(r)).toBe(classeArmure(p))
    expect(bmDe(r)).toBe(2)
    expect(initiative(r)).toBe(5)
  })

  it('sauvegardes, compétences, ressources et mains nues', () => {
    const p = reducteur(moine(3), {
      type: 'fiche',
      fiche: { sauvegardes: ['sag'], competences: ['perception'], expertises: [], ressources: { credo: 5 }, mainsNues: { toucher: 7, degats: '1d8+3' } },
    })!
    expect(maitriseSauvegarde(p, 'sag')).toBe(true)
    expect(maitriseSauvegarde(p, 'dex')).toBe(false)
    expect(competence(p, 'acrobaties')).toBe(3)
    expect(ressourceMax(p, 'credo')).toBe(5)
    expect(mainsNues(p)).toMatchObject({ toucher: 7, degats: '1d8+3' })
  })

  it('attaques et aptitudes libres', () => {
    let p = reducteur(moine(1), { type: 'attaqueLibre', attaque: { id: 'a', nom: 'Lance', toucher: '+5', degats: '1d8+3', note: '' } })!
    p = reducteur(p, { type: 'aptitudeLibre', aptitude: { id: 'b', nom: 'Règle maison', texte: '…', groupe: 'don' } })!
    expect(p.attaquesLibres?.[0].nom).toBe('Lance')
    p = reducteur(p, { type: 'retirerAttaqueLibre', id: 'a' })!
    expect(p.attaquesLibres).toEqual([])
    expect(p.aptitudesLibres).toHaveLength(1)
  })
})
