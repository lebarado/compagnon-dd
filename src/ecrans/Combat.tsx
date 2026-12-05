import { useState, type Dispatch, type ReactNode } from 'react'
import { regles } from '../regles/pack'
import { armeDe, attaqueArme, calculer, classeArmure, emplacements, mainsNues, formatMod, initiative, ressourcePrincipale, ressourceRestante, ressources, texte, vitesse } from '../regles/calculs'
import { abordable, contraintes, couts, etatsActifs, libelle, optionsPour, regleOption, sortsLancables, type TempsSort } from '../regles/options'
import { metres } from '../regles/noms'
import type { OptionCombat, Sort } from '../regles/types'
import { nouvelId, sessionCourante, type Action, type Personnage } from '../etat/personnage'
import type { Demande, Ennemi, SanteEnnemi } from '../etat/combat'
import { ChoixDe, Feuille, FeuilleRegle, type Affichable } from '../composants/Feuille'
import { FeuilleSort } from './Sorts'
import { PointsDeVie } from '../composants/PointsDeVie'
import { Icone, type NomIcone } from '../composants/Icone'
import { IconeStyle } from '../composants/StylesSorts'

interface Props {
  p: Personnage
  dispatch: Dispatch<Action>
}

interface DemandeDe {
  titre: string
  nombre: number
  faces: number
  aide?: string
  onResultat: (n: number) => void
}

/** « 1 point de Credo », « 2 emplacements niv. 3 » : le coût en toutes lettres, accordé. */
function libelleCout(p: Personnage, c: { ressource: string; nombre: number }) {
  if (c.ressource.startsWith('sort-')) return `${c.nombre} emplacement${c.nombre > 1 ? 's' : ''} niv. ${c.ressource.slice(5)}`
  const nom = ressources(p).find((r) => r.id === c.ressource)?.nom ?? c.ressource
  return `${c.nombre} ${nom.replace(/^Points? /i, c.nombre > 1 ? 'points ' : 'point ').replace(/^Utilisations? /i, c.nombre > 1 ? 'utilisations ' : 'utilisation ')}`
}

function Badge({ o }: { o: { cout?: { ressource: string; nombre: number } } }) {
  if (!o.cout) return null
  const nom = o.cout.ressource.startsWith('sort-') ? `niv. ${o.cout.ressource.slice(5)}` : o.cout.ressource === 'credo' ? 'Credo' : ''
  return (
    <span className="badge">
      {o.cout.nombre}
      {nom ? ` ${nom}` : ''}
    </span>
  )
}

/** Armes équipées (Sac) avec bonus d'attaque et dégâts, puis mains nues (p. 362). */
export function Armes({ p }: { p: Personnage }) {
  const armes = p.inventaire.flatMap((o) => {
    const a = o.equipe ? armeDe(o.ref) : undefined
    return a ? [{ uid: o.uid, nom: o.nom, ...attaqueArme(p, a) }] : []
  })
  const mn = mainsNues(p)
  return (
    <span className="armes">
      {armes.map((a) => (
        <span key={a.uid}>
          {a.nom}
          <b>
            {formatMod(a.toucher)} · {a.degats}
          </b>
        </span>
      ))}
      <span>
        Mains nues
        <b>
          {formatMod(mn.toucher)} · {mn.degats}
        </b>
      </span>
      {(p.attaquesLibres ?? []).map((a) => (
        <span key={a.id}>
          {a.nom}
          <b>
            {a.toucher} · {a.degats}
          </b>
        </span>
      ))}
      {armes.length === 0 && !p.attaquesLibres?.length && <span>Équipe une arme dans le Sac pour la voir ici.</span>}
    </span>
  )
}

const SANTE: { id: SanteEnnemi; nom: string }[] = [
  { id: 'forme', nom: 'En forme' },
  { id: 'affaibli', nom: 'Affaibli' },
  { id: 'tres-faible', nom: 'Très faible' },
  { id: 'vaincu', nom: 'Vaincu' },
]

/** Ennemis : un nom et leur état apparent. Ajoutés, ils s'inscrivent aussi dans la session en cours du Carnet. */
function Ennemis({ p, dispatch }: { p: Personnage; dispatch: Dispatch<Action> }) {
  const ennemis = p.combat.ennemis ?? []
  const [ajout, setAjout] = useState(false)
  const [edition, setEdition] = useState<Ennemi | null>(null)
  const [nom, setNom] = useState('')
  const [nombre, setNombre] = useState(1)
  const suivant = (s: SanteEnnemi) => SANTE[(SANTE.findIndex((x) => x.id === s) + 1) % SANTE.length].id
  const ajouter = (base: string, n: number) => {
    const deja = ennemis.filter((e) => e.nom === base || e.nom.startsWith(`${base} `)).length
    for (let i = 1; i <= n; i++) {
      const num = deja + i
      dispatch({ type: 'ennemi', ennemi: { id: nouvelId(), nom: n > 1 || deja > 0 ? `${base} ${num}` : base, sante: 'forme' } })
    }
    dispatch({ type: 'rencontre', nom: base, nombre: n })
  }
  // Ennemis déjà rencontrés dans la session : un appui pour les remettre.
  const connus = (sessionCourante(p)?.rencontres ?? []).map((r) => r.nom)
  const session = sessionCourante(p)
  const restants = ennemis.filter((e) => e.sante !== 'vaincu').length
  return (
    <section className="case">
      <header className="case-tete">
        <h2>
          <Icone nom="ennemis" taille={22} className="accent" />
          Ennemis {ennemis.length > 0 && <span className="note">{restants} debout</span>}
        </h2>
        <button className="bouton discret petit" onClick={() => setAjout(true)}>
          + Ajouter
        </button>
      </header>
      {ennemis.length === 0 ? (
        <p className="aide case-vide">Ajoute les ennemis : ils s'inscrivent aussi dans ta note de session.</p>
      ) : (
        <>
          <ul className="ennemis">
            {ennemis.map((e) => (
              <li key={e.id} className={e.sante === 'vaincu' ? 'vaincu' : ''}>
                <button className="ennemi-nom" onClick={() => setEdition(e)}>
                  <strong>{e.nom}</strong>
                  {e.note && <small>{e.note}</small>}
                </button>
                <button className={`sante-ennemi ${e.sante}`} aria-label={`${e.nom} : ${SANTE.find((x) => x.id === e.sante)!.nom}. Toucher pour changer`} onClick={() => dispatch({ type: 'ennemi', ennemi: { ...e, sante: suivant(e.sante) } })}>
                  <span className="jauge-ennemi" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  {SANTE.find((x) => x.id === e.sante)!.nom}
                </button>
              </li>
            ))}
          </ul>
          <div className="case-pied">
            {session && <small className="aide">Noté dans « {session.titre} »</small>}
            <button className="bouton discret petit" onClick={() => dispatch({ type: 'finCombat' })}>
              Fin du combat
            </button>
          </div>
        </>
      )}
      {ajout && (
        <Feuille titre="Ajouter des ennemis" onFermer={() => setAjout(false)}>
          <input className="champ" placeholder="Nom (Gobelin, Loup…)" value={nom} autoFocus onChange={(ev) => setNom(ev.target.value)} />
          {connus.length > 0 && !nom.trim() && (
            <div className="puces">
              {connus.map((c) => (
                <button key={c} className="puce" onClick={() => setNom(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
          <span className="etiquette">Combien ?</span>
          <div className="puces">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <button key={n} className={`puce ${nombre === n ? 'choisi' : ''}`} onClick={() => setNombre(n)}>
                {n}
              </button>
            ))}
          </div>
          <button
            className="bouton principal large"
            onClick={() => {
              ajouter(nom.trim() || 'Ennemi', nombre)
              setNom('')
              setNombre(1)
              setAjout(false)
            }}
          >
            Ajouter {nombre > 1 ? `${nombre} ennemis` : "l'ennemi"}
          </button>
        </Feuille>
      )}
      {edition && (
        <Feuille titre={edition.nom} onFermer={() => (dispatch({ type: 'ennemi', ennemi: { ...edition, nom: edition.nom.trim() || 'Ennemi' } }), setEdition(null))}>
          <input className="champ" value={edition.nom} onChange={(ev) => setEdition({ ...edition, nom: ev.target.value })} aria-label="Nom" />
          <div className="puces">
            {SANTE.map((s) => (
              <button key={s.id} className={`puce sante-ennemi ${s.id} ${edition.sante === s.id ? 'choisi' : ''}`} onClick={() => setEdition({ ...edition, sante: s.id })}>
                {s.nom}
              </button>
            ))}
          </div>
          <input className="champ" placeholder="Note : CA devinée, résiste au feu…" value={edition.note ?? ''} onChange={(ev) => setEdition({ ...edition, note: ev.target.value })} />
          <p className="aide">La note rejoint la session en cours à la fin du combat.</p>
          <div className="ligne-boutons">
            <button className="bouton" onClick={() => (dispatch({ type: 'retirerEnnemi', id: edition.id }), setEdition(null))}>
              Retirer
            </button>
            <button className="bouton principal" onClick={() => (dispatch({ type: 'ennemi', ennemi: { ...edition, nom: edition.nom.trim() || 'Ennemi' } }), setEdition(null))}>
              OK
            </button>
          </div>
        </Feuille>
      )}
    </section>
  )
}

/** Regroupe les variantes d'une même aptitude (Patience défensive gratuite ou à 1 Credo). */
function grouper(options: OptionCombat[]): OptionCombat[][] {
  const groupes = new Map<string, OptionCombat[]>()
  for (const o of options) groupes.set(o.nom, [...(groupes.get(o.nom) ?? []), o])
  return [...groupes.values()]
}

/** Un bloc repliable du tour : titre, nombre d'options, contenu. */
function Partie({ titre, icone, nombre, ouvert, children }: { titre: string; icone: NomIcone; nombre?: number; ouvert?: boolean; children: ReactNode }) {
  return (
    <details className="depliant partie-tour" open={ouvert}>
      <summary>
        <Icone nom={icone} taille={22} className="accent" /> {titre}
        {nombre !== undefined && <span className="note">{nombre}</span>}
      </summary>
      <div className="depliant-corps">{children}</div>
    </details>
  )
}

/**
 * Combat : une fiche de référence, sans suivi du tour. On y voit ce que je peux faire
 * (action, action Bonus, réaction…), mes chiffres essentiels et les ennemis.
 * Toucher une option ouvre sa règle ; si elle coûte une ressource, on peut la dépenser de là.
 */
export function Combat({ p, dispatch }: Props) {
  const [sort, setSort] = useState<Sort | null>(null)
  const [option, setOption] = useState<OptionCombat | null>(null)
  const [regle, setRegle] = useState<Affichable | null>(null)
  const [de, setDe] = useState<DemandeDe | null>(null)
  const [feuille, setFeuille] = useState<'etats' | TempsSort | null>(null)
  const [etatOuvert, setEtatOuvert] = useState<string | null>(null)

  const k = contraintes(p)
  const principale = ressourcePrincipale(p)

  /** Dépense ce que coûte l'option (ressource, soins, pv temporaires), sans suivre le tour. */
  const utiliser = (o: OptionCombat) => {
    const demande: Demande = { id: o.id, nom: o.nom, couts: couts(o), restaure: o.restaure }
    if (o.pvTemp) demande.pvTemp = calculer(p, o.pvTemp)
    if (o.jet) {
      const des = texte(p, o.jet.des)
      const m = /^(\d+)d(\d+)$/.exec(des)
      if (m) {
        const bonus = o.jet.bonus ? calculer(p, o.jet.bonus) : 0
        setDe({
          titre: o.nom,
          nombre: Number(m[1]),
          faces: Number(m[2]),
          aide: bonus ? `${formatMod(bonus)} ajouté` : undefined,
          onResultat: (n) => {
            const total = o.jet!.applique === 'soins' ? Math.max(1, n + bonus) : n + bonus
            dispatch({ type: 'utiliser', place: 'libre', demande: { ...demande, [o.jet!.applique]: total } })
          },
        })
        return
      }
    }
    dispatch({ type: 'utiliser', place: 'libre', demande })
  }
  /** Ce que l'option fait payer ou rapporte : rien à dépenser = simple règle. */
  const aEffet = (o: OptionCombat) => !!(o.cout || o.jet || o.pvTemp || o.restaure)

  const sous = (o: OptionCombat) => {
    const parts = [o.id === 'attaque' && o.de === '{mainsNues}' ? null : libelle(p, o.de)]
    if (o.cout && !o.cout.ressource.startsWith('sort-') && o.cout.ressource !== 'credo' && o.cout.ressource !== principale?.id) {
      const max = ressources(p).find((r) => r.id === o.cout!.ressource)?.valeurMax
      if (max !== undefined) parts.push(`${ressourceRestante(p, o.cout.ressource)}/${max}`)
    }
    return parts.filter(Boolean).join(' · ')
  }

  const lignes = (options: OptionCombat[]) =>
    grouper(options).map((groupe) =>
      groupe.length === 1 ? (
        <div className="ligne-option" key={groupe[0].id}>
          <button className="option-principale" onClick={() => setOption(groupe[0])}>
            <span className="option-texte">
              <strong>{groupe[0].nom}</strong>
              {sous(groupe[0]) && <small>{sous(groupe[0])}</small>}
              {groupe[0].id === 'attaque' && <Armes p={p} />}
            </span>
            <Badge o={groupe[0]} />
          </button>
        </div>
      ) : (
        <div className="ligne-option groupe" key={groupe[0].nom}>
          <div className="groupe-tete">
            <strong>{groupe[0].nom}</strong>
          </div>
          <div className="pilules">
            {groupe.map((o) => (
              <button key={o.id} className="pilule" onClick={() => setOption(o)}>
                <span>{o.court ?? o.nom}</span>
                {sous(o) && <small>{sous(o)}</small>}
                <Badge o={o} />
              </button>
            ))}
          </div>
        </div>
      ),
    )

  const ligneSort = (temps: TempsSort) =>
    sortsLancables(p, temps).length > 0 && (
      <div className="ligne-option">
        <button className="option-principale" onClick={() => setFeuille(temps)}>
          <span className="option-texte">
            <strong className="avec-icone">
              <Icone nom="sort" taille={18} className="accent" /> Lancer un sort
            </strong>
            <small>{sortsLancables(p, temps).length} sorts</small>
          </span>
        </button>
      </div>
    )

  const actions = optionsPour(p, 'action')
  const bonus = optionsPour(p, 'bonus')
  const reactions = optionsPour(p, 'reaction')
  const touche = optionsPour(p, 'touche')
  const autres = [...optionsPour(p, 'initiative'), ...optionsPour(p, 'debut-de-tour'), ...optionsPour(p, 'fin-de-tour'), ...optionsPour(p, 'declencheur')]
  const actionsCommunes = regles.combat.actions.filter((a) => a.id !== 'attaque')
  const actifs = etatsActifs(p)

  return (
    <main className="ecran en-colonnes">
      {/* Tablette : état du personnage et ennemis à gauche, ce que je peux faire à droite. */}
      <div className="zone-haut">
      <header className="tete-combat">
        <div className="phase">
          <Icone nom="combat" taille={26} className="accent" />
          <span className="phase-texte">
            <strong>Combat</strong>
            <span className="round">Initiative {formatMod(initiative(p))}</span>
          </span>
        </div>
        <button
          className="bouton discret inspiration"
          aria-pressed={p.inspiration}
          aria-label={p.inspiration ? 'Inspiration héroïque : dépenser' : 'Inspiration héroïque : gagner'}
          onClick={() => dispatch({ type: 'inspiration' })}
        >
          <Icone nom="inspiration" taille={24} />
        </button>
      </header>
      <PointsDeVie p={p} dispatch={dispatch} compact />
      <section className="tuiles compactes">
        <div className="tuile">
          <Icone nom="ca" taille={64} className="filigrane" />
          <span className="etiquette">CA</span>
          <span className="chiffre">{classeArmure(p)}</span>
        </div>
        {principale && (
          <div className="tuile">
            <Icone nom="ressource" taille={64} className="filigrane" />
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
        )}
      </section>
      <div className="emplacements-ligne">
        <span className="vitesse-ligne">Vitesse {metres(k.vitesseZero ? 0 : vitesse(p))}</span>
        {emplacements(p).map((e) => (
            <span key={e.id} className={ressourceRestante(p, e.id) ? '' : 'epuise'}>
            {e.id === 'pacte' ? `Pacte niv. ${e.niveau}` : `Niv. ${e.niveau}`} {ressourceRestante(p, e.id)}/{e.max}
          </span>
        ))}
      </div>

      {(p.etats.length > 0 || p.epuisement > 0) && (
        <div className="puces etats-combat">
          {p.etats.map((id) => (
            <button key={id} className="puce alerte-bord" onClick={() => setEtatOuvert(id)}>
              {regles.etats.find((e) => e.id === id)?.nom ?? id}
            </button>
          ))}
          {p.epuisement > 0 && (
            <button className="puce alerte-bord" onClick={() => setEtatOuvert('epuisement')}>
              Épuisement {p.epuisement} (−{2 * p.epuisement} aux d20)
            </button>
          )}
        </div>
      )}
      {k.neutralise && <p className="aide alerte-bord">Neutralisé : ni action, ni action Bonus, ni Réaction (p. 370).</p>}
      {k.aTerre && <p className="aide">À terre : se relever coûte la moitié de ta Vitesse (p. 360).</p>}

      <Ennemis p={p} dispatch={dispatch} />
      </div>

      <div className="zone-cote">
      <h2 className="intertitre">Pendant mon tour</h2>
      <Partie titre="Action" icone="action" ouvert>
        {lignes(actions)}
        {ligneSort('action')}
        <details className="sous-depliant">
          <summary>Actions de tout le monde · {actionsCommunes.length}</summary>
          {actionsCommunes.map((a) => (
            <div className="ligne-option" key={a.id}>
              <button className="option-principale" onClick={() => setRegle(a)}>
                <span className="option-texte">
                  <strong>{a.nom}</strong>
                  <small>{a.resume}</small>
                </span>
              </button>
            </div>
          ))}
        </details>
      </Partie>
      {(bonus.length > 0 || sortsLancables(p, 'bonus').length > 0) && (
        <Partie titre="Action Bonus" icone="bonus" nombre={bonus.length + (sortsLancables(p, 'bonus').length ? 1 : 0)}>
          {lignes(bonus)}
          {ligneSort('bonus')}
        </Partie>
      )}
      {touche.length > 0 && (
        <Partie titre="Quand je touche" icone="touche" nombre={touche.length}>
          {lignes(touche)}
        </Partie>
      )}
      <Partie titre="Réaction" icone="reaction" nombre={reactions.length + (sortsLancables(p, 'reaction').length ? 1 : 0)}>
        {lignes(reactions)}
        {ligneSort('reaction')}
      </Partie>
      {autres.length > 0 && (
        <Partie titre="Au début, à la fin, sur déclencheur" icone="autres" nombre={autres.length}>
          {lignes(autres)}
        </Partie>
      )}
      <button className="bouton discret large" onClick={() => setFeuille('etats')}>
        <Icone nom="etats" taille={20} /> Mes états{p.etats.length ? ` · ${p.etats.length}` : ''}
      </button>
      </div>

      {option && (
        <FeuilleRegle regle={regleOption(p, option)} onFermer={() => setOption(null)}>
          {aEffet(option) && (
            <button
              className="bouton principal large"
              disabled={!abordable(p, option) || k.neutralise}
              onClick={() => {
                utiliser(option)
                setOption(null)
              }}
            >
              {option.cout ? `Utiliser · ${libelleCout(p, option.cout)}` : 'Utiliser'}
            </button>
          )}
          {option.sousChoix?.length ? (
            <ul className="liste-choix">
              {option.sousChoix.map((s) => (
                <li key={s.id}>
                  <button className="choix-principal" disabled={!!s.cout && !abordable(p, s)} onClick={() => (s.cout ? dispatch({ type: 'utiliser', place: 'libre', demande: { id: s.id, nom: s.nom, couts: couts(s) } }) : setRegle({ nom: s.nom, page: s.page, resume: s.resume, info: libelle(p, s.de) ?? undefined }), setOption(null))}>
                    <strong>{s.nom}</strong>
                    <small>
                      {s.de ? `${libelle(p, s.de)} · ` : ''}
                      {s.resume}
                    </small>
                  </button>
                  <Badge o={s} />
                </li>
              ))}
            </ul>
          ) : null}
        </FeuilleRegle>
      )}
      {(feuille === 'action' || feuille === 'bonus' || feuille === 'reaction') && (
        <Feuille titre="Lancer un sort" onFermer={() => setFeuille(null)}>
          <ul className="liste-choix">
            {sortsLancables(p, feuille).map((s) => (
              <li key={s.id}>
                <button
                  className="choix-principal choix-sort"
                  onClick={() => {
                    setSort(s)
                    setFeuille(null)
                  }}
                >
                  <IconeStyle s={s} taille={22} />
                  <span>
                    <strong>{s.nom}</strong>
                    <small>
                      {s.niveau === 0 ? 'Sort mineur' : `Niveau ${s.niveau}`} · {s.portee} · {s.resume}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Feuille>
      )}
      {feuille === 'etats' && (
        <Feuille titre="États" onFermer={() => setFeuille(null)}>
          <ul className="liste-choix">
            {regles.etats
              .filter((e) => e.id !== 'epuisement')
              .map((e) => {
                const choisi = p.etats.includes(e.id)
                return (
                  <li key={e.id} className={choisi ? 'choisi' : actifs.has(e.id) ? 'inclus' : ''}>
                    <button className="choix-principal" aria-pressed={choisi} onClick={() => dispatch({ type: 'etat', id: e.id })}>
                      <strong>{e.nom}</strong>
                      <small>{e.resume}</small>
                    </button>
                    <button className="lien-page" onClick={() => setRegle(e)}>
                      p. {e.page}
                    </button>
                  </li>
                )
              })}
            <li className="compteur">
              <span>
                <strong>Épuisement</strong>
              </span>
              <div className="pas">
                <button className="bouton rond" aria-label="Retirer un niveau d'Épuisement" disabled={p.epuisement === 0} onClick={() => dispatch({ type: 'epuisement', delta: -1 })}>
                  −
                </button>
                <output>{p.epuisement}</output>
                <button className="bouton rond" aria-label="Ajouter un niveau d'Épuisement" disabled={p.epuisement >= 6} onClick={() => dispatch({ type: 'epuisement', delta: 1 })}>
                  +
                </button>
              </div>
            </li>
          </ul>
        </Feuille>
      )}
      {etatOuvert && (
        <FeuilleRegle regle={regles.etats.find((e) => e.id === etatOuvert)!} onFermer={() => setEtatOuvert(null)}>
          {etatOuvert !== 'epuisement' && (
            <button
              className="bouton large"
              onClick={() => {
                dispatch({ type: 'etat', id: etatOuvert })
                setEtatOuvert(null)
              }}
            >
              Retirer cet état
            </button>
          )}
        </FeuilleRegle>
      )}
      {sort && <FeuilleSort p={p} sort={sort} place="libre" dispatch={dispatch} onFermer={() => setSort(null)} />}
      {de && <ChoixDe titre={de.titre} nombre={de.nombre} faces={de.faces} aide={de.aide} onResultat={de.onResultat} onFermer={() => setDe(null)} />}
      {regle && <FeuilleRegle regle={regle} onFermer={() => setRegle(null)} />}
    </main>
  )
}
