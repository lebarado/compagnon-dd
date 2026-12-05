import { useEffect, useRef, useState, type ReactNode } from 'react'

export interface Affichable {
  nom: string
  page: number
  resume: string
  detail?: string[]
  /** Ligne d'information (dé, DD…) affichée sous le titre. */
  info?: string
}

/*
 * Panneaux ouverts, du plus ancien au plus récent. Le geste « Retour » du téléphone ferme le dernier
 * au lieu de quitter l'app : une entrée d'historique tant qu'au moins un panneau est ouvert.
 */
const pile: { fermer: () => void }[] = []
let retoursAIgnorer = 0
let ecoute = false

function surRetour() {
  if (retoursAIgnorer > 0) {
    retoursAIgnorer--
    return
  }
  const haut = pile[pile.length - 1]
  if (!haut) return
  haut.fermer()
  // D'autres panneaux restent ouverts dessous : le prochain Retour les fermera aussi.
  if (pile.length > 1) history.pushState({ feuille: true }, '')
}

function ouvrirDansPile(entree: { fermer: () => void }) {
  if (!ecoute) {
    window.addEventListener('popstate', surRetour)
    ecoute = true
  }
  if (pile.length === 0 && !history.state?.feuille) history.pushState({ feuille: true }, '')
  pile.push(entree)
  // La page derrière ne défile plus tant qu'un panneau est ouvert.
  document.documentElement.classList.add('panneau-ouvert')
}

function retirerDePile(entree: { fermer: () => void }) {
  const i = pile.indexOf(entree)
  if (i >= 0) pile.splice(i, 1)
  // Fermé par un bouton : on retire l'entrée d'historique, une fois sûr qu'aucun panneau n'a pris la suite.
  setTimeout(() => {
    if (pile.length === 0) document.documentElement.classList.remove('panneau-ouvert')
    if (pile.length === 0 && history.state?.feuille) {
      retoursAIgnorer++
      history.back()
    }
  }, 0)
}

/**
 * Panneau qui monte du bas de l'écran. Se ferme en touchant le fond, le bouton, Échap,
 * le geste Retour du téléphone, ou en le faisant glisser vers le bas par sa poignée.
 */
export function Feuille({ titre, onFermer, children }: { titre: string; onFermer: () => void; children: ReactNode }) {
  const fermer = useRef(onFermer)
  fermer.current = onFermer
  const [glisse, setGlisse] = useState(0)
  const depart = useRef<number | null>(null)

  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => e.key === 'Escape' && fermer.current()
    window.addEventListener('keydown', surTouche)
    const entree = { fermer: () => fermer.current() }
    ouvrirDansPile(entree)
    return () => {
      window.removeEventListener('keydown', surTouche)
      retirerDePile(entree)
    }
  }, [])

  const poignee = {
    onTouchStart: (e: React.TouchEvent) => {
      depart.current = e.touches[0].clientY
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (depart.current !== null) setGlisse(Math.max(0, e.touches[0].clientY - depart.current))
    },
    onTouchEnd: () => {
      if (glisse > 90) onFermer()
      depart.current = null
      setGlisse(0)
    },
  }

  return (
    <div className="voile" onClick={onFermer}>
      <section
        className={`feuille ${glisse ? 'glisse' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={titre}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={validerParEntree}
        style={glisse ? { transform: `translateY(${glisse}px)` } : undefined}
      >
        <header className="feuille-tete" {...poignee}>
          <span className="poignee" aria-hidden="true" />
          <h2>{titre}</h2>
          <button className="bouton discret" onClick={onFermer}>
            Fermer
          </button>
        </header>
        {children}
      </section>
    </div>
  )
}

/**
 * Entrée (ou la flèche du clavier du téléphone) dans un champ d'une ligne valide le panneau :
 * on appuie sur son unique bouton principal, s'il est actif. Les formulaires gèrent leur Entrée eux-mêmes.
 */
function validerParEntree(e: React.KeyboardEvent<HTMLElement>) {
  const champ = e.target
  if (e.key !== 'Enter' || e.defaultPrevented || !(champ instanceof HTMLInputElement) || champ.form) return
  const panneau = e.currentTarget
  const principaux = [...panneau.querySelectorAll<HTMLButtonElement>('.bouton.principal')].filter((b) => b.closest('.feuille') === panneau && !b.disabled)
  if (principaux.length === 1) {
    e.preventDefault()
    principaux[0].click()
  }
}

/** Explication complète d'une règle, avec sa page du manuel. */
export function FeuilleRegle({ regle, onFermer, children }: { regle: Affichable; onFermer: () => void; children?: ReactNode }) {
  const lignes = regle.detail?.length ? regle.detail : [regle.resume]
  return (
    <Feuille titre={regle.nom} onFermer={onFermer}>
      {regle.info && <p className="info-regle">{regle.info}</p>}
      <ul className="detail">
        {lignes.map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      <p className="page-manuel">Manuel des joueurs, p. {regle.page}</p>
      {children}
    </Feuille>
  )
}

/** Résultat d'un ou plusieurs dés lancés à la table : un bouton par total possible. */
export function ChoixDe({
  titre,
  nombre,
  faces,
  aide,
  onResultat,
  onFermer,
}: {
  titre: string
  nombre: number
  faces: number
  aide?: string
  onResultat: (n: number) => void
  onFermer: () => void
}) {
  const valeurs = Array.from({ length: nombre * faces - nombre + 1 }, (_, i) => nombre + i)
  return (
    <Feuille titre={titre} onFermer={onFermer}>
      <p className="aide">
        Résultat de {nombre}d{faces}
        {aide ? ` · ${aide}` : ''}
      </p>
      <div className={`faces ${valeurs.length > 12 ? 'serrees' : ''}`}>
        {valeurs.map((v) => (
          <button
            key={v}
            className="bouton"
            onClick={() => {
              onResultat(v)
              onFermer()
            }}
          >
            {v}
          </button>
        ))}
      </div>
    </Feuille>
  )
}

/** Pavé numérique, puis un bouton par action. */
export function Pave({
  titre,
  actions,
  onFermer,
  initial = '',
}: {
  titre: string
  actions: { nom: string; onValider: (n: number) => void; classe?: string; zeroAutorise?: boolean }[]
  onFermer: () => void
  initial?: string
}) {
  const [saisie, setSaisie] = useState(initial)
  const montant = Number(saisie || 0)
  return (
    <Feuille titre={titre} onFermer={onFermer}>
      <output className="pave-valeur" aria-label="Montant">
        {saisie || '0'}
      </output>
      <div className="pave">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((c) => (
          <button key={c} className="bouton" onClick={() => setSaisie((s) => (s + c).slice(0, 5))}>
            {c}
          </button>
        ))}
        <button className="bouton discret" onClick={() => setSaisie('')}>
          C
        </button>
        <button className="bouton" onClick={() => setSaisie((s) => (s === '' ? s : (s + '0').slice(0, 5)))}>
          0
        </button>
        <button className="bouton discret" aria-label="Effacer" onClick={() => setSaisie((s) => s.slice(0, -1))}>
          ⌫
        </button>
      </div>
      <div className="pave-actions" style={{ gridTemplateColumns: `repeat(${actions.length}, 1fr)` }}>
        {actions.map((a) => (
          <button
            key={a.nom}
            className={`bouton ${a.classe ?? ''}`}
            disabled={!a.zeroAutorise && montant === 0}
            onClick={() => {
              a.onValider(montant)
              onFermer()
            }}
          >
            {a.nom}
          </button>
        ))}
      </div>
    </Feuille>
  )
}

/** Ligne titre + page cliquable, utilisée dans toutes les listes de règles. */
export function LigneRegle({ titre, sous, page, onClick, droite }: { titre: ReactNode; sous?: ReactNode; page?: number; onClick: () => void; droite?: ReactNode }) {
  return (
    <li>
      <button className="ligne-regle" onClick={onClick}>
        <span>
          <strong>{titre}</strong>
          {sous && <small>{sous}</small>}
        </span>
        {droite ?? (page ? <span className="page">p. {page}</span> : null)}
      </button>
    </li>
  )
}
