import { useState, type ReactNode } from 'react'
import { Feuille } from './Feuille'

/** Ce qu'on modifie : une valeur, son calcul par l'app, et ce qu'on en fait. */
export interface ConfigValeur {
  titre: string
  /** Valeur calculée par l'app, affichée pour comparer. */
  calcul: string
  /** Valeur fixée à la main, si elle existe. */
  fixe?: string
  type: 'entier' | 'texte'
  aide?: string
  onValider: (v: string | undefined) => void
}

/** Fixer une valeur à la main (décision du MD, fiche papier…) ou la rendre au calcul de l'app. */
export function FeuilleValeur({ c, onFermer }: { c: ConfigValeur; onFermer: () => void }) {
  const [v, setV] = useState(c.fixe ?? c.calcul)
  const valide = c.type === 'texte' || /^[+-]?\d+([.,]\d+)?$/.test(v.trim())
  const fin = (x: string | undefined) => {
    c.onValider(x)
    onFermer()
  }
  return (
    <Feuille titre={c.titre} onFermer={onFermer}>
      <p className="aide">
        Calcul de l'app : <strong>{c.calcul || '—'}</strong>
        {c.fixe !== undefined && <> · valeur fixée à la main : <strong>{c.fixe}</strong></>}
      </p>
      {c.aide && <p className="aide">{c.aide}</p>}
      <input
        className="champ champ-valeur"
        value={v}
        inputMode={c.type === 'entier' ? 'decimal' : 'text'}
        enterKeyHint="done"
        autoFocus
        onChange={(e) => setV(e.target.value)}
        onFocus={(e) => e.target.select()}
        aria-label={c.titre}
      />
      <div className="ligne-boutons">
        {c.fixe !== undefined && (
          <button className="bouton" onClick={() => fin(undefined)}>
            Revenir au calcul
          </button>
        )}
        <button className="bouton principal" disabled={!valide} onClick={() => fin(v.trim())}>
          Enregistrer
        </button>
      </div>
    </Feuille>
  )
}

/** Choix parmi quelques options (maîtrise d'une compétence…). */
export function FeuilleOptions<T extends string>({
  titre,
  options,
  valeur,
  children,
  onChoix,
  onFermer,
}: {
  titre: string
  options: { id: T; nom: string; sous?: string }[]
  valeur: T
  children?: ReactNode
  onChoix: (v: T) => void
  onFermer: () => void
}) {
  return (
    <Feuille titre={titre} onFermer={onFermer}>
      {children}
      <ul className="liste-choix">
        {options.map((o) => (
          <li key={o.id} className={valeur === o.id ? 'choisi' : ''}>
            <button
              className="choix-principal"
              aria-pressed={valeur === o.id}
              onClick={() => {
                onChoix(o.id)
                onFermer()
              }}
            >
              <strong>{o.nom}</strong>
              {o.sous && <small>{o.sous}</small>}
            </button>
          </li>
        ))}
      </ul>
    </Feuille>
  )
}

/** Petit champ texte libre pour un formulaire de feuille. */
export function Champ({ titre, valeur, onChange, lignes = 1, placeholder }: { titre: string; valeur: string; onChange: (v: string) => void; lignes?: number; placeholder?: string }) {
  return (
    <label className="champ-fiche">
      <span className="etiquette">{titre}</span>
      {lignes > 1 ? (
        <textarea className="champ zone-notes" rows={lignes} value={valeur} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className="champ" value={valeur} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  )
}

export const entier = (v: string) => Math.round(Number(v.replace(',', '.')))
export const decimal = (v: string) => Number(v.replace(',', '.'))
