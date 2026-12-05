import { describe, expect, it } from 'vitest'
import { apparitions, derniereSession, ficheParNom, personnageVierge, quetesOuvertes, reducteur, sessionCourante, type Personnage } from './personnage'

const appliquer = (p: Personnage, ...actions: Parameters<typeof reducteur>[1][]) => actions.reduce((q, a) => reducteur(q, a)!, p)

describe('journal de session', () => {
  it('une ligne crée la session si besoin, et un PNJ crée sa fiche une seule fois', () => {
    const p = appliquer(
      personnageVierge(),
      { type: 'entree', entree: { type: 'pnj', texte: 'forgeron, nous doit 10 po' }, nom: 'Garrick' },
      { type: 'entree', entree: { type: 'pnj', texte: 'nous a trahis' }, nom: ' garrick ' },
      { type: 'entree', entree: { type: 'fait', texte: 'Arrivée à Bourg-Pierre' } },
    )
    const s = sessionCourante(p)!
    expect(s.entrees).toHaveLength(3)
    const fiche = ficheParNom(p, 'pnj', 'GARRICK')!
    expect(p.notes.filter((n) => n.categorie === 'pnj')).toHaveLength(1)
    expect(apparitions(p, fiche.id).map((a) => a.entree.texte)).toEqual(['forgeron, nous doit 10 po', 'nous a trahis'])
  })

  it('ignore une ligne vide', () => {
    const p = personnageVierge()
    expect(reducteur(p, { type: 'entree', entree: { type: 'fait', texte: '   ' } })).toBe(p)
  })

  it('terminer la session garde où on s’est arrêté pour le Précédemment', () => {
    let p = appliquer(personnageVierge(), { type: 'entree', entree: { type: 'quete', texte: 'retrouver la fille du maire' }, nom: 'La fille du maire' })
    p = appliquer(p, { type: 'terminerSession', arret: 'Devant la crypte', aFaire: '' })
    expect(p.sessionEnCours).toBeUndefined()
    expect(derniereSession(p)).toMatchObject({ arret: 'Devant la crypte', aFaire: undefined })
    expect(quetesOuvertes(p).map((q) => q.titre)).toEqual(['La fille du maire'])
  })

  it('modifie et retire une ligne', () => {
    let p = appliquer(personnageVierge(), { type: 'entree', entree: { type: 'indice', texte: 'symbole de serpent' } })
    const s = sessionCourante(p)!
    const e = s.entrees![0]
    p = appliquer(p, { type: 'majEntree', note: s.id, id: e.id, entree: { ...e, important: true } })
    expect(sessionCourante(p)!.entrees![0].important).toBe(true)
    p = appliquer(p, { type: 'majEntree', note: s.id, id: e.id, entree: null })
    expect(sessionCourante(p)!.entrees).toEqual([])
  })
})
