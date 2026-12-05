import { ressources } from '../regles/calculs'
import { regles } from '../regles/pack'
import type { Action, Personnage } from './personnage'

/**
 * Libellé de l'annulation proposée après une action : les gestes rapides (PV, ressources, repos,
 * suppressions…) se rattrapent d'un appui. `null` : pas d'annulation pour cette action.
 */
export function libelleAnnulable(a: Action, p: Personnage): string | null {
  switch (a.type) {
    case 'degats':
      return `−${a.montant} PV`
    case 'soins':
      return a.source ? `${a.source} · +${a.montant} PV` : `+${a.montant} PV`
    case 'pvTemp':
      return `${a.montant} PV temporaires`
    case 'ressource': {
      const nom = a.id.startsWith('sort-') ? `Emplacement niv. ${a.id.slice(5)}` : a.id === 'pacte' ? 'Emplacement de pacte' : (ressources(p).find((r) => r.id === a.id)?.nom ?? 'Ressource')
      return `${nom} ${a.delta < 0 ? `−${-a.delta}` : `+${a.delta}`}`
    }
    case 'utiliser': {
      const cout = Object.entries(a.demande.couts ?? {})
        .filter(([, n]) => n > 0)
        .map(([id, n]) => `−${n} ${id.startsWith('sort-') ? `emplacement niv. ${id.slice(5)}` : id === 'credo' ? 'Credo' : (ressources(p).find((r) => r.id === id)?.nom ?? id)}`)
      return [a.demande.nom, ...cout].join(' · ')
    }
    case 'etat': {
      const nom = regles.etats.find((e) => e.id === a.id)?.nom ?? 'État'
      return p.etats.includes(a.id) ? `${nom} retiré` : nom
    }
    case 'epuisement':
      return `Épuisement ${a.delta > 0 ? '+1' : '−1'}`
    case 'reposCourt':
      return 'Repos court'
    case 'reposLong':
      return 'Repos long'
    case 'niveau':
      return `Niveau ${p.niveau + 1}`
    case 'choix':
      return 'Choix enregistré'
    case 'inspiration':
      return p.inspiration ? 'Inspiration utilisée' : 'Inspiration'
    case 'jsMort':
      return 'Jet contre la mort'
    case 'concentration':
      return a.valeur ? null : 'Concentration arrêtée'
    case 'finCombat':
      return 'Combat terminé, noté dans la session'
    case 'terminerSession':
      return 'Session terminée'
    case 'objet':
      return p.inventaire.some((o) => o.uid === a.objet.uid) ? null : `Dans le sac : ${a.objet.nom}`
    case 'retirerObjet':
      return 'Objet retiré'
    case 'retirerNote':
      return 'Note supprimée'
    case 'majEntree':
      return a.entree ? null : 'Ligne retirée'
    case 'retirerEnnemi':
      return 'Ennemi retiré'
    case 'retirerAttaqueLibre':
      return 'Attaque retirée'
    case 'retirerAptitudeLibre':
      return 'Aptitude retirée'
    case 'retirerCoequipier':
      return 'Coéquipier retiré'
    case 'fiche':
      return 'Valeur modifiée'
    default:
      return null
  }
}

/** Actions reçues en arrière-plan ou sans effet visible : elles ne font pas disparaître l'annulation. */
export const actionDeFond = (a: Action) => a.type === 'cartes' || a.type === 'vu'
