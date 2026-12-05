import { beforeAll, describe, expect, it } from 'vitest'
import { chargerPackTest, moine, packPresent } from '../test/pack'
import { nouveautesNiveau } from './niveau'
import { cumulerNouveautes, reducteur } from '../etat/personnage'

describe.skipIf(!packPresent)('nouveautés de niveau', () => {
  beforeAll(() => {
    chargerPackTest()
  })

  it('le moine 4 → 5 voit son bonus de maîtrise, ses mains nues et son Credo changer', () => {
    const avant = moine(4)
    const ids = nouveautesNiveau(avant, { ...avant, niveau: 5 })
    const par = new Map(ids.map((n) => [n.id, n]))
    expect(par.get('bm')).toMatchObject({ avant: '+2', apres: '+3', cible: 'bm' })
    expect(par.get('mains-nues')?.avant).not.toBe(par.get('mains-nues')?.apres)
    expect([...par.keys()].some((k) => k.startsWith('apt:'))).toBe(true)
    expect(par.get('pv')).toBeDefined()
  })

  it("rien n'est noté tant que le niveau n'est pas validé ; ensuite tout est à voir", () => {
    const p = moine(4)
    expect(p.nouveautes).toBeUndefined()
    const q = reducteur(p, { type: 'niveau', pv: 'fixe' })!
    expect(q.niveau).toBe(5)
    expect(q.nouveautes?.niveau).toBe(5)
    expect(q.nouveautes!.liste.some((n) => n.cible === 'bm')).toBe(true)
    const r = reducteur(q, { type: 'vu', cibles: ['bm'] })!
    expect(r.nouveautes!.liste.some((n) => n.cible === 'bm')).toBe(false)
    expect(reducteur(r, { type: 'vu' })!.nouveautes).toBeUndefined()
  })

  it('deux niveaux sans regarder : un chiffre garde sa valeur de départ', () => {
    let p = reducteur(moine(3), { type: 'niveau', pv: 'fixe' })!
    p = reducteur(p, { type: 'niveau', pv: 'fixe' })!
    const pv = p.nouveautes!.liste.find((n) => n.id === 'pv')!
    expect(Number(pv.apres) - Number(pv.avant)).toBeGreaterThan(Number(nouveautesNiveau(moine(4), moine(5)).find((n) => n.id === 'pv')!.apres) - Number(nouveautesNiveau(moine(4), moine(5)).find((n) => n.id === 'pv')!.avant))
  })
})

describe('cumul des nouveautés', () => {
  it('retire un chiffre revenu à sa valeur de départ', () => {
    const a = [{ id: 'ca', ecran: 'perso' as const, cible: 'ca', titre: 'CA', avant: '15', apres: '16' }]
    expect(cumulerNouveautes(a, [{ ...a[0], avant: '16', apres: '15' }])).toEqual([])
    expect(cumulerNouveautes(a, [{ ...a[0], avant: '16', apres: '17' }])[0]).toMatchObject({ avant: '15', apres: '17' })
  })
})
