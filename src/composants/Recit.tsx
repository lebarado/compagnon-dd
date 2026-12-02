import { useState, type Dispatch } from 'react'
import type { Action, Personnage, Recit } from '../etat/personnage'
import { Feuille } from './Feuille'

export const recitVide = (): Recit => ({ aspect: '', passe: '', personnalite: '', ideal: '', lien: '', defaut: '', alignement: '' })

const CHAMPS: { id: keyof Recit; nom: string; aide: string; lignes: number }[] = [
  { id: 'aspect', nom: 'Aspect', aide: 'Apparence, âge, taille, signes distinctifs…', lignes: 4 },
  { id: 'passe', nom: 'Passé', aide: "D'où il vient, ce qui l'a mené à l'aventure.", lignes: 8 },
  { id: 'personnalite', nom: 'Traits de personnalité', aide: 'Comment il se comporte à la table.', lignes: 5 },
  { id: 'ideal', nom: 'Idéal', aide: 'Ce en quoi il croit.', lignes: 2 },
  { id: 'lien', nom: 'Lien', aide: 'Les personnes, lieux ou souvenirs qui comptent.', lignes: 2 },
  { id: 'defaut', nom: 'Défaut', aide: 'Sa faiblesse.', lignes: 2 },
  { id: 'alignement', nom: 'Alignement', aide: 'Ex. Neutre bon (p. 39).', lignes: 1 },
]

/** Lien de partage : le récit voyage dans le fragment (#), jamais envoyé au serveur. */
export function encoderRecit(nom: string, recit: Recit): string {
  const octets = new TextEncoder().encode(JSON.stringify({ nom, recit }))
  let binaire = ''
  octets.forEach((o) => (binaire += String.fromCharCode(o)))
  return btoa(binaire).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function lireRecit(fragment: string): { nom: string; recit: Recit } | null {
  // Un lien complet (…#recit=CODE) ou le code seul, collé tel quel.
  const texte = fragment.replace(/\s+/g, '')
  const m = /recit=([A-Za-z0-9_-]+)/.exec(texte) ?? /^([A-Za-z0-9_-]{20,})$/.exec(texte)
  if (!m) return null
  try {
    const binaire = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))
    const json = new TextDecoder().decode(Uint8Array.from(binaire, (c) => c.charCodeAt(0)))
    const brut = JSON.parse(json) as { nom?: unknown; recit?: Partial<Recit> }
    const recit = recitVide()
    for (const c of CHAMPS) {
      const v = brut.recit?.[c.id]
      if (typeof v === 'string') recit[c.id] = v
    }
    return { nom: typeof brut.nom === 'string' ? brut.nom : '', recit }
  } catch {
    return null
  }
}

/** Paragraphes d'un texte libre. */
function Texte({ texte }: { texte: string }) {
  return (
    <>
      {texte
        .split(/\n\s*\n/)
        .filter((x) => x.trim())
        .map((x, i) => (
          <p key={i}>{x.trim()}</p>
        ))}
    </>
  )
}

function FeuilleRecit({ p, dispatch, onFermer }: { p: Personnage; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const [r, setR] = useState<Recit>(() => ({ ...recitVide(), ...p.recit }))
  const [colle, setColle] = useState('')
  const lu = colle.trim() ? lireRecit(colle) : null
  return (
    <Feuille titre="Aspect, passé et personnalité" onFermer={onFermer}>
      <label className="champ-fiche">
        <span className="etiquette">Coller un lien de récit</span>
        <input className="champ" value={colle} placeholder="https://…#recit=…" onChange={(e) => setColle(e.target.value)} autoComplete="off" />
        {colle.trim() && !lu && <small className="aide">Ce lien n'est pas un récit lisible : vérifie qu'il est copié en entier.</small>}
      </label>
      {lu && (
        <button
          className="bouton principal large"
          onClick={() => {
            setR(lu.recit)
            setColle('')
          }}
        >
          Remplir avec le récit{lu.nom ? ` de ${lu.nom}` : ''}
        </button>
      )}
      {CHAMPS.map((c) => (
        <label key={c.id} className="champ-fiche">
          <span className="etiquette">{c.nom}</span>
          {c.lignes === 1 ? (
            <input className="champ" value={r[c.id]} placeholder={c.aide} onChange={(e) => setR({ ...r, [c.id]: e.target.value })} />
          ) : (
            <textarea className="champ zone-notes" rows={c.lignes} value={r[c.id]} placeholder={c.aide} onChange={(e) => setR({ ...r, [c.id]: e.target.value })} />
          )}
        </label>
      ))}
      <button
        className="bouton principal large"
        onClick={() => {
          dispatch({ type: 'recit', recit: r })
          onFermer()
        }}
      >
        Enregistrer
      </button>
    </Feuille>
  )
}

/** Encadrés « Aspect » et « Passé et personnalité » de la fiche. */
export function RecitFiche({ p, dispatch }: { p: Personnage; dispatch: Dispatch<Action> }) {
  const [edition, setEdition] = useState(false)
  const r = { ...recitVide(), ...p.recit }
  const vide = Object.values(r).every((v) => !v.trim())
  const traits: [string, string][] = (
    [
      ['Personnalité', r.personnalite],
      ['Idéal', r.ideal],
      ['Lien', r.lien],
      ['Défaut', r.defaut],
    ] as [string, string][]
  ).filter(([, v]) => v.trim())

  return (
    <>
      <details className="depliant">
        <summary>Aspect</summary>
        <div className="recit">{r.aspect.trim() ? <Texte texte={r.aspect} /> : <p className="aide">Pas encore décrit.</p>}</div>
        <button className="bouton discret large" onClick={() => setEdition(true)}>
          {vide ? 'Écrire son récit' : 'Modifier'}
        </button>
      </details>
      <details className="depliant">
        <summary>Passé et personnalité</summary>
        <div className="recit">
          {r.passe.trim() ? <Texte texte={r.passe} /> : <p className="aide">Pas encore écrit.</p>}
          {traits.map(([nom, v]) => (
            <div key={nom} className="recit-trait">
              <span className="etiquette">{nom}</span>
              <Texte texte={v} />
            </div>
          ))}
          {r.alignement.trim() && (
            <div className="recit-trait">
              <span className="etiquette">Alignement</span>
              <p>{r.alignement}</p>
            </div>
          )}
        </div>
        <button className="bouton discret large" onClick={() => setEdition(true)}>
          {vide ? 'Écrire son récit' : 'Modifier'}
        </button>
      </details>
      {edition && <FeuilleRecit p={p} dispatch={dispatch} onFermer={() => setEdition(false)} />}
    </>
  )
}
