import { describe, expect, it } from 'vitest'
import { encoderRecit, lireRecit, recitVide } from './Recit'
import { personnageVierge, reducteur } from '../etat/personnage'

describe('récit du personnage', () => {
  const recit = { ...recitVide(), passe: 'Élevé par des fermiers humains.\n\nRecueilli au monastère.', alignement: 'Neutre bon' }

  it('passe par un lien sans rien perdre (accents compris)', () => {
    const lu = lireRecit('#recit=' + encoderRecit('René Belleterre', recit))
    expect(lu).toEqual({ nom: 'René Belleterre', recit })
  })

  it('ignore un lien abîmé', () => {
    expect(lireRecit('#recit=%%%')).toBeNull()
    expect(lireRecit('#autre')).toBeNull()
  })

  it("s'enregistre sur la fiche", () => {
    const p = reducteur(personnageVierge(), { type: 'recit', recit })!
    expect(p.recit?.alignement).toBe('Neutre bon')
  })
})

describe('récit collé', () => {
  it('accepte le code seul', () => {
    const code = encoderRecit('René', { ...recitVide(), alignement: 'Neutre bon' })
    expect(lireRecit(code)?.recit.alignement).toBe('Neutre bon')
  })
})
