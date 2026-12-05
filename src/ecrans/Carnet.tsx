import { useState, type Dispatch } from 'react'
import { correspond } from '../regles/noms'
import { ajouterRencontre, nouvelId, nouvelleSession, sessionCourante, type Action, type Note, type Personnage, type Rencontre } from '../etat/personnage'
import { Feuille } from '../composants/Feuille'
import { Icone } from '../composants/Icone'
import type { ControleSession } from '../etat/useSession'
import { Groupe } from './Groupe'

const CATEGORIES: { id: Note['categorie']; nom: string }[] = [
  { id: 'pnj', nom: 'PNJ' },
  { id: 'lieu', nom: 'Lieux' },
  { id: 'quete', nom: 'Quêtes' },
  { id: 'autre', nom: 'Divers' },
]

const dateCourte = (d: string) => d.split('-').reverse().slice(0, 2).join('/')
const resumeRencontres = (r: Rencontre[] = []) => r.map((x) => (x.nombre > 1 ? `${x.nom} ×${x.nombre}` : x.nom)).join(', ')

/** Ennemis affrontés pendant une session : nombre, ce qu'on a appris, ajout à la main. */
function Rencontres({ rencontres, onChange }: { rencontres: Rencontre[]; onChange: (r: Rencontre[]) => void }) {
  const [nom, setNom] = useState('')
  const maj = (r: Rencontre) => onChange(rencontres.map((x) => (x.id === r.id ? r : x)))
  return (
    <div className="rencontres">
      <span className="etiquette">Ennemis affrontés</span>
      {rencontres.length === 0 && <p className="aide">Aucun pour l'instant. Ceux que tu ajoutes dans Combat arrivent ici.</p>}
      <ul className="liste-rencontres">
        {rencontres.map((r) => (
          <li key={r.id}>
            <div className="rencontre-tete">
              <strong>{r.nom}</strong>
              <div className="pas">
                <button className="bouton rond" aria-label={`Un ${r.nom} de moins`} onClick={() => (r.nombre > 1 ? maj({ ...r, nombre: r.nombre - 1 }) : onChange(rencontres.filter((x) => x.id !== r.id)))}>
                  −
                </button>
                <output>{r.nombre}</output>
                <button className="bouton rond" aria-label={`Un ${r.nom} de plus`} onClick={() => maj({ ...r, nombre: r.nombre + 1 })}>
                  +
                </button>
              </div>
            </div>
            <input className="champ" placeholder="Ce qu'on a appris : résiste au feu, CA haute…" value={r.note ?? ''} onChange={(e) => maj({ ...r, note: e.target.value || undefined })} />
          </li>
        ))}
      </ul>
      <div className="ajout-rencontre">
        <input className="champ" placeholder="Ajouter un ennemi" value={nom} onChange={(e) => setNom(e.target.value)} />
        <button
          className="bouton"
          disabled={!nom.trim()}
          onClick={() => {
            onChange(ajouterRencontre(rencontres, nom, 1))
            setNom('')
          }}
        >
          Ajouter
        </button>
      </div>
    </div>
  )
}

function Editeur({ note, onEnregistrer, onSupprimer, onFermer }: { note: Note; onEnregistrer: (n: Note) => void; onSupprimer?: () => void; onFermer: () => void }) {
  const [n, setN] = useState(note)
  const session = n.categorie === 'session'
  const fermer = () => {
    if (session || n.titre.trim() || n.texte.trim()) onEnregistrer({ ...n, titre: n.titre.trim() || n.texte.trim().split('\n')[0].slice(0, 40) || 'Session' })
    onFermer()
  }
  return (
    <Feuille titre={note.titre || 'Nouvelle note'} onFermer={fermer}>
      {!session && (
        <div className="puces">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`puce ${n.categorie === c.id ? 'choisi' : ''}`} onClick={() => setN({ ...n, categorie: c.id })}>
              {c.nom}
            </button>
          ))}
        </div>
      )}
      <div className="ligne-titre-note">
        <input className="champ" placeholder="Titre" value={n.titre} onChange={(e) => setN({ ...n, titre: e.target.value })} />
        <input className="champ champ-date" type="date" value={n.date} onChange={(e) => setN({ ...n, date: e.target.value || n.date })} aria-label="Date" />
      </div>
      <textarea
        className="champ zone"
        placeholder={session ? 'Ce qui s\'est passé, qui on a rencontré, ce qu\'on a trouvé, ce qui reste à faire…' : 'Notes…'}
        value={n.texte}
        onChange={(e) => setN({ ...n, texte: e.target.value })}
        rows={session ? 12 : 10}
      />
      {session && <Rencontres rencontres={n.rencontres ?? []} onChange={(rencontres) => setN({ ...n, rencontres })} />}
      <div className="ligne-boutons">
        {onSupprimer && (
          <button
            className="bouton"
            onClick={() => {
              onSupprimer()
              onFermer()
            }}
          >
            Supprimer
          </button>
        )}
        <button className="bouton principal" onClick={fermer}>
          Enregistrer
        </button>
      </div>
    </Feuille>
  )
}

function LigneNote({ n, onClick }: { n: Note; onClick: () => void }) {
  const r = resumeRencontres(n.rencontres)
  return (
    <li>
      <button className="ligne-regle" onClick={onClick}>
        <span>
          <strong>{n.titre}</strong>
          {r && <small className="ennemis-note">⚔ {r}</small>}
          <small>{n.texte.slice(0, 90) || ' '}</small>
        </span>
        <span className="note">{dateCourte(n.date)}</span>
      </button>
    </li>
  )
}

export function Carnet({ p, dispatch, session }: { p: Personnage; dispatch: Dispatch<Action>; session: ControleSession }) {
  const [vue, setVue] = useState<'notes' | 'groupe'>(session.etat.statut === 'connecte' ? 'groupe' : 'notes')
  const [filtre, setFiltre] = useState<Note['categorie'] | null>(null)
  const [recherche, setRecherche] = useState('')
  const [edition, setEdition] = useState<Note | null>(null)
  const [terminer, setTerminer] = useState(false)
  const courante = sessionCourante(p)

  const onglets = (
    <div className="onglets-carnet" role="tablist">
      {(
        [
          ['notes', 'Notes', 'note'],
          ['groupe', `Groupe${p.equipe.length ? ` · ${p.equipe.length}` : ''}`, 'perso'],
        ] as const
      ).map(([id, nom, icone]) => (
        <button key={id} role="tab" aria-selected={vue === id} className={`puce ${vue === id ? 'choisi' : ''}`} onClick={() => setVue(id)}>
          <Icone nom={icone} taille={18} /> {nom}
          {id === 'groupe' && session.etat.statut === 'connecte' && <span className="point-direct" aria-label="session en cours" />}
        </button>
      ))}
    </div>
  )

  if (vue === 'groupe')
    return (
      <main className="ecran">
        <header className="tete">
          <h1>Carnet</h1>
        </header>
        {onglets}
        <Groupe p={p} dispatch={dispatch} session={session} />
      </main>
    )

  const cherche = recherche.trim()
  const filtrer = (n: Note) => correspond(`${n.titre} ${n.texte} ${resumeRencontres(n.rencontres)}`, recherche)
  const sessions = p.notes.filter((n) => n.categorie === 'session' && n.id !== courante?.id && filtrer(n)).sort((a, b) => b.date.localeCompare(a.date))
  const autres = p.notes.filter((n) => n.categorie !== 'session' && (!filtre || n.categorie === filtre) && filtrer(n))
  const nouvelleNote = () => setEdition({ id: nouvelId(), categorie: filtre ?? 'pnj', titre: '', texte: '', date: new Date().toISOString().slice(0, 10) })

  return (
    <main className="ecran">
      <header className="tete">
        <h1>Carnet</h1>
      </header>
      {onglets}

      {courante ? (
        <section className="case session-courante">
          <header className="case-tete">
            <h2>
              <Icone nom="note" taille={22} className="accent" />
              {courante.titre}
            </h2>
            <span className="note">en cours · {dateCourte(courante.date)}</span>
          </header>
          <button className="session-corps" onClick={() => setEdition(courante)}>
            {courante.rencontres?.length ? (
              <span className="puces">
                {courante.rencontres.map((r) => (
                  <span key={r.id} className="puce statique">
                    ⚔ {r.nombre > 1 ? `${r.nom} ×${r.nombre}` : r.nom}
                  </span>
                ))}
              </span>
            ) : null}
            <span className={courante.texte.trim() ? 'apercu' : 'aide'}>{courante.texte.trim() ? courante.texte.slice(0, 220) : 'Touche pour écrire ce qui se passe.'}</span>
          </button>
          <div className="ligne-boutons">
            <button className="bouton" onClick={() => setTerminer(true)}>
              Terminer la session
            </button>
            <button className="bouton principal" onClick={() => setEdition(courante)}>
              Écrire
            </button>
          </div>
        </section>
      ) : (
        <button
          className="bouton principal large bouton-session"
          onClick={() => {
            const s = nouvelleSession(p)
            dispatch({ type: 'note', note: s })
            dispatch({ type: 'sessionEnCours', id: s.id })
          }}
        >
          Commencer la session {p.notes.filter((n) => n.categorie === 'session').length + 1}
        </button>
      )}

      {p.notes.length > 4 && <input className="champ" placeholder="Rechercher dans le carnet" value={recherche} onChange={(e) => setRecherche(e.target.value)} />}

      <details className="depliant" open={!!cherche || sessions.length > 0}>
        <summary>
          Sessions passées <span className="note">{sessions.length}</span>
        </summary>
        <ul className="liste-notes">
          {sessions.map((n) => (
            <LigneNote key={n.id} n={n} onClick={() => setEdition(n)} />
          ))}
          {sessions.length === 0 && <li className="aide centre">{cherche ? 'Rien ne correspond.' : 'Aucune session terminée.'}</li>}
        </ul>
      </details>

      <details className="depliant" open={!!cherche || autres.length > 0}>
        <summary>
          PNJ, lieux, quêtes <span className="note">{p.notes.filter((n) => n.categorie !== 'session').length}</span>
        </summary>
        <div className="puces">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`puce ${filtre === c.id ? 'choisi' : ''}`} onClick={() => setFiltre(filtre === c.id ? null : c.id)}>
              {c.nom} {p.notes.filter((n) => n.categorie === c.id).length || ''}
            </button>
          ))}
        </div>
        <ul className="liste-notes">
          {autres.map((n) => (
            <LigneNote key={n.id} n={n} onClick={() => setEdition(n)} />
          ))}
          {autres.length === 0 && <li className="aide centre">{cherche ? 'Rien ne correspond.' : 'Aucune note ici.'}</li>}
        </ul>
        <button className="bouton discret large" onClick={nouvelleNote}>
          + Nouvelle note
        </button>
      </details>

      {edition && (
        <Editeur
          note={edition}
          onEnregistrer={(note) => dispatch({ type: 'note', note })}
          onSupprimer={p.notes.some((n) => n.id === edition.id) ? () => dispatch({ type: 'retirerNote', id: edition.id }) : undefined}
          onFermer={() => setEdition(null)}
        />
      )}
      {terminer && courante && (
        <Feuille titre="Terminer la session" onFermer={() => setTerminer(false)}>
          <p className="aide">« {courante.titre} » rejoint les sessions passées. Les prochains ennemis iront dans une nouvelle session.</p>
          <button className="bouton principal large" onClick={() => (dispatch({ type: 'sessionEnCours', id: null }), setTerminer(false))}>
            Terminer
          </button>
        </Feuille>
      )}
    </main>
  )
}
