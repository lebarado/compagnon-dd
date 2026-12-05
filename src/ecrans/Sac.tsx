import { useState, type Dispatch } from 'react'
import { armeDe, armureDe, attaqueArme, formatMod } from '../regles/calculs'
import { entreeDe, poidsTotal, toutEquipement, type Entree } from '../regles/equipement'
import { correspond } from '../regles/noms'
import { nouvelId, type Action, type ObjetInventaire, type Personnage, type Pieces } from '../etat/personnage'
import { ChoixDe, Feuille, FeuilleRegle, Pave, type Affichable } from '../composants/Feuille'

const PIECES: { id: keyof Pieces; nom: string }[] = [
  { id: 'pp', nom: 'pp' },
  { id: 'po', nom: 'po' },
  { id: 'pe', nom: 'pe' },
  { id: 'pa', nom: 'pa' },
  { id: 'pc', nom: 'pc' },
]

function description(x: Entree): Affichable {
  if (x.genre === 'arme') {
    const a = x.e
    return {
      nom: a.nom,
      page: a.page,
      resume: `${a.degats} ${a.typeDegats}`,
      detail: [`Arme ${a.categorie === 'courante' ? 'courante' : 'de guerre'}, ${a.portee === 'distance' ? 'à distance' : 'de corps à corps'}`, `Dégâts : ${a.degats} ${a.typeDegats}`, `Propriétés : ${a.proprietes.join(', ') || '—'}`, `Botte : ${a.botte}`, `${a.poids} kg · ${a.prix}`],
    }
  }
  if (x.genre === 'armure') {
    const a = x.e
    const dex = a.dexMax === null ? '' : a.dexMax !== undefined ? ` + Dex (max ${a.dexMax})` : a.categorie === 'bouclier' ? '' : ' + Dex'
    return {
      nom: a.nom,
      page: a.page,
      resume: a.categorie === 'bouclier' ? `+${a.ca} CA` : `CA ${a.ca}${dex}`,
      detail: [a.categorie === 'bouclier' ? `+${a.ca} à la CA` : `CA ${a.ca}${dex}`, a.force ? `Force ${a.force} requise` : '', a.discretion ? 'Désavantage en Discrétion' : '', `${a.poids} kg · ${a.prix}`].filter(Boolean),
    }
  }
  return { nom: x.e.nom, page: x.e.page, resume: x.e.resume ?? '', detail: [x.e.resume ?? '', [x.e.poids ? `${x.e.poids} kg` : '', x.e.prix ?? ''].filter(Boolean).join(' · ')].filter(Boolean) }
}

const GENRES: { id: Entree['genre']; nom: string }[] = [
  { id: 'objet', nom: 'Objets' },
  { id: 'arme', nom: 'Armes' },
  { id: 'armure', nom: 'Armures' },
]

/** Ajouter : chercher, ou parcourir par genre ; un nom inconnu devient un objet libre. */
function FeuilleAjout({ onAjouter, onFermer }: { onAjouter: (o: ObjetInventaire) => void; onFermer: () => void }) {
  const [recherche, setRecherche] = useState('')
  const [genre, setGenre] = useState<Entree['genre']>('objet')
  const [quantite, setQuantite] = useState(1)
  const tout = toutEquipement()
  const resultats = recherche.trim() ? tout.filter((x) => correspond(x.e.nom, recherche)).slice(0, 40) : tout.filter((x) => x.genre === genre).sort((a, b) => a.e.nom.localeCompare(b.e.nom))
  const ajouter = (o: Omit<ObjetInventaire, 'uid' | 'quantite'>) => {
    onAjouter({ ...o, uid: nouvelId(), quantite })
    onFermer()
  }
  return (
    <Feuille titre="Ajouter au sac" onFermer={onFermer}>
      <input className="champ" placeholder="Chercher : corde, potion, épée…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      <div className="ligne-quantite">
        <span className="etiquette">Quantité</span>
        <div className="pas">
          <button className="bouton rond" aria-label="Un de moins" disabled={quantite <= 1} onClick={() => setQuantite(quantite - 1)}>
            −
          </button>
          <output>{quantite}</output>
          <button className="bouton rond" aria-label="Un de plus" onClick={() => setQuantite(quantite + 1)}>
            +
          </button>
        </div>
      </div>
      {recherche.trim() ? (
        <button className="bouton large" onClick={() => ajouter({ nom: recherche.trim() })}>
          + Objet libre « {recherche.trim()} »
        </button>
      ) : (
        <div className="puces">
          {GENRES.map((g) => (
            <button key={g.id} className={`puce ${genre === g.id ? 'choisi' : ''}`} onClick={() => setGenre(g.id)}>
              {g.nom}
            </button>
          ))}
        </div>
      )}
      <ul className="liste-choix">
        {resultats.map((x) => (
          <li key={x.e.id}>
            <button className="choix-principal" onClick={() => ajouter({ ref: x.e.id, nom: x.e.nom, poids: x.e.poids })}>
              <strong>{x.e.nom}</strong>
              <small>{description(x).resume}</small>
            </button>
          </li>
        ))}
        {recherche.trim() && resultats.length === 0 && <li className="aide centre">Pas dans le manuel : ajoute-le comme objet libre.</li>}
      </ul>
    </Feuille>
  )
}

/** Ce qu'on lit d'un coup d'œil sous le nom : attaque, CA, note. */
function infos(p: Personnage, o: ObjetInventaire): string {
  const arme = armeDe(o.ref)
  const armure = armureDe(o.ref)
  const parts: string[] = []
  if (arme) {
    const att = attaqueArme(p, arme)
    parts.push(`${formatMod(att.toucher)} · ${att.degats} ${arme.typeDegats}${att.maitrise ? '' : ' · non maîtrisée'}`)
  }
  if (armure) parts.push(description({ genre: 'armure', e: armure }).resume)
  if (o.note) parts.push(o.note)
  return parts.join(' · ')
}

function LigneObjet({ p, o, onOuvrir }: { p: Personnage; o: ObjetInventaire; onOuvrir: () => void }) {
  const i = infos(p, o)
  return (
    <li>
      <button className="ligne-regle ligne-objet" onClick={onOuvrir}>
        <span>
          <strong>{o.nom}</strong>
          {i && <small>{i}</small>}
        </span>
        {o.quantite > 1 && <span className="quantite">×{o.quantite}</span>}
      </button>
    </li>
  )
}

export function Sac({ p, dispatch }: { p: Personnage; dispatch: Dispatch<Action> }) {
  const [ajout, setAjout] = useState(false)
  const [piece, setPiece] = useState<keyof Pieces | null>(null)
  const [ouvertId, setOuvertId] = useState<string | null>(null)
  /** Potion bue : on attend le résultat des dés de soins. */
  const [boire, setBoire] = useState<{ objet: ObjetInventaire; nombre: number; faces: number; bonus: number } | null>(null)
  const [recherche, setRecherche] = useState('')
  const maj = (o: ObjetInventaire) => dispatch({ type: 'objet', objet: o })
  const ouvert = p.inventaire.find((o) => o.uid === ouvertId) ?? null
  const equipable = (o: ObjetInventaire) => !!(armeDe(o.ref) || armureDe(o.ref))
  const trie = [...p.inventaire].filter((o) => correspond(`${o.nom} ${o.note ?? ''}`, recherche)).sort((a, b) => a.nom.localeCompare(b.nom))
  const portes = trie.filter((o) => o.equipe)
  const sac = trie.filter((o) => !o.equipe)

  return (
    <main className="ecran">
      <header className="tete">
        <h1>Sac</h1>
        <button className="bouton principal" onClick={() => setAjout(true)}>
          + Ajouter
        </button>
      </header>

      <section className="bandeau pieces">
        {PIECES.map((x) => (
          <button key={x.id} onClick={() => setPiece(x.id)} aria-label={`${p.pieces[x.id]} ${x.nom}, modifier`}>
            <span className="etiquette">{x.nom}</span>
            <strong>{p.pieces[x.id]}</strong>
          </button>
        ))}
      </section>

      {p.inventaire.length > 8 && <input className="champ" placeholder="Chercher dans le sac" value={recherche} onChange={(e) => setRecherche(e.target.value)} />}

      <div className="grille-groupes">
      {portes.length > 0 && (
        <section className="case">
          <header className="case-tete">
            <h2>Équipé</h2>
            <span className="note">en main ou porté</span>
          </header>
          <ul className="liste regles">
            {portes.map((o) => (
              <LigneObjet key={o.uid} p={p} o={o} onOuvrir={() => setOuvertId(o.uid)} />
            ))}
          </ul>
        </section>
      )}

      <section className="case">
        <header className="case-tete">
          <h2>Dans le sac</h2>
          <span className="note">{sac.length}</span>
        </header>
        <ul className="liste regles">
          {sac.map((o) => (
            <LigneObjet key={o.uid} p={p} o={o} onOuvrir={() => setOuvertId(o.uid)} />
          ))}
          {sac.length === 0 && <li className="aide centre">{recherche ? 'Rien ne correspond.' : p.inventaire.length ? 'Tout est équipé.' : 'Sac vide : touche « + Ajouter ».'}</li>}
        </ul>
      </section>
      </div>

      <p className="aide centre">Poids total : {String(poidsTotal(p.inventaire)).replace('.', ',')} kg</p>

      {ajout && <FeuilleAjout onAjouter={maj} onFermer={() => setAjout(false)} />}
      {piece && (
        <Pave
          titre={`Pièces : ${piece}`}
          onFermer={() => setPiece(null)}
          actions={[
            { nom: 'Retirer', onValider: (n) => dispatch({ type: 'pieces', pieces: { ...p.pieces, [piece]: Math.max(0, p.pieces[piece] - n) } }) },
            { nom: 'Ajouter', classe: 'dispo', onValider: (n) => dispatch({ type: 'pieces', pieces: { ...p.pieces, [piece]: p.pieces[piece] + n } }) },
            { nom: 'Fixer', zeroAutorise: true, onValider: (n) => dispatch({ type: 'pieces', pieces: { ...p.pieces, [piece]: n } }) },
          ]}
        />
      )}
      {ouvert &&
        (() => {
          const x = entreeDe(ouvert.ref)
          const regle: Affichable = x ? description(x) : { nom: ouvert.nom, page: 0, resume: 'Objet libre' }
          return (
            <FeuilleRegle regle={regle.page ? regle : { ...regle, page: 213 }} onFermer={() => setOuvertId(null)}>
              <div className="ligne-quantite">
                <span className="etiquette">Quantité</span>
                <div className="pas">
                  <button className="bouton rond" aria-label="Un de moins" disabled={ouvert.quantite <= 1} onClick={() => maj({ ...ouvert, quantite: ouvert.quantite - 1 })}>
                    −
                  </button>
                  <output>{ouvert.quantite}</output>
                  <button className="bouton rond" aria-label="Un de plus" onClick={() => maj({ ...ouvert, quantite: ouvert.quantite + 1 })}>
                    +
                  </button>
                </div>
              </div>
              {equipable(ouvert) ? (
                <button className={`bouton large ${ouvert.equipe ? '' : 'principal'}`} onClick={() => maj({ ...ouvert, equipe: !ouvert.equipe })}>
                  {ouvert.equipe ? 'Ranger dans le sac' : armeDe(ouvert.ref) ? "Équiper (visible dans Combat)" : 'Équiper (compte dans la CA)'}
                </button>
              ) : (
                <>
                  {soinDe(regle.resume) && (
                    <button className="bouton principal large" onClick={() => setBoire({ objet: ouvert, ...soinDe(regle.resume)! })}>
                      Boire · {soinDe(regle.resume)!.texte}
                    </button>
                  )}
                  <button
                    className={`bouton large ${soinDe(regle.resume) ? '' : 'principal'}`}
                    onClick={() => {
                      if (ouvert.quantite > 1) maj({ ...ouvert, quantite: ouvert.quantite - 1 })
                      else {
                        dispatch({ type: 'retirerObjet', uid: ouvert.uid })
                        setOuvertId(null)
                      }
                    }}
                  >
                    {soinDe(regle.resume) ? 'Donner ou utiliser un' : 'Utiliser un'}
                    {ouvert.quantite > 1 ? ` (reste ${ouvert.quantite - 1})` : ' (le dernier)'}
                  </button>
                </>
              )}
              <label className="bloc">
                <span className="etiquette">Note</span>
                <input className="champ" defaultValue={ouvert.note ?? ''} onBlur={(e) => maj({ ...ouvert, note: e.target.value || undefined })} placeholder="Charges, détails…" />
              </label>
              <button
                className="bouton discret large"
                onClick={() => {
                  dispatch({ type: 'retirerObjet', uid: ouvert.uid })
                  setOuvertId(null)
                }}
              >
                Jeter {ouvert.quantite > 1 ? `les ${ouvert.quantite}` : ''}
              </button>
            </FeuilleRegle>
          )
        })()}
      {boire && (
        <ChoixDe
          titre={`Soins : ${boire.objet.nom}`}
          nombre={boire.nombre}
          faces={boire.faces}
          aide={boire.bonus ? `le +${boire.bonus} s'ajoute tout seul` : undefined}
          onResultat={(v) => {
            const o = boire.objet
            if (o.quantite > 1) dispatch({ type: 'objet', objet: { ...o, quantite: o.quantite - 1 } })
            else {
              dispatch({ type: 'retirerObjet', uid: o.uid })
              setOuvertId(null)
            }
            dispatch({ type: 'soins', montant: v + boire.bonus, source: o.nom })
          }}
          onFermer={() => setBoire(null)}
        />
      )}
    </main>
  )
}

/** Objet à boire qui rend des pv (« 2d4 + 2 pv ») : les dés et le bonus. */
function soinDe(resume: string) {
  if (!/boire/i.test(resume)) return null
  const m = resume.match(/(\d+)d(\d+)(?:\s*\+\s*(\d+))?\s*pv/i)
  if (!m) return null
  const [, n, f, b] = m
  return { nombre: Number(n), faces: Number(f), bonus: Number(b ?? 0), texte: `${n}d${f}${b ? ` + ${b}` : ''} PV` }
}
