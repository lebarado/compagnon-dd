import type { Personnage } from '../etat/personnage'
import {
  aptitudesAcquises,
  bmDe,
  choixEnAttente,
  classeArmure,
  ddSorts,
  emplacements,
  formatMod,
  incantationDe,
  mainsNues,
  nombreSortsMineurs,
  nombreSortsPrepares,
  niveauSortMax,
  pvMax,
  ressources,
  sousClasseDe,
  vitesse,
} from './calculs'
import { metres } from './noms'
import type { Pack } from './types'

type R = Pack

/**
 * Ce qui change en passant d'un état du personnage à un autre (montée de niveau) :
 * de quoi le montrer avant de valider, puis marquer d'une bulle les endroits concernés.
 * `cible` désigne l'élément de l'écran à marquer ; `ecran` l'onglet qui le porte.
 */
export interface Nouveaute {
  id: string
  ecran: 'perso' | 'sorts'
  cible: string
  titre: string
  avant?: string
  apres?: string
  /** Résumé de l'aptitude ou explication courte. */
  texte?: string
  page?: number
}

export function nouveautesNiveau(avant: Personnage, apres: Personnage, r?: R): Nouveaute[] {
  const liste: Nouveaute[] = []
  const chiffre = (id: string, ecran: Nouveaute['ecran'], cible: string, titre: string, a: string, b: string, texte?: string) => {
    if (a !== b) liste.push({ id, ecran, cible, titre, avant: a, apres: b, texte })
  }

  // Sous-classe tout juste choisie.
  const sc = sousClasseDe(apres, r)
  if (sc && apres.sousClasse !== avant.sousClasse) liste.push({ id: 'sous-classe', ecran: 'perso', cible: 'sous-classe', titre: `Sous-classe : ${sc.nom}`, texte: sc.resume, page: sc.page })

  // Aptitudes gagnées (classe et sous-classe).
  const connues = new Set(aptitudesAcquises(avant, r).map((a) => a.cle))
  for (const a of aptitudesAcquises(apres, r).filter((x) => !connues.has(x.cle))) {
    liste.push({ id: `apt:${a.cle}`, ecran: 'perso', cible: `apt:${a.id}`, titre: a.nom, texte: a.resume, page: a.page })
  }

  // Grands chiffres de la fiche.
  chiffre('pv', 'perso', 'pv', 'Points de vie maximum', String(pvMax(avant, r)), String(pvMax(apres, r)))
  const inc = incantationDe(apres, r)
  chiffre('bm', 'perso', 'bm', 'Bonus de maîtrise', formatMod(bmDe(avant, r)), formatMod(bmDe(apres, r)), inc ? 'Il augmente aussi tes jets de compétence maîtrisés, tes attaques et le DD de tes sorts.' : 'Il augmente aussi tes jets de compétence maîtrisés et tes attaques.')
  chiffre('ca', 'perso', 'ca', "Classe d'armure", String(classeArmure(avant, r)), String(classeArmure(apres, r)))
  chiffre('vitesse', 'perso', 'vitesse', 'Vitesse', metres(vitesse(avant, r)), metres(vitesse(apres, r)))
  chiffre('mains-nues', 'perso', 'mains-nues', 'Mains nues', mainsNues(avant, r).degats, mainsNues(apres, r).degats, 'Dégâts de tes attaques à mains nues.')

  // Ressources : nouvelles ou plus nombreuses.
  const avantRes = new Map(ressources(avant, r).map((x) => [x.id, x.valeurMax]))
  for (const x of ressources(apres, r)) {
    const a = avantRes.get(x.id) ?? 0
    if (x.valeurMax !== a && x.valeurMax > 0) liste.push({ id: `res:${x.id}`, ecran: 'perso', cible: `res:${x.id}`, titre: x.nom, avant: a ? String(a) : '—', apres: String(x.valeurMax), page: x.page })
  }

  // Magie.
  if (inc) {
    if (incantationDe(avant, r)) chiffre('dd-sorts', 'sorts', 'dd-sorts', 'DD des sorts', String(ddSorts(avant, r)), String(ddSorts(apres, r)))
    const nmA = niveauSortMax(avant, r)
    const nmB = niveauSortMax(apres, r)
    if (nmB > nmA) liste.push({ id: 'niveau-sorts', ecran: 'sorts', cible: 'preparer', titre: `Sorts de niveau ${nmB}`, texte: `Tu peux désormais préparer des sorts de niveau ${nmB}.` })
    const fmt = (p: Personnage) => emplacements(p, r).map((e) => (inc.type === 'pacte' ? `${e.max} × niv. ${e.niveau}` : `${e.max}`)).join(' · ') || '—'
    chiffre('emplacements', 'sorts', 'emplacements', inc.type === 'pacte' ? 'Emplacements de pacte' : 'Emplacements de sorts', fmt(avant), fmt(apres), inc.type === 'pacte' ? undefined : 'Par niveau de sort, du 1er au plus haut.')
    chiffre('mineurs', 'sorts', 'preparer', 'Sorts mineurs connus', String(nombreSortsMineurs(avant, r)), String(nombreSortsMineurs(apres, r)), 'À choisir dans Sorts → Préparer.')
    chiffre('prepares', 'sorts', 'preparer', 'Sorts préparés', String(nombreSortsPrepares(avant, r)), String(nombreSortsPrepares(apres, r)), 'À choisir dans Sorts → Préparer.')
  }

  // Choix nouveaux à faire (amélioration de caractéristique, options d'aptitude…).
  const attenteAvant = new Set(choixEnAttente(avant, r).map((c) => `${c.cle}>${c.choix.id}`))
  for (const c of choixEnAttente(apres, r).filter((x) => !attenteAvant.has(`${x.cle}>${x.choix.id}`))) {
    liste.push({ id: `choix:${c.cle}>${c.choix.id}`, ecran: 'perso', cible: 'choix', titre: `À choisir : ${c.choix.nom}`, texte: `${c.source.regle.nom} · à faire sur la fiche.` })
  }
  return liste
}
