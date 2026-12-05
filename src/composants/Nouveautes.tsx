import type { Dispatch, ReactNode } from 'react'
import type { Action, Personnage } from '../etat/personnage'
import type { Nouveaute } from '../regles/niveau'
import { Feuille } from './Feuille'

/** Pastille rouge sur ce qui a changé au dernier niveau et n'a pas encore été vu. */
export function Bulle({ visible = true, enLigne = false }: { visible?: boolean; enLigne?: boolean }) {
  if (!visible) return null
  return <span className={`bulle ${enLigne ? 'en-ligne' : ''}`} role="status" aria-label="nouveau" />
}

/** Nouveautés encore à voir : `a(cible)` (ou préfixe `res:`…) et `vu(cibles)` pour les retirer. */
export function nouveautesDe(p: Personnage, dispatch: Dispatch<Action>) {
  const liste = p.nouveautes?.liste ?? []
  const a = (cible: string) => liste.some((n) => (cible.endsWith(':') ? n.cible.startsWith(cible) : n.cible === cible))
  const vu = (...cibles: string[]) => {
    const presentes = liste.filter((n) => cibles.some((c) => (c.endsWith(':') ? n.cible.startsWith(c) : n.cible === c))).map((n) => n.cible)
    if (presentes.length) dispatch({ type: 'vu', cibles: presentes })
  }
  return { liste, a, vu }
}

/** Une nouveauté : titre, avant → après, explication. */
export function CarteNouveaute({ n, children }: { n: Nouveaute; children?: ReactNode }) {
  return (
    <article className="carte-nouveaute">
      <h3>
        {n.titre}
        {n.page && <span className="page"> p. {n.page}</span>}
      </h3>
      {n.apres !== undefined && (
        <p className="avant-apres">
          <span className="avant">{n.avant}</span>
          <span aria-hidden="true">→</span>
          <strong>{n.apres}</strong>
        </p>
      )}
      {n.texte && <p className="aide">{n.texte}</p>}
      {children}
    </article>
  )
}

/** Toutes les nouveautés du dernier niveau, à cocher une à une ou d'un coup. */
export function FeuilleNouveautes({ p, dispatch, onFermer }: { p: Personnage; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const liste = p.nouveautes?.liste ?? []
  return (
    <Feuille titre={`Nouveautés du niveau ${p.nouveautes?.niveau ?? p.niveau}`} onFermer={onFermer}>
      <p className="aide">Les pastilles rouges les signalent sur la fiche. Touche une nouveauté quand tu l'as repérée.</p>
      <ul className="liste regles">
        {liste.map((n) => (
          <li key={n.id}>
            <button className="ligne-regle" onClick={() => (dispatch({ type: 'vu', cibles: [n.cible] }), liste.length === 1 && onFermer())}>
              <span>
                <strong>{n.titre}</strong>
                <small>{n.apres !== undefined ? `${n.avant} → ${n.apres}` : n.texte}</small>
              </span>
              <span className="page">{n.ecran === 'sorts' ? 'Sorts' : 'Perso'} ✓</span>
            </button>
          </li>
        ))}
      </ul>
      <button className="bouton principal large" onClick={() => (dispatch({ type: 'vu' }), onFermer())}>
        Tout vu
      </button>
    </Feuille>
  )
}
