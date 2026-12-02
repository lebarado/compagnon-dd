import { useState, type Dispatch } from 'react'
import { regles } from '../regles/pack'
import {
  aptitudesAcquises,
  bonusMaitrise,
  choixEnAttente,
  classeArmure,
  classeDe,
  competence,
  competencesMaitrisees,
  expertises,
  formatMod,
  initiative,
  maitriseSauvegarde,
  mod,
  perceptionPassive,
  ressourcePrincipale,
  ressourceRestante,
  ressources,
  resistances,
  sauvegarde,
  sources,
  sousClasseDe,
  traitsEtAptitudes,
  valeurCarac,
  visionNoir,
  vitesse,
} from '../regles/calculs'
import { metres, nomCarac } from '../regles/noms'
import type { Action, Personnage } from '../etat/personnage'
import { NIVEAU_MAX } from '../etat/personnage'
import { ChoixDe, Feuille, FeuilleRegle, LigneRegle, type Affichable } from '../composants/Feuille'
import { EditeurChoix, FeuilleChoix } from './EditeurChoix'
import { PointsDeVie } from '../composants/PointsDeVie'
import { appliquer, ficheComplete, FormulaireFiche, valeursDe, type ValeursFiche } from '../composants/FormulaireFiche'
import { ChoixLangues, languesConnues } from '../composants/Langues'
import { Embleme, Icone } from '../composants/Icone'
import { RecitFiche } from '../composants/Recit'
import { Armes } from './Combat'
import type { IdCarac } from '../regles/types'

interface Props {
  p: Personnage
  dispatch: Dispatch<Action>
  onPersonnages: () => void
}

function Compteur({ nom, reste, max, onMoins, onPlus, page, onInfo }: { nom: string; reste: number; max: number; onMoins: () => void; onPlus: () => void; page?: number; onInfo?: () => void }) {
  return (
    <li className="compteur">
      <button className="compteur-nom" onClick={onInfo} disabled={!onInfo}>
        <strong>{nom}</strong>
        {page && <span className="page">p. {page}</span>}
      </button>
      <div className="pas">
        <button className="bouton rond" aria-label={`Dépenser : ${nom}`} disabled={reste === 0} onClick={onMoins}>
          −
        </button>
        <output className={reste === 0 ? 'epuise' : 'dispo'}>
          {reste}/{max}
        </output>
        <button className="bouton rond" aria-label={`Récupérer : ${nom}`} disabled={reste >= max} onClick={onPlus}>
          +
        </button>
      </div>
    </li>
  )
}

/** Repos court (dés de vie) et repos long (p. 373). */
function FeuilleRepos({ p, dispatch, onFermer }: { p: Personnage; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const [des, setDes] = useState<number[]>([])
  const [jet, setJet] = useState(false)
  const de = classeDe(p).deDeVie
  const restants = p.niveau - p.desDeVieDepenses - des.length
  const con = mod(p, 'con')
  const soins = des.reduce((s, v) => s + Math.max(1, v + con), 0)
  const court = regles.repos.court
  const long = regles.repos.long
  return (
    <Feuille titre="Repos" onFermer={onFermer}>
      <section className="bloc-repos">
        <h3>
          {court.nom} <span className="page">p. {court.page}</span>
        </h3>
        <p className="aide">
          Dés de vie : {restants} d{de} restant{restants > 1 ? 's' : ''}. Chaque dé rend son résultat {formatMod(con)} (minimum 1).
        </p>
        {des.length > 0 && (
          <p>
            {des.map((v) => Math.max(1, v + con)).join(' + ')} = <strong>{soins} PV</strong>
          </p>
        )}
        <div className="ligne-boutons">
          <button className="bouton" disabled={restants === 0} onClick={() => setJet(true)}>
            Dépenser un d{de}
          </button>
          <button
            className="bouton principal"
            onClick={() => {
              dispatch({ type: 'reposCourt', desDeVie: des })
              onFermer()
            }}
          >
            Terminer le repos court
          </button>
        </div>
      </section>
      <section className="bloc-repos">
        <h3>
          {long.nom} <span className="page">p. {long.page}</span>
        </h3>
        <p className="aide">{long.resume}</p>
        <button
          className="bouton principal large"
          onClick={() => {
            dispatch({ type: 'reposLong' })
            onFermer()
          }}
        >
          Terminer le repos long
        </button>
      </section>
      {jet && <ChoixDe titre={`Dé de vie`} nombre={1} faces={de} onResultat={(v) => setDes([...des, v])} onFermer={() => setJet(false)} />}
    </Feuille>
  )
}

/** Passage au niveau suivant (p. 42) : aptitudes gagnées, sous-classe, points de vie. */
function FeuilleNiveau({ p, dispatch, onFermer }: { p: Personnage; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const classe = classeDe(p)
  const suivant = p.niveau + 1
  const [sousClasse, setSousClasse] = useState<string | null>(p.sousClasse)
  const [jet, setJet] = useState(false)
  const [detail, setDetail] = useState<Affichable | null>(null)
  const futur: Personnage = { ...p, niveau: suivant, sousClasse }
  const nouvelles = aptitudesAcquises(futur).filter((a) => a.niveau === suivant)
  const besoinSousClasse = suivant >= classe.niveauSousClasse && !sousClasse
  const fixe = classe.deDeVie / 2 + 1
  const valider = (pv: number | 'fixe') => {
    dispatch({ type: 'niveau', pv, sousClasse })
    onFermer()
  }
  return (
    <Feuille titre={`Niveau ${suivant}`} onFermer={onFermer}>
      {suivant >= classe.niveauSousClasse && !p.sousClasse && (
        <fieldset className="bloc">
          <legend>Sous-classe</legend>
          <ul className="liste-choix">
            {Object.entries(classe.sousClasses).map(([id, sc]) => (
              <li key={id} className={sousClasse === id ? 'choisi' : ''}>
                <button className="choix-principal" aria-pressed={sousClasse === id} onClick={() => setSousClasse(id)}>
                  <strong>{sc.nom}</strong>
                  <small>{sc.resume}</small>
                </button>
                <button className="lien-page" onClick={() => setDetail({ nom: sc.nom, page: sc.page, resume: sc.resume ?? '', detail: sc.aptitudes.map((a) => `Niveau ${a.niveau} · ${a.nom} : ${a.resume}`) })}>
                  p. {sc.page}
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
      <ul className="liste regles">
        {nouvelles.map((a) => (
          <LigneRegle key={a.cle} titre={a.nom} sous={a.resume} page={a.page} onClick={() => setDetail(a)} />
        ))}
        <li>
          <span className="aide">Bonus de maîtrise {formatMod(bonusMaitrise(suivant))}. Les choix éventuels se font ensuite sur la fiche.</span>
        </li>
      </ul>
      <p className="aide">
        Points de vie : valeur fixe {fixe} {formatMod(mod(p, 'con'))}, ou ton d{classe.deDeVie} {formatMod(mod(p, 'con'))} (p. 42).
      </p>
      <div className="ligne-boutons">
        <button className="bouton" disabled={besoinSousClasse} onClick={() => setJet(true)}>
          J'ai lancé le dé
        </button>
        <button className="bouton principal" disabled={besoinSousClasse} onClick={() => valider('fixe')}>
          Valeur fixe
        </button>
      </div>
      {jet && <ChoixDe titre="Dé de vie" nombre={1} faces={classe.deDeVie} onResultat={valider} onFermer={() => setJet(false)} />}
      {detail && <FeuilleRegle regle={detail} onFermer={() => setDetail(null)} />}
    </Feuille>
  )
}

/** Édition de la fiche : nom, valeurs de base, ajustement de PV. */
/** Modifier la fiche : le même formulaire qu'à la création, avec les valeurs actuelles. */
function FeuilleFiche({ p, dispatch, onFermer }: { p: Personnage; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const [v, setV] = useState<ValeursFiche>(() => valeursDe(p))
  return (
    <Feuille titre="Modifier la fiche" onFermer={onFermer}>
      <p className="aide">Recopie les valeurs de ta fiche papier : elles remplacent les calculs de l'app.</p>
      <FormulaireFiche v={v} onChange={setV} />
      <button
        className="bouton principal large"
        disabled={!ficheComplete(v)}
        onClick={() => {
          dispatch({ type: 'modifier', personnage: appliquer(p, v) })
          onFermer()
        }}
      >
        Enregistrer
      </button>
    </Feuille>
  )
}

export function Perso({ p, dispatch, onPersonnages }: Props) {
  const [feuille, setFeuille] = useState<'repos' | 'niveau' | 'fiche' | 'choix' | null>(null)
  const [regle, setRegle] = useState<(Affichable & { cle?: string }) | null>(null)

  const classe = classeDe(p)
  const sc = sousClasseDe(p)
  const espece = regles.especes[p.espece]
  const historique = regles.historiques[p.historique]
  const res = ressources(p).filter((r) => r.valeurMax > 0)
  const principale = ressourcePrincipale(p)
  const maitrisees = competencesMaitrisees(p)
  const exp = expertises(p)
  const attente = choixEnAttente(p)
  const sourcesParId = new Map(sources(p).map((s) => [s.regle.id + '|' + s.regle.nom, s]))
  const traits = traitsEtAptitudes(p)
  const groupes: { titre: string; liste: typeof traits }[] = [
    { titre: 'Aptitudes de classe', liste: traits.filter((r) => r.origine === 'classe' || r.origine === 'sous-classe' || (r.origine === 'choix' && !regles.dons[r.id])) },
    { titre: "Traits d'espèce", liste: traits.filter((r) => r.origine === 'espece') },
    { titre: 'Dons', liste: traits.filter((r) => r.origine === 'historique' || (r.origine === 'choix' && !!regles.dons[r.id])) },
  ]
  const desRestants = p.niveau - p.desDeVieDepenses

  const blocCarac = (id: IdCarac) => (
    <div key={id} className="bloc-carac">
      <span className="titre-carac">{nomCarac(id)}</span>
      <div className="medaillon">
        <strong>{formatMod(mod(p, id))}</strong>
        <span className="valeur" aria-label="valeur">
          {valeurCarac(p, id)}
        </span>
      </div>
      <ul className="lignes-carac">
        <li className={`ligne-js ${maitriseSauvegarde(p, id) ? 'maitrise' : ''}`}>
          <i className="rond" aria-hidden="true" />
          <b>{formatMod(sauvegarde(p, id))}</b>
          <span>Jet de sauvegarde</span>
        </li>
        {regles.competences.liste
          .filter((c) => c.carac === id)
          .map((c) => (
            <li key={c.id} className={`${maitrisees.includes(c.id) ? 'maitrise' : ''} ${exp.includes(c.id) ? 'expertise' : ''}`}>
              <i className="rond" aria-hidden="true" />
              <b>{formatMod(competence(p, c.id))}</b>
              <span>{c.nom}</span>
            </li>
          ))}
      </ul>
    </div>
  )

  return (
    <main className="ecran fiche-perso">
      <header className="cartouche">
        <div className="cartouche-haut">
          <button className="titre-perso" onClick={onPersonnages}>
            <Embleme classe={p.classe} espece={p.espece} />
            <span className="titre-texte">
              <h1>{p.nom}</h1>
              <span className="etiquette">Nom du personnage</span>
            </span>
          </button>
          <div className="niveau-rond" aria-label={`Niveau ${p.niveau}`}>
            <strong>{p.niveau}</strong>
            <span className="etiquette">Niveau</span>
          </div>
        </div>
        <dl className="cartouche-champs">
          <div>
            <dd>{historique?.nom}</dd>
            <dt className="etiquette">Historique</dt>
          </div>
          <div>
            <dd>{classe.nom}</dd>
            <dt className="etiquette">Classe</dt>
          </div>
          <div>
            <dd>{espece?.nom}</dd>
            <dt className="etiquette">Espèce</dt>
          </div>
          <div>
            <dd>{sc?.nom ?? '—'}</dd>
            <dt className="etiquette">Sous-classe</dt>
          </div>
        </dl>
        <div className="actions-tete">
          <button className="bouton discret avec-icone" onClick={() => setFeuille('repos')}>
            <Icone nom="repos" taille={20} />
            Repos
          </button>
          {p.niveau < NIVEAU_MAX && (
            <button className="bouton discret avec-icone" onClick={() => setFeuille('niveau')}>
              <Icone nom="niveau" taille={20} />
              Niveau +
            </button>
          )}
        </div>
      </header>

      {attente.length > 0 && (
        <button className="alerte" onClick={() => setFeuille('choix')}>
          {attente.length} choix à faire <span className="page">{attente[0].choix.nom}</span>
        </button>
      )}

      <PointsDeVie p={p} dispatch={dispatch} />

      <section className="tuiles">
        <div className="tuile tuile-ca">
          <span className="etiquette">Classe d'armure</span>
          <span className="chiffre">{classeArmure(p)}</span>
        </div>
        {principale ? (
          <div className="tuile">
            <span className="etiquette">{principale.nom}</span>
            <span className={`chiffre ${ressourceRestante(p, principale.id) === 0 ? 'epuise' : 'dispo'}`}>
              {ressourceRestante(p, principale.id)}
              <small> / {principale.valeurMax}</small>
            </span>
            <div className="tuile-boutons">
              <button className="bouton rond" aria-label={`Dépenser : ${principale.nom}`} disabled={ressourceRestante(p, principale.id) === 0} onClick={() => dispatch({ type: 'ressource', id: principale.id, delta: -1 })}>
                −
              </button>
              <button className="bouton rond" aria-label={`Récupérer : ${principale.nom}`} disabled={ressourceRestante(p, principale.id) >= principale.valeurMax} onClick={() => dispatch({ type: 'ressource', id: principale.id, delta: 1 })}>
                +
              </button>
            </div>
          </div>
        ) : (
          <div className="tuile">
            <span className="etiquette">Dés de vie</span>
            <span className={`chiffre ${desRestants === 0 ? 'epuise' : ''}`}>
              {desRestants}
              <small> / {p.niveau}</small>
            </span>
            <span className="note">d{classe.deDeVie} · repos court</span>
          </div>
        )}
      </section>

      <section className="bandeau quatre">
        <div>
          <span className="etiquette">Initiative</span>
          <strong>{formatMod(initiative(p))}</strong>
        </div>
        <div>
          <span className="etiquette">Vitesse</span>
          <strong>{metres(vitesse(p))}</strong>
        </div>
        <div>
          <span className="etiquette">Taille</span>
          <strong>{espece?.taille}</strong>
        </div>
        <div>
          <span className="etiquette">Perc. passive</span>
          <strong>{perceptionPassive(p)}</strong>
        </div>
      </section>

      <section className="grille-caracs" aria-label="Caractéristiques, jets de sauvegarde et compétences">
        <div className="colonne-caracs">
          <div className="bloc-carac bloc-maitrise">
            <span className="titre-carac">Bonus de maîtrise</span>
            <strong className="maitrise-valeur">{formatMod(bonusMaitrise(p.niveau))}</strong>
          </div>
          {(['for', 'dex', 'con'] as IdCarac[]).map(blocCarac)}
          <button className={`bloc-carac bloc-inspiration ${p.inspiration ? 'active' : ''}`} aria-pressed={p.inspiration} onClick={() => dispatch({ type: 'inspiration' })}>
            <span className="titre-carac">Inspiration héroïque</span>
            <Icone nom="inspiration" taille={34} />
            <span className="note">{p.inspiration ? 'à dépenser' : 'touche si le MD t’en donne'}</span>
          </button>
        </div>
        <div className="colonne-caracs">{(['int', 'sag', 'cha'] as IdCarac[]).map(blocCarac)}</div>
      </section>

      <details className="depliant">
        <summary>Armes et attaques</summary>
        <div className="recit">
          <Armes p={p} />
        </div>
      </details>

      {(res.length > 0 || principale) && (
        <details className="depliant">
          <summary>Ressources et dés de vie</summary>
          <ul className="liste">
            {res.map((r) => (
              <Compteur
                key={r.id}
                nom={r.nom}
                reste={ressourceRestante(p, r.id)}
                max={r.valeurMax}
                page={r.page}
                onMoins={() => dispatch({ type: 'ressource', id: r.id, delta: -1 })}
                onPlus={() => dispatch({ type: 'ressource', id: r.id, delta: 1 })}
              />
            ))}
            <li>
              <span>Dés de vie (d{classe.deDeVie})</span>
              <strong>
                {desRestants}/{p.niveau}
              </strong>
            </li>
          </ul>
        </details>
      )}

      {groupes
        .filter((g) => g.liste.length > 0)
        .map((g) => (
          <details key={g.titre} className="depliant">
            <summary>{g.titre}</summary>
            <ul className="liste regles">
              {g.liste.map((r) => (
                <LigneRegle key={`${r.id}|${r.nom}`} titre={r.nom} sous={r.resume} page={r.page} onClick={() => setRegle({ ...r, cle: sourcesParId.get(r.id + '|' + r.nom)?.cle })} />
              ))}
            </ul>
          </details>
        ))}

      <details className="depliant">
        <summary>Formations et maîtrises</summary>
        <ul className="liste">
          <li>
            <span>Armures</span>
            <strong>{classe.maitrises.armures.length ? classe.maitrises.armures.join(', ') : 'Aucune'}</strong>
          </li>
          <li>
            <span>Armes</span>
            <strong>{classe.maitrises.armes}</strong>
          </li>
          <li>
            <span>Outils</span>
            <strong>{[historique?.outils, classe.maitrises.outils].filter(Boolean).join(' ; ')}</strong>
          </li>
        </ul>
      </details>

      <details className="depliant">
        <summary>Défenses, sens et langues</summary>
        <ul className="liste">
          <li>
            <span>Résistances</span>
            <strong>{resistances(p).join(', ') || '—'}</strong>
          </li>
          <li>
            <span>Vision dans le noir</span>
            <strong>{visionNoir(p) ? metres(visionNoir(p)) : '—'}</strong>
          </li>
          <li>
            <span>Langues</span>
            <strong>{languesConnues(p).join(', ')}</strong>
          </li>
        </ul>
        {regles.langues && (
          <fieldset className="bloc">
            <legend>Langues de création : Commun + 2 ({p.langues.length}/2) · p. {regles.langues.page}</legend>
            <ChoixLangues valeurs={p.langues} max={2} rares={false} onChange={(langues) => dispatch({ type: 'langues', langues })} />
          </fieldset>
        )}
      </details>

      <RecitFiche p={p} dispatch={dispatch} />

      <button className="bouton discret large" onClick={() => setFeuille('fiche')}>
        Modifier la fiche
      </button>

      {feuille === 'repos' && <FeuilleRepos p={p} dispatch={dispatch} onFermer={() => setFeuille(null)} />}
      {feuille === 'niveau' && <FeuilleNiveau p={p} dispatch={dispatch} onFermer={() => setFeuille(null)} />}
      {feuille === 'fiche' && <FeuilleFiche p={p} dispatch={dispatch} onFermer={() => setFeuille(null)} />}
      {feuille === 'choix' && <FeuilleChoix p={p} enAttente={attente} onChoix={(cle, valeurs) => dispatch({ type: 'choix', cle, valeurs })} onFermer={() => setFeuille(null)} />}
      {regle && (
        <FeuilleRegle regle={regle} onFermer={() => setRegle(null)}>
          {regle.cle &&
            (sources(p).find((s) => s.cle === regle.cle)?.regle.choix ?? []).map((c) => (
              <fieldset className="bloc" key={c.id}>
                <legend>{c.nom}</legend>
                <EditeurChoix p={p} choix={c} valeurs={p.choix[`${regle.cle}>${c.id}`] ?? []} onChange={(v) => dispatch({ type: 'choix', cle: `${regle.cle}>${c.id}`, valeurs: v })} />
              </fieldset>
            ))}
        </FeuilleRegle>
      )}
    </main>
  )
}
