import { beforeAll, describe, expect, it } from 'vitest'
import { appliquer, valeursDe, valeursVides } from './FormulaireFiche'
import { choixEnAttente, competence, mod, pvMax, valeurCarac } from '../regles/calculs'
import { personnageVierge, reducteur } from '../etat/personnage'
import { chargerPackTest, packPresent } from '../test/pack'

describe.skipIf(!packPresent)('fiche recopiée', () => {
  beforeAll(() => {
    chargerPackTest()
  })

  const fiche = () =>
    appliquer(personnageVierge(), {
      ...valeursVides(),
      nom: 'Thorin',
      classe: 'moine',
      niveau: 3,
      sousClasse: null,
      espece: 'nain',
      historique: 'fermier',
      caracs: { for: 12, dex: 17, con: 14, int: 8, sag: 16, cha: 10 },
      pvMax: 27,
      competences: ['acrobaties', 'perception'],
      expertises: ['perception'],
    })

  it('les valeurs recopiées font foi sur les calculs', () => {
    const p = fiche()
    expect(valeurCarac(p, 'dex')).toBe(17)
    expect(mod(p, 'sag')).toBe(3)
    expect(pvMax(p)).toBe(27)
    // Perception : Sag +3, expertise au niveau 3 (bonus de maîtrise +2, doublé).
    expect(competence(p, 'perception')).toBe(7)
    expect(competence(p, 'athletisme')).toBe(1)
  })

  it('pas de choix de caractéristique ni de compétence en attente : ils sont dans la fiche', () => {
    expect(choixEnAttente(fiche()).filter((c) => ['carac', 'competence', 'expertise'].includes(c.choix.type))).toEqual([])
  })

  it('monter de niveau ajoute le gain de PV au maximum recopié', () => {
    const p = { ...fiche(), pv: 27 }
    const q = reducteur(p, { type: 'niveau', pv: 'fixe' })!
    // Moine d8 : 5 + Con +2 = 7 ; Ténacité naine +1 ; Robuste (don du Fermier) +2.
    expect(pvMax(q)).toBe(37)
    expect(q.pv).toBe(37)
  })

  it('modifier puis réenregistrer rend les mêmes valeurs', () => {
    const p = fiche()
    expect(valeursDe(appliquer(p, valeursDe(p)))).toEqual(valeursDe(p))
  })
})
