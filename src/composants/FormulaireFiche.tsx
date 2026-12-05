import { useState, type ReactNode } from 'react'
import { CARACS, regles } from '../regles/pack'
import { bonusMaitrise, competencesMaitrisees, expertises, formatMod, modificateur, pvMaxCalcule, valeurCarac } from '../regles/calculs'
import { nomCarac, nomCompetence } from '../regles/noms'
import type { IdCarac } from '../regles/types'
import { NIVEAU_MAX, personnageVierge, type Personnage } from '../etat/personnage'
import { FeuilleRegle, type Affichable } from './Feuille'
import { ChoixLangues } from './Langues'

/** Ce que l'on recopie de sa fiche papier. */
export interface ValeursFiche {
  nom: string
  classe: string
  sousClasse: string | null
  niveau: number
  espece: string
  historique: string
  caracs: Record<IdCarac, number>
  pvMax: number | null
  competences: string[]
  expertises: string[]
  langues: string[]
  po: number
}

export function valeursDe(p: Personnage): ValeursFiche {
  return {
    nom: p.nom,
    classe: p.classe,
    sousClasse: p.sousClasse,
    niveau: p.niveau,
    espece: p.espece,
    historique: p.historique,
    caracs: Object.fromEntries(CARACS.map((c) => [c, valeurCarac(p, c)])) as Record<IdCarac, number>,
    pvMax: p.fiche?.pvMax ?? null,
    competences: competencesMaitrisees(p),
    expertises: expertises(p),
    langues: p.langues,
    po: p.pieces.po,
  }
}

export function valeursVides(): ValeursFiche {
  return {
    nom: '',
    classe: '',
    sousClasse: null,
    niveau: 1,
    espece: '',
    historique: '',
    caracs: { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 },
    pvMax: null,
    competences: [],
    expertises: [],
    langues: [],
    po: 0,
  }
}

/** Applique les valeurs recopiées : elles font foi sur les calculs de l'app (caracs, PV max, compétences). */
export function appliquer(p: Personnage, v: ValeursFiche): Personnage {
  const q: Personnage = {
    ...p,
    nom: v.nom.trim(),
    classe: v.classe,
    sousClasse: v.sousClasse,
    niveau: v.niveau,
    espece: v.espece,
    historique: v.historique,
    caracsBase: v.caracs,
    bonusHistorique: {},
    langues: v.langues,
    pieces: { ...p.pieces, po: v.po },
    fiche: { ...p.fiche, caracs: v.caracs, competences: v.competences, expertises: v.expertises, niveau: v.niveau },
  }
  return { ...q, fiche: { ...q.fiche, pvMax: v.pvMax ?? pvMaxCalcule(q) } }
}

export const ficheComplete = (v: ValeursFiche) => !!v.nom.trim() && !!v.classe && !!v.espece && !!v.historique

function Champ({ titre, info, children }: { titre: string; info?: () => void; children: ReactNode }) {
  return (
    <label className="champ-fiche">
      <span className="etiquette">
        {titre}
        {info && (
          <button
            type="button"
            className="info-champ"
            aria-label={`Que fait : ${titre} ?`}
            onClick={(e) => {
              e.preventDefault()
              info()
            }}
          >
            ?
          </button>
        )}
      </span>
      {children}
    </label>
  )
}

/** La fiche à remplir : une page, les valeurs de ta fiche papier, sans étapes ni contraintes. */
export function FormulaireFiche({ v, onChange }: { v: ValeursFiche; onChange: (v: ValeursFiche) => void }) {
  const [detail, setDetail] = useState<Affichable | null>(null)
  const r = regles
  const classe = v.classe ? r.classes[v.classe] : null
  const espece = v.espece ? r.especes[v.espece] : null
  const historique = v.historique ? r.historiques[v.historique] : null
  const set = (x: Partial<ValeursFiche>) => onChange({ ...v, ...x })
  // PV max proposé par l'app, pour comparer avec la fiche papier.
  const pvPropose = classe && espece && historique ? pvMaxCalcule({ ...personnageVierge(), ...appliquer(personnageVierge(), v), fiche: { caracs: v.caracs } }) : null
  const bm = bonusMaitrise(v.niveau)

  const basculerCompetence = (id: string) => {
    // Non maîtrisée → maîtrisée → expertise → non maîtrisée.
    if (v.expertises.includes(id)) set({ expertises: v.expertises.filter((x) => x !== id), competences: v.competences.filter((x) => x !== id) })
    else if (v.competences.includes(id)) set({ expertises: [...v.expertises, id] })
    else set({ competences: [...v.competences, id] })
  }

  return (
    <>
      <section className="bloc fiche-form">
        <Champ titre="Nom">
          <input className="champ" value={v.nom} onChange={(e) => set({ nom: e.target.value })} placeholder="Thorgrim Barbe-de-Fer" autoComplete="off" />
        </Champ>
        <div className="deux-colonnes">
          <Champ
            titre="Classe"
            info={classe ? () => setDetail({ nom: classe.nom, page: classe.page, resume: classe.resume ?? '', detail: classe.aptitudes.filter((a) => a.niveau <= v.niveau).map((a) => `Niv. ${a.niveau} · ${a.nom} : ${a.resume}`) }) : undefined}
          >
            <select className="champ" value={v.classe} onChange={(e) => set({ classe: e.target.value, sousClasse: null })}>
              <option value="">—</option>
              {Object.entries(r.classes).map(([id, c]) => (
                <option key={id} value={id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </Champ>
          <Champ titre="Niveau">
            <select className="champ" value={v.niveau} onChange={(e) => set({ niveau: Number(e.target.value) })}>
              {Array.from({ length: NIVEAU_MAX }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </Champ>
        </div>
        {classe && v.niveau >= classe.niveauSousClasse && (
          <Champ
            titre="Sous-classe"
            info={v.sousClasse ? () => { const sc = classe.sousClasses[v.sousClasse!]; setDetail({ nom: sc.nom, page: sc.page, resume: sc.resume ?? '', detail: sc.aptitudes.map((a) => `Niv. ${a.niveau} · ${a.nom} : ${a.resume}`) }) } : undefined}
          >
            <select className="champ" value={v.sousClasse ?? ''} onChange={(e) => set({ sousClasse: e.target.value || null })}>
              <option value="">—</option>
              {Object.entries(classe.sousClasses).map(([id, sc]) => (
                <option key={id} value={id}>
                  {sc.nom}
                </option>
              ))}
            </select>
          </Champ>
        )}
        <div className="deux-colonnes">
          <Champ titre="Espèce" info={espece ? () => setDetail({ nom: espece.nom, page: espece.page, resume: espece.resume ?? '', detail: espece.traits.map((t) => `${t.nom} : ${t.resume}`) }) : undefined}>
            <select className="champ" value={v.espece} onChange={(e) => set({ espece: e.target.value })}>
              <option value="">—</option>
              {Object.entries(r.especes).map(([id, e]) => (
                <option key={id} value={id}>
                  {e.nom}
                </option>
              ))}
            </select>
          </Champ>
          <Champ
            titre="Historique"
            info={
              historique
                ? () =>
                    setDetail({
                      nom: historique.nom,
                      page: historique.page,
                      resume: `Don ${r.dons[historique.don]?.nom ?? historique.don} · ${historique.competences.map(nomCompetence).join(', ')}`,
                      detail: [`Caractéristiques : ${historique.caracteristiques.map(nomCarac).join(', ')}`, `Don : ${r.dons[historique.don]?.nom} — ${r.dons[historique.don]?.resume}`, `Outil : ${historique.outils}`],
                    })
                : undefined
            }
          >
            <select
              className="champ"
              value={v.historique}
              onChange={(e) => {
                const h = r.historiques[e.target.value]
                // Les compétences de l'historique sont cochées d'office ; tout reste modifiable.
                set({ historique: e.target.value, competences: h ? [...new Set([...v.competences, ...h.competences])] : v.competences })
              }}
            >
              <option value="">—</option>
              {Object.entries(r.historiques).map(([id, h]) => (
                <option key={id} value={id}>
                  {h.nom}
                </option>
              ))}
            </select>
          </Champ>
        </div>
      </section>

      <section className="bloc">
        <span className="etiquette">Caractéristiques (valeurs finales de ta fiche)</span>
        <div className="caracs-saisie">
          {CARACS.map((c) => (
            <label key={c} className={classe?.caracPrincipales.includes(c) ? 'principale' : ''}>
              <span className="etiquette">{nomCarac(c).slice(0, 3)}</span>
              <input
                className="champ"
                type="number"
                inputMode="numeric"
                min={1}
                max={30}
                value={v.caracs[c]}
                onChange={(e) => set({ caracs: { ...v.caracs, [c]: Math.max(1, Math.min(30, Number(e.target.value) || 1)) } })}
                aria-label={nomCarac(c)}
              />
              <strong>{formatMod(modificateur(v.caracs[c]))}</strong>
            </label>
          ))}
        </div>
      </section>

      <section className="bloc">
        <Champ titre="PV maximum">
          <div className="ligne-pv-max">
            <input
              className="champ"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder={pvPropose ? String(pvPropose) : ''}
              value={v.pvMax ?? ''}
              onChange={(e) => set({ pvMax: e.target.value ? Math.max(1, Number(e.target.value)) : null })}
            />
            {pvPropose && <small className="aide">{v.pvMax ? `calcul de l'app : ${pvPropose}` : `vide = ${pvPropose} (calcul de l'app)`}</small>}
          </div>
        </Champ>
      </section>

      <section className="bloc">
        <span className="etiquette">
          Compétences · touche 1× maîtrise (+{bm}), 2× expertise (+{2 * bm})
        </span>
        <div className="puces">
          {r.competences.liste.map((c) => {
            const exp = v.expertises.includes(c.id)
            const m = v.competences.includes(c.id)
            return (
              <button key={c.id} type="button" className={`puce ${m ? 'choisi' : ''} ${exp ? 'expertise' : ''}`} aria-pressed={m} onClick={() => basculerCompetence(c.id)}>
                {exp ? '★ ' : m ? '✓ ' : ''}
                {c.nom}
              </button>
            )
          })}
        </div>
      </section>

      {r.langues && (
        <section className="bloc">
          <span className="etiquette">Langues (en plus du Commun)</span>
          <ChoixLangues valeurs={v.langues} rares onChange={(langues) => set({ langues })} />
        </section>
      )}

      <section className="bloc">
        <Champ titre="Pièces d'or">
          <input className="champ" type="number" inputMode="numeric" min={0} value={v.po} onChange={(e) => set({ po: Math.max(0, Number(e.target.value) || 0) })} />
        </Champ>
      </section>

      {detail && <FeuilleRegle regle={detail} onFermer={() => setDetail(null)} />}
    </>
  )
}
