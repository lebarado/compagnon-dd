import { useEffect, useRef, useState, type Dispatch } from 'react'
import { correspond } from '../regles/noms'
import {
  ajouterRencontre,
  apparitions,
  derniereSession,
  nouvelId,
  nouvelleSession,
  quetesOuvertes,
  sessionCourante,
  sessionsTriees,
  type Action,
  type Entree,
  type Note,
  type Personnage,
  type Rencontre,
  type TypeEntree,
} from '../etat/personnage'
import { Feuille } from '../composants/Feuille'
import { Icone } from '../composants/Icone'
import type { ControleSession } from '../etat/useSession'
import { Groupe } from './Groupe'

/* ---------- Vocabulaire ---------- */

/** Ce qu'on note à table : un type, une aide pour le novice. */
const TYPES: { id: TypeEntree; nom: string; nomFiche?: string; aide: string }[] = [
  { id: 'fait', nom: 'Fait', aide: "Ce qui s'est passé, une décision du groupe…" },
  { id: 'pnj', nom: 'PNJ', nomFiche: 'Qui ? (nom)', aide: 'Qui est-ce, ce qu’il veut, ce qu’il a dit…' },
  { id: 'lieu', nom: 'Lieu', nomFiche: 'Où ? (nom du lieu)', aide: "Ce qu'on y trouve, qui y vit…" },
  { id: 'quete', nom: 'Quête', nomFiche: 'Quel objectif ?', aide: 'Qui la donne, la récompense, le délai…' },
  { id: 'indice', nom: 'Indice', aide: 'Un secret, une piste, une énigme, un mystère…' },
  { id: 'butin', nom: 'Butin', aide: "Ce qu'on a trouvé ou gagné, qui l'a pris…" },
]
const nomType = (t: TypeEntree) => TYPES.find((x) => x.id === t)!.nom
const aFiche = (t: TypeEntree): t is 'pnj' | 'lieu' | 'quete' => t === 'pnj' || t === 'lieu' || t === 'quete'

const CATEGORIES: { id: Note['categorie']; nom: string }[] = [
  { id: 'pnj', nom: 'PNJ' },
  { id: 'lieu', nom: 'Lieux' },
  { id: 'autre', nom: 'Divers' },
]
const ATTITUDES: { id: NonNullable<Note['attitude']>; nom: string }[] = [
  { id: 'allie', nom: 'Allié' },
  { id: 'neutre', nom: 'Neutre' },
  { id: 'hostile', nom: 'Hostile' },
]
const STATUTS: { id: NonNullable<Note['statut']>; nom: string }[] = [
  { id: 'en-cours', nom: 'En cours' },
  { id: 'reussie', nom: 'Réussie' },
  { id: 'abandonnee', nom: 'Abandonnée' },
]

const aujourdhui = () => new Date().toISOString().slice(0, 10)
const dateCourte = (d: string) => d.split('-').reverse().slice(0, 2).join('/')
const resumeRencontres = (r: Rencontre[] = []) => r.map((x) => (x.nombre > 1 ? `${x.nom} ×${x.nombre}` : x.nom)).join(', ')
/** Tout le texte d'une note, pour la recherche. */
const texteDe = (p: Personnage, n: Note) =>
  [
    n.titre,
    n.texte,
    n.arret,
    n.aFaire,
    resumeRencontres(n.rencontres),
    ...(n.entrees ?? []).map((e) => `${e.texte} ${p.notes.find((f) => f.id === e.fiche)?.titre ?? ''}`),
    // Une fiche se retrouve aussi par ce que le journal en dit.
    ...(n.categorie === 'session' ? [] : apparitions(p, n.id).map((a) => a.entree.texte)),
  ].join(' ')

/* ---------- Saisie rapide : deux appuis et une ligne ---------- */

function SaisieRapide({ p, dispatch }: { p: Personnage; dispatch: Dispatch<Action> }) {
  const [type, setType] = useState<TypeEntree>('fait')
  const [nom, setNom] = useState('')
  const [texte, setTexte] = useState('')
  const [important, setImportant] = useState(false)
  const champ = useRef<HTMLInputElement>(null)
  const detail = useRef<HTMLInputElement>(null)
  // Choisir un type, c'est vouloir noter : le curseur y va directement (pas au premier affichage).
  const typeChoisi = useRef(false)
  useEffect(() => {
    if (typeChoisi.current) champ.current?.focus()
  }, [type])
  const t = TYPES.find((x) => x.id === type)!
  const fiches = aFiche(type) ? p.notes.filter((n) => n.categorie === type) : []
  // Suggestions : les fiches qui commencent comme ce qu'on tape, sinon les plus récentes.
  const suggestions = (nom.trim() ? fiches.filter((n) => correspond(n.titre, nom) && n.titre.toLocaleLowerCase('fr') !== nom.trim().toLocaleLowerCase('fr')) : [...fiches].reverse()).slice(0, 4)
  const pret = aFiche(type) ? !!nom.trim() : !!texte.trim()
  const noter = () => {
    if (!pret) return
    dispatch({ type: 'entree', entree: { type, texte, ...(important ? { important: true } : {}) }, nom: aFiche(type) ? nom : undefined })
    setNom('')
    setTexte('')
    setImportant(false)
    champ.current?.focus()
  }
  return (
    <div className="saisie-rapide">
      <div className="types-entree" role="group" aria-label="Type de note">
        {TYPES.map((x) => (
          <button key={x.id} className={`puce type-${x.id} ${type === x.id ? 'choisi' : ''}`} aria-pressed={type === x.id} onClick={() => ((typeChoisi.current = true), setType(x.id), setNom(''), champ.current?.focus())}>
            {x.nom}
          </button>
        ))}
      </div>
      {aFiche(type) && (
        <>
          <input
            ref={champ}
            className="champ"
            placeholder={t.nomFiche}
            value={nom}
            enterKeyHint="next"
            onChange={(e) => setNom(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (texte.trim() ? noter() : detail.current?.focus())}
          />
          {suggestions.length > 0 && (
            <div className="puces defilantes">
              {suggestions.map((n) => (
                <button key={n.id} className="puce" onClick={() => setNom(n.titre)}>
                  {n.titre}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="ligne-saisie">
        <input
          ref={aFiche(type) ? detail : champ}
          className="champ"
          placeholder={aFiche(type) ? 'Détail (facultatif)' : t.aide}
          enterKeyHint="done"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && noter()}
        />
        <button className={`bouton etoile-saisie ${important ? 'choisi' : ''}`} aria-pressed={important} aria-label="Important" onPointerDown={(e) => e.preventDefault()} onClick={() => setImportant(!important)}>
          ★
        </button>
        <button className="bouton principal" disabled={!pret} onClick={noter}>
          Noter
        </button>
      </div>
      {aFiche(type) && <p className="aide">{t.aide}</p>}
    </div>
  )
}

/* ---------- Journal ---------- */

function LigneEntree({ p, e, onClick }: { p: Personnage; e: Entree; onClick: () => void }) {
  const fiche = e.fiche ? p.notes.find((n) => n.id === e.fiche) : undefined
  return (
    <li>
      <button className={`ligne-entree ${e.important ? 'importante' : ''}`} onClick={onClick}>
        <span className={`type-entree type-${e.type}`}>{nomType(e.type)}</span>
        <span className="corps-entree">
          {fiche && <strong>{fiche.titre}</strong>}
          {fiche && e.texte && ' · '}
          {e.texte}
        </span>
        {e.important && (
          <span className="etoile" aria-label="important">
            ★
          </span>
        )}
      </button>
    </li>
  )
}

function Journal({ p, session, limite, onEntree }: { p: Personnage; session: Note; limite?: number; onEntree: (e: Entree) => void }) {
  const entrees = [...(session.entrees ?? [])].reverse()
  const visibles = limite ? entrees.slice(0, limite) : entrees
  if (!entrees.length) return null
  return (
    <ul className="journal">
      {visibles.map((e) => (
        <LigneEntree key={e.id} p={p} e={e} onClick={() => onEntree(e)} />
      ))}
    </ul>
  )
}

/** Une ligne du journal : corriger, marquer importante, ouvrir sa fiche, retirer. */
function FeuilleEntree({ p, session, entree, dispatch, onFiche, onFermer }: { p: Personnage; session: Note; entree: Entree; dispatch: Dispatch<Action>; onFiche: (n: Note) => void; onFermer: () => void }) {
  const [e, setE] = useState(entree)
  const fiche = entree.fiche ? p.notes.find((n) => n.id === entree.fiche) : undefined
  const enregistrer = () => {
    dispatch({ type: 'majEntree', note: session.id, id: entree.id, entree: { ...e, texte: e.texte.trim() } })
    onFermer()
  }
  return (
    <Feuille titre={`${nomType(entree.type)}${fiche ? ` · ${fiche.titre}` : ''}`} onFermer={enregistrer}>
      <textarea className="champ zone" rows={3} value={e.texte} onChange={(x) => setE({ ...e, texte: x.target.value })} placeholder={TYPES.find((t) => t.id === e.type)!.aide} />
      <button className={`bouton large ${e.important ? 'principal' : ''}`} aria-pressed={!!e.important} onClick={() => setE({ ...e, important: !e.important || undefined })}>
        ★ {e.important ? 'Important' : 'Marquer comme important'}
      </button>
      {fiche && (
        <button className="bouton discret large" onClick={() => (enregistrer(), onFiche(fiche))}>
          Ouvrir la fiche « {fiche.titre} »
        </button>
      )}
      <div className="ligne-boutons">
        <button className="bouton" onClick={() => (dispatch({ type: 'majEntree', note: session.id, id: entree.id, entree: null }), onFermer())}>
          Retirer
        </button>
        <button className="bouton principal" onClick={enregistrer}>
          Enregistrer
        </button>
      </div>
    </Feuille>
  )
}

/* ---------- Ennemis affrontés (ajoutés depuis Combat) ---------- */

function Rencontres({ rencontres, onChange }: { rencontres: Rencontre[]; onChange: (r: Rencontre[]) => void }) {
  const [nom, setNom] = useState('')
  const maj = (r: Rencontre) => onChange(rencontres.map((x) => (x.id === r.id ? r : x)))
  return (
    <div className="rencontres">
      <span className="etiquette">Ennemis affrontés</span>
      {rencontres.length === 0 && <p className="aide">Aucun. Ceux que tu ajoutes dans Combat arrivent ici.</p>}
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
        <button className="bouton" disabled={!nom.trim()} onClick={() => (onChange(ajouterRencontre(rencontres, nom, 1)), setNom(''))}>
          Ajouter
        </button>
      </div>
    </div>
  )
}

/* ---------- Une session : tout son journal, sa fin, ses notes libres ---------- */

function FeuilleSession({ p, note, dispatch, onFiche, onFermer }: { p: Personnage; note: Note; dispatch: Dispatch<Action>; onFiche: (n: Note) => void; onFermer: () => void }) {
  const [n, setN] = useState(note)
  const [entree, setEntree] = useState<Entree | null>(null)
  const enCours = p.sessionEnCours === note.id
  // Le journal vit dans l'état du personnage (modifié ligne à ligne) : on le relit à chaque rendu.
  const actuelle = p.notes.find((x) => x.id === note.id) ?? note
  const fermer = () => {
    dispatch({ type: 'note', note: { ...actuelle, titre: n.titre.trim() || note.titre, date: n.date, texte: n.texte, arret: n.arret?.trim() || undefined, aFaire: n.aFaire?.trim() || undefined, rencontres: n.rencontres } })
    onFermer()
  }
  return (
    <Feuille titre={note.titre} onFermer={fermer}>
      <div className="ligne-titre-note">
        <input className="champ" placeholder="Session 4 : la crypte sous le moulin" value={n.titre} onChange={(e) => setN({ ...n, titre: e.target.value })} />
        <input className="champ champ-date" type="date" value={n.date} onChange={(e) => setN({ ...n, date: e.target.value || n.date })} aria-label="Date" />
      </div>
      {!enCours && (
        <>
          <label className="etiquette">Où on s'est arrêté</label>
          <textarea className="champ zone" rows={2} value={n.arret ?? ''} onChange={(e) => setN({ ...n, arret: e.target.value })} />
          <label className="etiquette">À faire la prochaine fois</label>
          <textarea className="champ zone" rows={2} value={n.aFaire ?? ''} onChange={(e) => setN({ ...n, aFaire: e.target.value })} />
        </>
      )}
      <span className="etiquette">Journal · {actuelle.entrees?.length ?? 0}</span>
      {actuelle.entrees?.length ? <Journal p={p} session={actuelle} onEntree={setEntree} /> : <p className="aide">Rien de noté.</p>}
      <Rencontres rencontres={n.rencontres ?? []} onChange={(rencontres) => setN({ ...n, rencontres })} />
      <label className="etiquette">Notes libres</label>
      <textarea className="champ zone" rows={6} placeholder="Tout ce qui ne tient pas en une ligne…" value={n.texte} onChange={(e) => setN({ ...n, texte: e.target.value })} />
      <div className="ligne-boutons">
        <button className="bouton" onClick={() => (dispatch({ type: 'retirerNote', id: note.id }), onFermer())}>
          Supprimer la session
        </button>
        <button className="bouton principal" onClick={fermer}>
          Enregistrer
        </button>
      </div>
      {entree && <FeuilleEntree p={p} session={actuelle} entree={entree} dispatch={dispatch} onFiche={(f) => (fermer(), onFiche(f))} onFermer={() => setEntree(null)} />}
    </Feuille>
  )
}

/* ---------- Une fiche : PNJ, lieu, quête, divers ---------- */

function FeuilleFicheNote({ p, note, dispatch, onFermer }: { p: Personnage; note: Note; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const [n, setN] = useState(note)
  const existe = p.notes.some((x) => x.id === note.id)
  const vus = apparitions(p, note.id)
  const fermer = () => {
    if (n.titre.trim() || n.texte.trim()) dispatch({ type: 'note', note: { ...n, titre: n.titre.trim() || n.texte.trim().split('\n')[0].slice(0, 40) } })
    onFermer()
  }
  return (
    <Feuille titre={note.titre || 'Nouvelle fiche'} onFermer={fermer}>
      {note.categorie !== 'quete' && (
        <div className="puces">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={`puce ${n.categorie === c.id ? 'choisi' : ''}`} onClick={() => setN({ ...n, categorie: c.id })}>
              {c.nom}
            </button>
          ))}
        </div>
      )}
      <input className="champ" placeholder={n.categorie === 'quete' ? 'Objectif' : 'Nom'} value={n.titre} onChange={(e) => setN({ ...n, titre: e.target.value })} />
      {n.categorie === 'pnj' && (
        <div className="puces" role="group" aria-label="Attitude">
          {ATTITUDES.map((a) => (
            <button key={a.id} className={`puce attitude-${a.id} ${n.attitude === a.id ? 'choisi' : ''}`} onClick={() => setN({ ...n, attitude: n.attitude === a.id ? undefined : a.id })}>
              {a.nom}
            </button>
          ))}
        </div>
      )}
      {n.categorie === 'quete' && (
        <div className="puces" role="group" aria-label="Où en est la quête">
          {STATUTS.map((s) => (
            <button key={s.id} className={`puce ${(n.statut ?? 'en-cours') === s.id ? 'choisi' : ''}`} onClick={() => setN({ ...n, statut: s.id === 'en-cours' ? undefined : s.id })}>
              {s.nom}
            </button>
          ))}
        </div>
      )}
      <textarea
        className="champ zone"
        rows={5}
        placeholder={n.categorie === 'pnj' ? 'Qui est-ce, où le trouver, ce qu’il veut…' : n.categorie === 'quete' ? 'Qui la donne, la récompense, ce qu’on sait…' : 'Notes…'}
        value={n.texte}
        onChange={(e) => setN({ ...n, texte: e.target.value })}
      />
      {vus.length > 0 && (
        <>
          <span className="etiquette">Dans le journal</span>
          <ul className="journal">
            {vus.map(({ session, entree }) => (
              <li key={entree.id} className="apparition">
                <span className="note">{session.titre}</span>
                <span>{entree.texte || '—'}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="ligne-boutons">
        {existe && (
          <button className="bouton" onClick={() => (dispatch({ type: 'retirerNote', id: note.id }), onFermer())}>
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

/* ---------- Fin de session ---------- */

function FeuilleTerminer({ session, dispatch, onFermer }: { session: Note; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const [arret, setArret] = useState('')
  const [aFaire, setAFaire] = useState('')
  return (
    <Feuille titre={`Terminer « ${session.titre} »`} onFermer={onFermer}>
      <p className="aide">Deux lignes maintenant, et la prochaine partie commence avec un « Précédemment ». Les deux sont facultatives.</p>
      <label className="etiquette">Où on s'est arrêté</label>
      <textarea className="champ zone" rows={2} placeholder="Devant la porte de la crypte, Garrick blessé…" value={arret} onChange={(e) => setArret(e.target.value)} />
      <label className="etiquette">À faire la prochaine fois</label>
      <textarea className="champ zone" rows={2} placeholder="Acheter des potions, interroger le prêtre…" value={aFaire} onChange={(e) => setAFaire(e.target.value)} />
      <button className="bouton principal large" onClick={() => (dispatch({ type: 'terminerSession', arret, aFaire }), onFermer())}>
        Terminer la session
      </button>
    </Feuille>
  )
}

/* ---------- Précédemment : de quoi reprendre la partie ---------- */

function Precedemment({ p, s, onOuvrir }: { p: Personnage; s: Note; onOuvrir: () => void }) {
  const importantes = (s.entrees ?? []).filter((e) => e.important)
  if (!s.arret && !s.aFaire && !importantes.length && !s.entrees?.length) return null
  return (
    <button className="case precedemment" onClick={onOuvrir}>
      <span className="etiquette">
        Précédemment · {s.titre} · {dateCourte(s.date)}
      </span>
      {s.arret && (
        <span>
          <b>Arrêtés :</b> {s.arret}
        </span>
      )}
      {s.aFaire && (
        <span>
          <b>À faire :</b> {s.aFaire}
        </span>
      )}
      {importantes.map((e) => (
        <span key={e.id}>
          ★ {p.notes.find((n) => n.id === e.fiche)?.titre}
          {e.fiche && e.texte ? ' · ' : ''}
          {e.texte}
        </span>
      ))}
      {!s.arret && !importantes.length && <span className="aide">{s.entrees!.length} lignes dans le journal. Touche pour relire.</span>}
    </button>
  )
}

/* ---------- Écran ---------- */

function LigneFiche({ n, sous, onClick }: { n: Note; sous?: string; onClick: () => void }) {
  return (
    <li>
      <button className="ligne-regle" onClick={onClick}>
        <span>
          <strong>
            {n.titre}
            {n.attitude && <small className={`attitude attitude-${n.attitude}`}> {ATTITUDES.find((a) => a.id === n.attitude)!.nom}</small>}
          </strong>
          {sous && <small>{sous}</small>}
        </span>
      </button>
    </li>
  )
}

export function Carnet({ p, dispatch, session }: { p: Personnage; dispatch: Dispatch<Action>; session: ControleSession }) {
  const [vue, setVue] = useState<'notes' | 'groupe'>(session.etat.statut === 'connecte' ? 'groupe' : 'notes')
  const [filtre, setFiltre] = useState<Note['categorie']>('pnj')
  const [recherche, setRecherche] = useState('')
  const [ouverte, setOuverte] = useState<Note | null>(null)
  const [entree, setEntree] = useState<Entree | null>(null)
  const [terminer, setTerminer] = useState(false)
  const courante = sessionCourante(p)
  const precedente = derniereSession(p)

  const onglets = (
    <div className="onglets-carnet" role="tablist">
      {(
        [
          ['notes', 'Journal', 'note'],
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
  const resultats = cherche ? p.notes.filter((n) => correspond(texteDe(p, n), recherche)) : []
  const sessions = sessionsTriees(p).filter((n) => n.id !== courante?.id)
  const quetes = p.notes.filter((n) => n.categorie === 'quete')
  const ouvertes = quetesOuvertes(p)
  const fermees = quetes.filter((q) => !ouvertes.includes(q))
  const fiches = p.notes.filter((n) => n.categorie === filtre)
  const derniereLigne = (n: Note) => {
    const a = apparitions(p, n.id)[0]
    return a ? `${a.session.titre} · ${a.entree.texte || 'mentionné'}` : n.texte.slice(0, 80) || undefined
  }
  const nouvelleFiche = (categorie: Note['categorie']) => setOuverte({ id: nouvelId(), categorie, titre: '', texte: '', date: aujourdhui() })

  return (
    <main className="ecran en-colonnes">
      {/* Tablette : la session à gauche, quêtes, fiches et sessions passées à droite. */}
      <div className="zone-haut">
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
          <SaisieRapide p={p} dispatch={dispatch} />
          {courante.rencontres?.length ? (
            <div className="puces ennemis-session">
              {courante.rencontres.map((r) => (
                <span key={r.id} className="puce statique">
                  ⚔ {r.nombre > 1 ? `${r.nom} ×${r.nombre}` : r.nom}
                </span>
              ))}
            </div>
          ) : null}
          <Journal p={p} session={courante} limite={5} onEntree={setEntree} />
          <div className="ligne-boutons">
            <button className="bouton" onClick={() => setOuverte(courante)}>
              Journal{courante.entrees?.length ? ` · ${courante.entrees.length}` : ''}
            </button>
            <button className="bouton" onClick={() => setTerminer(true)}>
              Terminer
            </button>
          </div>
        </section>
      ) : (
        <>
          {precedente && <Precedemment p={p} s={precedente} onOuvrir={() => setOuverte(precedente)} />}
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
        </>
      )}
      </div>

      <div className="zone-cote">
      {p.notes.length > 2 && <input className="champ" type="search" placeholder="Qui était ce marchand ? Chercher…" value={recherche} onChange={(e) => setRecherche(e.target.value)} />}

      {cherche ? (
        <ul className="liste-notes">
          {resultats.map((n) => (
            <LigneFiche key={n.id} n={n} sous={`${n.categorie === 'session' ? 'Session' : n.categorie === 'quete' ? 'Quête' : CATEGORIES.find((c) => c.id === n.categorie)?.nom} · ${dateCourte(n.date)}`} onClick={() => setOuverte(n)} />
          ))}
          {resultats.length === 0 && <li className="aide centre">Rien ne correspond.</li>}
        </ul>
      ) : (
        <>
          <details className="depliant" open={ouvertes.length > 0}>
            <summary>
              Quêtes en cours <span className="note">{ouvertes.length}</span>
            </summary>
            <ul className="liste-notes">
              {ouvertes.map((q) => (
                <LigneFiche key={q.id} n={q} sous={derniereLigne(q)} onClick={() => setOuverte(q)} />
              ))}
              {ouvertes.length === 0 && <li className="aide centre">Aucune. Note-en une avec « Quête » pendant la partie.</li>}
            </ul>
            {fermees.length > 0 && (
              <details className="sous-depliant">
                <summary>Terminées · {fermees.length}</summary>
                <ul className="liste-notes">
                  {fermees.map((q) => (
                    <LigneFiche key={q.id} n={q} sous={STATUTS.find((s) => s.id === q.statut)?.nom} onClick={() => setOuverte(q)} />
                  ))}
                </ul>
              </details>
            )}
            <button className="bouton discret large" onClick={() => nouvelleFiche('quete')}>
              + Nouvelle quête
            </button>
          </details>

          <details className="depliant">
            <summary>
              PNJ, lieux et divers <span className="note">{p.notes.filter((n) => n.categorie === 'pnj' || n.categorie === 'lieu' || n.categorie === 'autre').length}</span>
            </summary>
            <div className="puces">
              {CATEGORIES.map((c) => (
                <button key={c.id} className={`puce ${filtre === c.id ? 'choisi' : ''}`} onClick={() => setFiltre(c.id)}>
                  {c.nom} {p.notes.filter((n) => n.categorie === c.id).length || ''}
                </button>
              ))}
            </div>
            <ul className="liste-notes">
              {[...fiches]
                .sort((a, b) => a.titre.localeCompare(b.titre, 'fr'))
                .map((n) => (
                  <LigneFiche key={n.id} n={n} sous={derniereLigne(n)} onClick={() => setOuverte(n)} />
                ))}
              {fiches.length === 0 && <li className="aide centre">Aucune fiche ici. Elles se créent en notant pendant la partie.</li>}
            </ul>
            <button className="bouton discret large" onClick={() => nouvelleFiche(filtre)}>
              + Nouvelle fiche
            </button>
          </details>

          <details className="depliant">
            <summary>
              Sessions passées <span className="note">{sessions.length}</span>
            </summary>
            <ul className="liste-notes">
              {sessions.map((n) => (
                <LigneFiche key={n.id} n={n} sous={`${dateCourte(n.date)} · ${n.arret ?? `${n.entrees?.length ?? 0} lignes${n.rencontres?.length ? ` · ⚔ ${resumeRencontres(n.rencontres)}` : ''}`}`} onClick={() => setOuverte(n)} />
              ))}
              {sessions.length === 0 && <li className="aide centre">Aucune session terminée.</li>}
            </ul>
          </details>
        </>
      )}
      </div>

      {ouverte &&
        (ouverte.categorie === 'session' ? (
          <FeuilleSession key={ouverte.id} p={p} note={ouverte} dispatch={dispatch} onFiche={setOuverte} onFermer={() => setOuverte(null)} />
        ) : (
          <FeuilleFicheNote key={ouverte.id} p={p} note={ouverte} dispatch={dispatch} onFermer={() => setOuverte(null)} />
        ))}
      {entree && courante && <FeuilleEntree p={p} session={courante} entree={entree} dispatch={dispatch} onFiche={setOuverte} onFermer={() => setEntree(null)} />}
      {terminer && courante && <FeuilleTerminer session={courante} dispatch={dispatch} onFermer={() => setTerminer(false)} />}
    </main>
  )
}
