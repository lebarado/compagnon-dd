import { beforeAll, describe, expect, it } from 'vitest'
import { chargerPackTest, moine, packPresent } from '../test/pack'
import { choixEnAttente, valeurCarac } from './calculs'
import { reducteur, type Personnage } from '../etat/personnage'

/** Moine recopié depuis sa fiche papier au niveau 3 : ses caracs font foi. */
function recopie(): Personnage {
  const p = moine(3)
  return { ...p, fiche: { ...p.fiche, caracs: { for: 10, dex: 16, con: 14, int: 10, sag: 15, cha: 8 } } }
}

describe.skipIf(!packPresent)('fiche papier puis montée de niveau', () => {
  beforeAll(() => {
    chargerPackTest()
  })

  it("au niveau 4, l'amélioration de caractéristique se demande et s'ajoute à la valeur recopiée", () => {
    const q = reducteur(recopie(), { type: 'niveau', pv: 'fixe' })!
    expect(q.fiche?.niveau).toBe(3)
    // Le don du niveau 4 est à choisir, puis ses deux points.
    const don = choixEnAttente(q).find((c) => c.choix.type === 'don')!
    expect(don).toBeDefined()
    let r = reducteur(q, { type: 'choix', cle: don.cle, valeurs: ['amelioration-de-caracteristique'] })!
    const points = choixEnAttente(r).find((c) => c.choix.type === 'carac')!
    expect(points).toBeDefined()
    r = reducteur(r, { type: 'choix', cle: points.cle, valeurs: ['dex', 'dex'] })!
    expect(valeurCarac(r, 'dex')).toBe(18)
    expect(valeurCarac(r, 'sag')).toBe(15)
  })

  it('les choix de carac déjà comptés dans la fiche ne se redemandent pas', () => {
    const p = recopie()
    expect(choixEnAttente({ ...p, fiche: { ...p.fiche, niveau: 3 } }).some((c) => c.choix.type === 'carac')).toBe(false)
  })
})
