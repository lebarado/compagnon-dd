import { describe, expect, it } from 'vitest'
import { nomDeBase, personnageVierge, reducteur, sessionCourante, type Personnage } from './personnage'

const appliquer = (p: Personnage, ...actions: Parameters<typeof reducteur>[1][]) => actions.reduce((q, a) => reducteur(q, a)!, p)

describe('note de session et ennemis affrontés', () => {
  it('crée la session au premier ennemi et regroupe par nom', () => {
    const p = appliquer(personnageVierge(), { type: 'rencontre', nom: 'Gobelin', nombre: 2 }, { type: 'rencontre', nom: 'gobelin 3', nombre: 1 }, { type: 'rencontre', nom: 'Loup', nombre: 1 })
    const s = sessionCourante(p)!
    expect(s.titre).toBe('Session 1')
    expect(s.rencontres!.map((r) => [r.nom, r.nombre])).toEqual([
      ['Gobelin', 3],
      ['Loup', 1],
    ])
  })

  it('la fin du combat reporte les notes des ennemis dans la session', () => {
    let p = appliquer(personnageVierge(), { type: 'rencontre', nom: 'Gobelin', nombre: 1 })
    p = appliquer(p, { type: 'ennemi', ennemi: { id: 'e1', nom: 'Gobelin 1', sante: 'vaincu', note: 'résiste au feu' } }, { type: 'finCombat' })
    expect(p.combat.ennemis).toEqual([])
    expect(sessionCourante(p)!.rencontres![0].note).toBe('résiste au feu')
  })

  it('après une session terminée, les ennemis vont dans une nouvelle', () => {
    let p = appliquer(personnageVierge(), { type: 'rencontre', nom: 'Gobelin', nombre: 1 })
    p = appliquer(p, { type: 'sessionEnCours', id: null }, { type: 'rencontre', nom: 'Ogre', nombre: 1 })
    expect(sessionCourante(p)!.titre).toBe('Session 2')
    expect(p.notes).toHaveLength(2)
  })

  it('reconnaît les ennemis numérotés', () => {
    expect(nomDeBase('Gobelin 12')).toBe('Gobelin')
    expect(nomDeBase('Orc chef')).toBe('Orc chef')
  })
})
