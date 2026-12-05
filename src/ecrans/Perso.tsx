import { useState, type Dispatch } from 'react'
import { regles } from '../regles/pack'
import {
  aptitudesAcquises,
  bmDe,
  bonusMaitrise,
  classeArmureCalculee,
  pvMaxCalcule,
  pvMax,
  mainsNues,
  vitesseCalculee,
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
import { abrevCarac, metres, nomCarac } from '../regles/noms'
import { useParametres } from '../etat/parametres'
import type { Action, AptitudeLibre, AttaqueLibre, Fiche, Personnage } from '../etat/personnage'
import { NIVEAU_MAX, nouvelId } from '../etat/personnage'
import { ChoixDe, Feuille, FeuilleRegle, LigneRegle, type Affichable } from '../composants/Feuille'
import { EditeurChoix, FeuilleChoix } from './EditeurChoix'
import { PointsDeVie } from '../composants/PointsDeVie'
import { appliquer, ficheComplete, FormulaireFiche, valeursDe, type ValeursFiche } from '../composants/FormulaireFiche'
import { ChoixLangues, languesConnues } from '../composants/Langues'
import { Embleme, Icone } from '../composants/Icone'
import { RecitFiche } from '../composants/Recit'
import { Champ, decimal, entier, FeuilleOptions, FeuilleValeur, type ConfigValeur } from '../composants/Modifiable'
import { Armes } from './Combat'
import { nouveautesNiveau, type Nouveaute } from '../regles/niveau'
import { Bulle, CarteNouveaute, FeuilleNouveautes, nouveautesDe } from '../composants/Nouveautes'
import type { IdCarac } from '../regles/types'

const CARACS: IdCarac[] = ['for', 'dex', 'con', 'int', 'sag', 'cha']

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
          <p className="ligne-des">
            <span>
              {des.map((v) => `${v}${con ? ` ${formatMod(con).replace('+', '+ ').replace('-', '− ')}` : ''}`).join(' · ')} ={' '}
              <strong>+{soins} PV</strong>
              <small>
                {' '}
                ({p.pv} → {Math.min(pvMax(p), p.pv + soins)})
              </small>
            </span>
            <button className="bouton discret petit" onClick={() => setDes(des.slice(0, -1))} aria-label="Retirer le dernier dé">
              Retirer
            </button>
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

/**
 * Passage au niveau suivant (p. 42), en revue : rien ne change tant que le niveau n'est pas validé.
 * Sous-classe si besoin, puis chaque nouveauté l'une après l'autre, puis les points de vie.
 */
function FeuilleNiveau({ p, dispatch, onFermer }: { p: Personnage; dispatch: Dispatch<Action>; onFermer: () => void }) {
  const classe = classeDe(p)
  const suivant = p.niveau + 1
  const [sousClasse, setSousClasse] = useState<string | null>(p.sousClasse)
  const [etape, setEtape] = useState(0)
  const [jet, setJet] = useState(false)
  const [detail, setDetail] = useState<Affichable | null>(null)
  const futur: Personnage = { ...p, niveau: suivant, sousClasse }
  const aptitudes = new Map(aptitudesAcquises(futur).map((a) => [`apt:${a.cle}`, a]))
  const liste = nouveautesNiveau(p, futur).filter((n) => n.id !== 'pv' && n.id !== 'sous-classe')
  const choixSousClasse = suivant >= classe.niveauSousClasse && !p.sousClasse
  // Étapes : [sous-classe], nouveautés…, points de vie.
  const etapes: ('sous-classe' | Nouveaute | 'pv')[] = [...(choixSousClasse ? ['sous-classe' as const] : []), ...liste, 'pv']
  const courante = etapes[Math.min(etape, etapes.length - 1)]
  const fixe = classe.deDeVie / 2 + 1
  const con = mod(p, 'con')
  const valider = (pv: number | 'fixe') => {
    dispatch({ type: 'niveau', pv, sousClasse })
    onFermer()
  }
  const suivante = () => setEtape(etape + 1)
  const detailNouveaute = typeof courante === 'object' ? (aptitudes.get(courante.id)?.detail ?? []).filter((d) => d.trim() !== courante.texte?.trim()) : []
  return (
    <Feuille titre={`Niveau ${suivant}`} onFermer={onFermer}>
      <div className="etapes-niveau" aria-label={`Étape ${etape + 1} sur ${etapes.length}`}>
        {etapes.map((_, i) => (
          <span key={i} className={i < etape ? 'faite' : i === etape ? 'courante' : ''} />
        ))}
      </div>
      {courante === 'sous-classe' && (
        <fieldset className="bloc">
          <legend>Choisis ta sous-classe</legend>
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
          <button className="bouton principal large" disabled={!sousClasse} onClick={suivante}>
            Continuer
          </button>
        </fieldset>
      )}
      {typeof courante === 'object' && (
        <>
          <p className="etiquette">
            Nouveauté {etapes.indexOf(courante) + 1 - (choixSousClasse ? 1 : 0)} sur {liste.length}
          </p>
          <CarteNouveaute n={courante}>
            {detailNouveaute.length ? (
              <ul className="detail-nouveaute">
                {detailNouveaute.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            ) : null}
          </CarteNouveaute>
          <div className="ligne-boutons">
            <button className="bouton" onClick={() => setEtape(etape - 1)} disabled={etape === 0}>
              Retour
            </button>
            <button className="bouton principal" onClick={suivante}>
              Compris
            </button>
          </div>
        </>
      )}
      {courante === 'pv' && (
        <>
          <CarteNouveaute
            n={{ id: 'pv', ecran: 'perso', cible: 'pv', titre: 'Points de vie maximum', avant: String(pvMaxCalcule(p)), apres: String(pvMaxCalcule(futur)), texte: `Valeur fixe (${fixe} ${formatMod(con)}), ou lance ton d${classe.deDeVie} : le résultat ${formatMod(con)} remplace la valeur fixe. Un dé de vie de plus (p. 42).` }}
          />
          <p className="aide">
            {liste.length ? `Tu as vu les ${liste.length} nouveautés.` : 'Pas d’autre nouveauté chiffrée à ce niveau.'} Rien n'est appliqué tant que tu n'as pas validé ; elles resteront ensuite marquées d'une pastille sur la fiche.
          </p>
          <div className="ligne-boutons">
            <button className="bouton" onClick={() => setJet(true)}>
              J'ai lancé le dé
            </button>
            <button className="bouton principal" onClick={() => valider('fixe')}>
              Valider (fixe)
            </button>
          </div>
          {etape > 0 && (
            <button className="bouton discret large" onClick={() => setEtape(etape - 1)}>
              Retour
            </button>
          )}
        </>
      )}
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

/** Attaque saisie à la main, ou réglage des mains nues. */
function FeuilleAttaque({
  attaque,
  titre,
  nomFixe,
  onValider,
  onRetirer,
  onFermer,
}: {
  attaque: AttaqueLibre
  titre: string
  nomFixe?: boolean
  onValider: (a: AttaqueLibre) => void
  onRetirer?: () => void
  onFermer: () => void
}) {
  const [a, setA] = useState(attaque)
  return (
    <Feuille titre={titre} onFermer={onFermer}>
      {!nomFixe && <Champ titre="Nom" valeur={a.nom} onChange={(nom) => setA({ ...a, nom })} placeholder="Lance (à deux mains)" />}
      <div className="deux-colonnes">
        <Champ titre="Bonus d'attaque" valeur={a.toucher} onChange={(toucher) => setA({ ...a, toucher })} placeholder="+5" />
        <Champ titre="Dégâts et type" valeur={a.degats} onChange={(degats) => setA({ ...a, degats })} placeholder="1d8+3 perforants" />
      </div>
      {!nomFixe && <Champ titre="Notes" valeur={a.note} onChange={(note) => setA({ ...a, note })} placeholder="Portée 6/18 m…" />}
      <div className="ligne-boutons">
        {onRetirer && (
          <button
            className="bouton"
            onClick={() => {
              onRetirer()
              onFermer()
            }}
          >
            {nomFixe ? 'Revenir au calcul' : 'Retirer'}
          </button>
        )}
        <button
          className="bouton principal"
          disabled={!a.nom.trim()}
          onClick={() => {
            onValider({ ...a, nom: a.nom.trim() })
            onFermer()
          }}
        >
          Enregistrer
        </button>
      </div>
    </Feuille>
  )
}

const GROUPES_LIBRES: Record<AptitudeLibre['groupe'], string> = { classe: 'Aptitudes de classe', espece: "Traits d'espèce", don: 'Dons' }

function FeuilleAptitude({ aptitude, onValider, onRetirer, onFermer }: { aptitude: AptitudeLibre; onValider: (a: AptitudeLibre) => void; onRetirer?: () => void; onFermer: () => void }) {
  const [a, setA] = useState(aptitude)
  return (
    <Feuille titre={onRetirer ? a.nom || 'Aptitude' : `Ajouter : ${GROUPES_LIBRES[a.groupe]}`} onFermer={onFermer}>
      <Champ titre="Nom" valeur={a.nom} onChange={(nom) => setA({ ...a, nom })} />
      <Champ titre="Ce qu'elle fait" valeur={a.texte} onChange={(texte) => setA({ ...a, texte })} lignes={5} />
      <div className="ligne-boutons">
        {onRetirer && (
          <button
            className="bouton"
            onClick={() => {
              onRetirer()
              onFermer()
            }}
          >
            Retirer
          </button>
        )}
        <button
          className="bouton principal"
          disabled={!a.nom.trim()}
          onClick={() => {
            onValider({ ...a, nom: a.nom.trim() })
            onFermer()
          }}
        >
          Enregistrer
        </button>
      </div>
    </Feuille>
  )
}

export function Perso({ p, dispatch, onPersonnages }: Props) {
  const [feuille, setFeuille] = useState<'repos' | 'niveau' | 'fiche' | 'choix' | 'nouveautes' | null>(null)
  const [regle, setRegle] = useState<(Affichable & { cle?: string }) | null>(null)
  const [valeur, setValeur] = useState<ConfigValeur | null>(null)
  const [competenceEditee, setCompetenceEditee] = useState<string | null>(null)
  const [jsEdite, setJsEdite] = useState<IdCarac | null>(null)
  const [attaque, setAttaque] = useState<{ a: AttaqueLibre; nouvelle: boolean } | null>(null)
  const [mainsNuesEditees, setMainsNuesEditees] = useState(false)
  const [aptitude, setAptitude] = useState<{ a: AptitudeLibre; nouvelle: boolean } | null>(null)

  const f: Fiche = p.fiche ?? {}
  const fixer = (fiche: Partial<Record<keyof Fiche, unknown>>) => dispatch({ type: 'fiche', fiche })
  /** Le personnage sans une valeur fixée : pour montrer le calcul de l'app. */
  const sans = (cle: keyof Fiche): Personnage => ({ ...p, fiche: { ...p.fiche, [cle]: undefined } })
  const editerNombre = (titre: string, cle: keyof Fiche, calcul: number, format: (n: number) => string = String, aide?: string, lire: (v: string) => number = entier) =>
    setValeur({
      titre,
      calcul: format(calcul),
      fixe: typeof f[cle] === 'number' ? format(f[cle] as number) : undefined,
      type: 'entier',
      aide,
      onValider: (v) => fixer({ [cle]: v === undefined ? undefined : lire(v) }),
    })
  const editerTexte = (titre: string, calcul: string, fixe: string | undefined, onValider: (v: string | undefined) => void, aide?: string) =>
    setValeur({ titre, calcul, fixe, type: 'texte', aide, onValider })
  const editerRessource = (id: string, nom: string) => {
    const calcul = ressources(sans('ressources')).find((r) => r.id === id)?.valeurMax ?? 0
    const fixe = f.ressources?.[id]
    setValeur({
      titre: `${nom} : maximum`,
      calcul: String(calcul),
      fixe: fixe === undefined ? undefined : String(fixe),
      type: 'entier',
      onValider: (v) => {
        const r = { ...f.ressources }
        if (v === undefined) delete r[id]
        else r[id] = Math.max(0, entier(v))
        fixer({ ressources: Object.keys(r).length ? r : undefined })
      },
    })
  }
  const editerCarac = (id: IdCarac) =>
    setValeur({
      titre: nomCarac(id),
      calcul: String(valeurCarac({ ...p, fiche: { ...p.fiche, caracs: undefined } }, id)),
      fixe: f.caracs?.[id] === undefined ? undefined : String(f.caracs[id]),
      type: 'entier',
      aide: 'Valeur de la caractéristique ; le modificateur suit.',
      onValider: (v) => {
        const caracs: Partial<Record<IdCarac, number>> = { ...f.caracs }
        if (v === undefined) delete caracs[id]
        else caracs[id] = Math.max(1, Math.min(30, entier(v)))
        fixer({ caracs: Object.keys(caracs).length ? caracs : undefined })
      },
    })

  const classe = classeDe(p)
  const sc = sousClasseDe(p)
  const espece = regles.especes[p.espece]
  const historique = regles.historiques[p.historique]
  const res = ressources(p).filter((r) => r.valeurMax > 0)
  const principale = ressourcePrincipale(p)
  const maitrisees = competencesMaitrisees(p)
  const exp = expertises(p)
  const attente = choixEnAttente(p)
  const nv = nouveautesDe(p, dispatch)
  const ancienne = useParametres().fiche === '2014'
  const sourcesParId = new Map(sources(p).map((s) => [s.regle.id + '|' + s.regle.nom, s]))
  const traits = traitsEtAptitudes(p)
  const groupes: { groupe: AptitudeLibre['groupe']; liste: typeof traits }[] = [
    { groupe: 'classe', liste: traits.filter((r) => r.origine === 'classe' || r.origine === 'sous-classe' || (r.origine === 'choix' && !regles.dons[r.id])) },
    { groupe: 'espece', liste: traits.filter((r) => r.origine === 'espece') },
    { groupe: 'don', liste: traits.filter((r) => r.origine === 'historique' || (r.origine === 'choix' && !!regles.dons[r.id])) },
  ]
  const fx = (cle: keyof Fiche) => (f[cle] !== undefined ? 'fixe' : '')
  const desRestants = p.niveau - p.desDeVieDepenses

  const blocCarac = (id: IdCarac) => (
    <div key={id} className="bloc-carac" data-carac={id}>
      <span className="titre-carac">{nomCarac(id)}</span>
      <button className="medaillon" onClick={() => editerCarac(id)} aria-label={`${nomCarac(id)} : ${valeurCarac(p, id)}, modifier`}>
        <strong>{formatMod(mod(p, id))}</strong>
        <span className="valeur">{valeurCarac(p, id)}</span>
      </button>
      <ul className="lignes-carac">
        <li className={`ligne-js ${maitriseSauvegarde(p, id) ? 'maitrise' : ''}`}>
          <button onClick={() => setJsEdite(id)}>
            <i className="rond" aria-hidden="true" />
            <b>{formatMod(sauvegarde(p, id))}</b>
            <span>Sauvegarde</span>
          </button>
        </li>
        {regles.competences.liste
          .filter((c) => c.carac === id)
          .map((c) => (
            <li key={c.id} className={`${maitrisees.includes(c.id) ? 'maitrise' : ''} ${exp.includes(c.id) ? 'expertise' : ''}`}>
              <button onClick={() => setCompetenceEditee(c.id)}>
                <i className="rond" aria-hidden="true" />
                <b>{formatMod(competence(p, c.id))}</b>
                <span>{c.nom}</span>
              </button>
            </li>
          ))}
      </ul>
    </div>
  )

  return (
    <main className="ecran fiche-perso en-colonnes">
      {/* Tablette : cartouche et chiffres à gauche, caractéristiques à droite, le reste dessous à gauche. */}
      <div className="zone-haut">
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

      {nv.liste.length > 0 && (
        <button className="bandeau-nouveautes" onClick={() => setFeuille('nouveautes')}>
          <Bulle enLigne />
          <span>
            <strong>Niveau {p.nouveautes!.niveau}</strong> · {nv.liste.length} nouveauté{nv.liste.length > 1 ? 's' : ''} à repérer
          </span>
          <span className="page">Voir</span>
        </button>
      )}

      {attente.length > 0 && (
        <button className="alerte avec-bulle" onClick={() => (nv.vu('choix'), setFeuille('choix'))}>
          <Bulle visible={nv.a('choix')} />
          {attente.length} choix à faire <span className="page">{attente[0].choix.nom}</span>
        </button>
      )}

      <PointsDeVie p={p} dispatch={dispatch} nouveau={nv.a('pv')} onVu={() => nv.vu('pv')} />

      <section className="tuiles">
        <button className={`tuile tuile-ca avec-bulle ${fx('ca')}`} onClick={() => (nv.vu('ca'), editerNombre("Classe d'armure", 'ca', classeArmureCalculee(p), String, "Une valeur fixée ne suit plus l'armure ni le bouclier équipés."))}>
          <Bulle visible={nv.a('ca')} />
          <span className="etiquette">Classe d'armure</span>
          <span className="chiffre">{classeArmure(p)}</span>
        </button>
        {principale ? (
          <div className="tuile avec-bulle" onClickCapture={() => nv.vu(`res:${principale.id}`)}>
            <Bulle visible={nv.a(`res:${principale.id}`)} />
            <button className={`etiquette lien-modif ${f.ressources?.[principale.id] !== undefined ? 'fixe' : ''}`} onClick={() => editerRessource(principale.id, principale.nom)}>
              {principale.nom}
            </button>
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
        <button className={fx('initiative')} onClick={() => editerNombre('Initiative', 'initiative', initiative(sans('initiative')), formatMod)}>
          <span className="etiquette">Initiative</span>
          <strong>{formatMod(initiative(p))}</strong>
        </button>
        <button className={`avec-bulle ${fx('vitesse')}`} onClick={() => (nv.vu('vitesse'), editerNombre('Vitesse (en mètres)', 'vitesse', vitesseCalculee(p), String, undefined, decimal))}>
          <Bulle visible={nv.a('vitesse')} />
          <span className="etiquette">Vitesse</span>
          <strong>{metres(vitesse(p))}</strong>
        </button>
        <button className={fx('taille')} onClick={() => editerTexte('Catégorie de taille', espece?.taille ?? '', f.taille, (v) => fixer({ taille: v }), 'P = petite, M = moyenne, G = grande.')}>
          <span className="etiquette">Taille</span>
          <strong>{f.taille ?? espece?.taille}</strong>
        </button>
        <button className={fx('perceptionPassive')} onClick={() => editerNombre('Perception passive', 'perceptionPassive', perceptionPassive(sans('perceptionPassive')))}>
          <span className="etiquette">Perc. passive</span>
          <strong>{perceptionPassive(p)}</strong>
        </button>
      </section>

      </div>
      <div className="zone-cote">
      {ancienne ? (
        <section className="grille-ancienne" aria-label="Caractéristiques, jets de sauvegarde et compétences">
          <div className="colonne-scores">
            {CARACS.map((id) => (
              <button key={id} className="bloc-carac score-ancien" data-carac={id} onClick={() => editerCarac(id)} aria-label={`${nomCarac(id)} : ${valeurCarac(p, id)}, modifier`}>
                <span className="titre-carac">{nomCarac(id)}</span>
                <strong>{formatMod(mod(p, id))}</strong>
                <span className="valeur-ovale">{valeurCarac(p, id)}</span>
              </button>
            ))}
          </div>
          <div className="colonne-listes">
            <button className={`bloc-carac ligne-ancienne ${p.inspiration ? 'active' : ''}`} aria-pressed={p.inspiration} onClick={() => dispatch({ type: 'inspiration' })}>
              <span className="case-ancienne">{p.inspiration ? '✓' : ''}</span>
              <span className="titre-carac">Inspiration</span>
            </button>
            <button className={`bloc-carac ligne-ancienne avec-bulle ${fx('bm')}`} onClick={() => (nv.vu('bm'), editerNombre('Bonus de maîtrise', 'bm', bonusMaitrise(p.niveau), formatMod, 'Une valeur fixée ne suit plus le niveau.'))}>
              <Bulle visible={nv.a('bm')} />
              <span className="case-ancienne ronde">{formatMod(bmDe(p))}</span>
              <span className="titre-carac">Bonus de maîtrise</span>
            </button>
            <div className="bloc-carac liste-ancienne">
              <ul className="lignes-carac">
                {CARACS.map((id) => (
                  <li key={id} className={maitriseSauvegarde(p, id) ? 'maitrise' : ''}>
                    <button onClick={() => setJsEdite(id)}>
                      <i className="rond" aria-hidden="true" />
                      <b>{formatMod(sauvegarde(p, id))}</b>
                      <span>{nomCarac(id)}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <span className="titre-carac titre-bas">Jets de sauvegarde</span>
            </div>
            <div className="bloc-carac liste-ancienne">
              <ul className="lignes-carac">
                {[...regles.competences.liste]
                  .sort((x, y) => x.nom.localeCompare(y.nom, 'fr'))
                  .map((c) => (
                    <li key={c.id} className={`${maitrisees.includes(c.id) ? 'maitrise' : ''} ${exp.includes(c.id) ? 'expertise' : ''}`}>
                      <button onClick={() => setCompetenceEditee(c.id)}>
                        <i className="rond" aria-hidden="true" />
                        <b>{formatMod(competence(p, c.id))}</b>
                        <span>
                          {c.nom} <small>({abrevCarac(c.carac)})</small>
                        </span>
                      </button>
                    </li>
                  ))}
              </ul>
              <span className="titre-carac titre-bas">Compétences</span>
            </div>
          </div>
        </section>
      ) : (
        <section className="grille-caracs" aria-label="Caractéristiques, jets de sauvegarde et compétences">
          <div className="colonne-caracs">
            <button className={`bloc-carac bloc-maitrise avec-bulle ${fx('bm')}`} onClick={() => (nv.vu('bm'), editerNombre('Bonus de maîtrise', 'bm', bonusMaitrise(p.niveau), formatMod, 'Une valeur fixée ne suit plus le niveau.'))}>
              <Bulle visible={nv.a('bm')} />
              <span className="titre-carac">Bonus de maîtrise</span>
              <strong className="maitrise-valeur">{formatMod(bmDe(p))}</strong>
            </button>
            {(['for', 'dex', 'con'] as IdCarac[]).map(blocCarac)}
            <button className={`bloc-carac bloc-inspiration ${p.inspiration ? 'active' : ''}`} aria-pressed={p.inspiration} onClick={() => dispatch({ type: 'inspiration' })}>
              <span className="titre-carac">Inspiration héroïque</span>
              <Icone nom="inspiration" taille={34} />
              <span className="note">{p.inspiration ? 'à dépenser' : 'touche si le MD t’en donne'}</span>
            </button>
          </div>
          <div className="colonne-caracs">{(['int', 'sag', 'cha'] as IdCarac[]).map(blocCarac)}</div>
        </section>
      )}
      </div>
      <div className="zone-bas">

      <details className="depliant" onToggle={(e) => e.currentTarget.open && nv.vu('mains-nues')}>
        <summary>
          Armes et attaques <Bulle visible={nv.a('mains-nues')} enLigne />
        </summary>
        <div className="recit">
          <Armes p={p} />
        </div>
        <ul className="liste regles">
          <LigneRegle
            titre={<span className={fx('mainsNues')}>Mains nues</span>}
            sous={`${formatMod(mainsNues(p).toucher)} · ${mainsNues(p).degats}`}
            droite={<span className="page">Modifier</span>}
            onClick={() => setMainsNuesEditees(true)}
          />
          {(p.attaquesLibres ?? []).map((a) => (
            <LigneRegle key={a.id} titre={a.nom} sous={[`${a.toucher} · ${a.degats}`, a.note].filter((x) => x.trim()).join(' · ')} droite={<span className="page">Modifier</span>} onClick={() => setAttaque({ a, nouvelle: false })} />
          ))}
        </ul>
        <button className="bouton discret large" onClick={() => setAttaque({ a: { id: nouvelId(), nom: '', toucher: '', degats: '', note: '' }, nouvelle: true })}>
          + Ajouter une attaque
        </button>
      </details>

      {(res.length > 0 || principale) && (
        <details className="depliant" onToggle={(e) => e.currentTarget.open && nv.vu('res:')}>
          <summary>
            Ressources et dés de vie <Bulle visible={nv.a('res:')} enLigne />
          </summary>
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
                onInfo={() => editerRessource(r.id, r.nom)}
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

      {groupes.map((g) => {
        const libres = (p.aptitudesLibres ?? []).filter((a) => a.groupe === g.groupe)
        return (
          <details key={g.groupe} className="depliant">
            <summary>
              {GROUPES_LIBRES[g.groupe]} <Bulle visible={g.liste.some((r) => nv.a(`apt:${r.id}`))} enLigne />
            </summary>
            <ul className="liste regles">
              {g.liste.map((r) => (
                <LigneRegle
                  key={`${r.id}|${r.nom}`}
                  titre={
                    <>
                      {r.nom}
                      {nv.a(`apt:${r.id}`) && <small className="nouveau"> nouveau</small>}
                    </>
                  }
                  sous={r.resume}
                  page={r.page}
                  onClick={() => (nv.vu(`apt:${r.id}`), setRegle({ ...r, cle: sourcesParId.get(r.id + '|' + r.nom)?.cle }))}
                />
              ))}
              {libres.map((a) => (
                <LigneRegle key={a.id} titre={a.nom} sous={a.texte} droite={<span className="page">Modifier</span>} onClick={() => setAptitude({ a, nouvelle: false })} />
              ))}
            </ul>
            <button className="bouton discret large" onClick={() => setAptitude({ a: { id: nouvelId(), nom: '', texte: '', groupe: g.groupe }, nouvelle: true })}>
              + Ajouter
            </button>
          </details>
        )
      })}

      <details className="depliant">
        <summary>Formations et maîtrises</summary>
        <ul className="liste">
          {(
            [
              ['armures', 'Armures', classe.maitrises.armures.length ? classe.maitrises.armures.join(', ') : 'Aucune'],
              ['armes', 'Armes', classe.maitrises.armes],
              ['outils', 'Outils', [historique?.outils, classe.maitrises.outils].filter(Boolean).join(' ; ')],
            ] as const
          ).map(([cle, nom, calcul]) => (
            <li key={cle} className="ligne-modif">
              <button
                className={f.formations?.[cle] !== undefined ? 'fixe' : ''}
                onClick={() =>
                  editerTexte(nom, calcul, f.formations?.[cle], (v) => {
                    const fo = { ...f.formations, [cle]: v }
                    if (v === undefined) delete fo[cle]
                    fixer({ formations: Object.keys(fo).length ? fo : undefined })
                  })
                }
              >
                <span>{nom}</span>
                <strong>{f.formations?.[cle] ?? calcul}</strong>
              </button>
            </li>
          ))}
        </ul>
      </details>

      <details className="depliant">
        <summary>Défenses, sens et langues</summary>
        <ul className="liste">
          <li className="ligne-modif">
            <button
              className={fx('resistances')}
              onClick={() =>
                editerTexte('Résistances', resistances(sans('resistances')).join(', '), f.resistances?.join(', '), (v) =>
                  fixer({ resistances: v === undefined ? undefined : v.split(',').map((x) => x.trim()).filter(Boolean) }), 'Séparées par des virgules (poison, feu…).')
              }
            >
              <span>Résistances</span>
              <strong>{resistances(p).join(', ') || '—'}</strong>
            </button>
          </li>
          <li className="ligne-modif">
            <button className={fx('visionNoir')} onClick={() => editerNombre('Vision dans le noir (en mètres)', 'visionNoir', visionNoir(sans('visionNoir')), String, '0 = aucune.', decimal)}>
              <span>Vision dans le noir</span>
              <strong>{visionNoir(p) ? metres(visionNoir(p)) : '—'}</strong>
            </button>
          </li>
          <li>
            <span>Langues</span>
            <strong>{languesConnues(p).join(', ')}</strong>
          </li>
        </ul>
        {regles.langues && (
          <fieldset className="bloc">
            <legend>Langues connues en plus du Commun (à la création : 2, p. {regles.langues.page})</legend>
            <ChoixLangues valeurs={p.langues} rares onChange={(langues) => dispatch({ type: 'langues', langues })} />
          </fieldset>
        )}
      </details>

      <RecitFiche p={p} dispatch={dispatch} />

      <button className="bouton discret large" onClick={() => setFeuille('fiche')}>
        Modifier la fiche
      </button>
      </div>

      {valeur && <FeuilleValeur c={valeur} onFermer={() => setValeur(null)} />}
      {jsEdite && (
        <FeuilleOptions
          titre={`Jet de sauvegarde : ${nomCarac(jsEdite)}`}
          valeur={maitriseSauvegarde(p, jsEdite) ? 'oui' : 'non'}
          options={[
            { id: 'non', nom: 'Non maîtrisé', sous: `${formatMod(mod(p, jsEdite))} (modificateur seul)` },
            { id: 'oui', nom: 'Maîtrisé', sous: `${formatMod(mod(p, jsEdite) + bmDe(p))} (+ bonus de maîtrise)` },
          ]}
          onChoix={(v) => {
            const actuelles = (['for', 'dex', 'con', 'int', 'sag', 'cha'] as IdCarac[]).filter((c) => maitriseSauvegarde(p, c))
            fixer({ sauvegardes: v === 'oui' ? [...new Set([...actuelles, jsEdite])] : actuelles.filter((c) => c !== jsEdite) })
          }}
          onFermer={() => setJsEdite(null)}
        />
      )}
      {competenceEditee &&
        (() => {
          const c = regles.competences.liste.find((x) => x.id === competenceEditee)!
          const m = mod(p, c.carac)
          const bm = bmDe(p)
          return (
            <FeuilleOptions
              titre={`${c.nom} (${nomCarac(c.carac)})`}
              valeur={exp.includes(c.id) ? 'expertise' : maitrisees.includes(c.id) ? 'maitrise' : 'aucune'}
              options={[
                { id: 'aucune', nom: 'Non maîtrisée', sous: formatMod(m) },
                { id: 'maitrise', nom: 'Maîtrise', sous: formatMod(m + bm) },
                { id: 'expertise', nom: 'Expertise', sous: formatMod(m + 2 * bm) },
              ]}
              onChoix={(v) => {
                const sansElle = maitrisees.filter((x) => x !== c.id)
                fixer({
                  competences: v === 'aucune' ? sansElle : [...sansElle, c.id],
                  expertises: v === 'expertise' ? [...new Set([...exp, c.id])] : exp.filter((x) => x !== c.id),
                })
              }}
              onFermer={() => setCompetenceEditee(null)}
            >
              {c.usage && <p className="aide">{c.usage}</p>}
            </FeuilleOptions>
          )
        })()}
      {mainsNuesEditees && (
        <FeuilleAttaque
          titre="Attaque à mains nues"
          nomFixe
          attaque={{ id: 'mains-nues', nom: 'Mains nues', toucher: formatMod(mainsNues(p).toucher), degats: mainsNues(p).degats, note: '' }}
          onValider={(a) => fixer({ mainsNues: { toucher: entier(a.toucher.trim() || '0'), degats: a.degats.trim() } })}
          onRetirer={f.mainsNues ? () => fixer({ mainsNues: undefined }) : undefined}
          onFermer={() => setMainsNuesEditees(false)}
        />
      )}
      {attaque && (
        <FeuilleAttaque
          titre={attaque.nouvelle ? 'Ajouter une attaque' : attaque.a.nom}
          attaque={attaque.a}
          onValider={(a) => dispatch({ type: 'attaqueLibre', attaque: a })}
          onRetirer={attaque.nouvelle ? undefined : () => dispatch({ type: 'retirerAttaqueLibre', id: attaque.a.id })}
          onFermer={() => setAttaque(null)}
        />
      )}
      {aptitude && (
        <FeuilleAptitude
          aptitude={aptitude.a}
          onValider={(a) => dispatch({ type: 'aptitudeLibre', aptitude: a })}
          onRetirer={aptitude.nouvelle ? undefined : () => dispatch({ type: 'retirerAptitudeLibre', id: aptitude.a.id })}
          onFermer={() => setAptitude(null)}
        />
      )}
      {feuille === 'repos' && <FeuilleRepos p={p} dispatch={dispatch} onFermer={() => setFeuille(null)} />}
      {feuille === 'nouveautes' && <FeuilleNouveautes p={p} dispatch={dispatch} onFermer={() => setFeuille(null)} />}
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
