import { describe, expect, it } from 'vitest'
import { libelleAnnulable } from './annulable'
import type { Personnage } from './personnage'

const p = { etats: [], inventaire: [], inspiration: false, niveau: 3 } as unknown as Personnage

describe('annulation du dernier geste', () => {
  it('nomme les gestes de partie', () => {
    expect(libelleAnnulable({ type: 'degats', montant: 7 }, p)).toBe('−7 PV')
    expect(libelleAnnulable({ type: 'soins', montant: 6, source: 'Potion de guérison' }, p)).toBe('Potion de guérison · +6 PV')
    expect(libelleAnnulable({ type: 'ressource', id: 'sort-2', delta: -1 }, p)).toBe('Emplacement niv. 2 −1')
    expect(libelleAnnulable({ type: 'niveau', pv: 'fixe' }, p)).toBe('Niveau 4')
  })

  it("ne propose rien pour la saisie ou ce qui arrive du réseau", () => {
    expect(libelleAnnulable({ type: 'cartes', cartes: [] }, p)).toBeNull()
    expect(libelleAnnulable({ type: 'concentration', valeur: { id: 'x', nom: 'X' } }, p)).toBeNull()
  })
})
