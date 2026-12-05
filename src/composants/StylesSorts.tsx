import type { ReactNode } from 'react'
import type { Sort } from '../regles/types'
import { nomStyle, stylePrincipal, STYLES_SORT } from '../regles/noms'
import { Icone } from './Icone'
import type { NomIcone } from './Icone'

export type Rangement = 'niveau' | 'style' | 'element' | 'puissance'

const RANGEMENTS: { id: Rangement; nom: string }[] = [
  { id: 'niveau', nom: 'Niveau' },
  { id: 'style', nom: 'Style' },
  { id: 'element', nom: 'Élément' },
  { id: 'puissance', nom: 'Puissance' },
]

/** Un pack ancien n'a pas de styles : on n'affiche alors ni filtre ni rangement par style. */
export const packAvecStyles = (sorts: Sort[]) => sorts.some((s) => s.styles?.length)

/** « Dégâts, Contrôle · » : les styles d'un sort, le principal d'abord, suivis d'un séparateur ; vide sans style. */
export const etiquetteStyles = (s: Sort) => (s.styles?.length ? `${s.styles.map(nomStyle).join(', ')} · ` : '')

export const aLeStyle = (s: Sort, style: string | null) => style === null || (s.styles?.length ? s.styles.includes(style) : style === 'pratique')

/** Puissance des dégâts au niveau de base du sort, d'après leur moyenne. */
export type Puissance = 'gros' | 'moyens' | 'petits'
export function puissance(s: Sort): Puissance | null {
  const m = s.degats?.moyenne
  if (!m) return null
  return m >= 20 ? 'gros' : m >= 10 ? 'moyens' : 'petits'
}
const NOMS_PUISSANCE: Record<Puissance, string> = { gros: 'Gros dégâts', moyens: 'Dégâts moyens', petits: 'Petits dégâts' }

const majuscule = (x: string) => x.charAt(0).toUpperCase() + x.slice(1)

/** « Gros dégâts ≈ 28 · feu · zone » ; vide si le sort ne blesse pas. */
export function etiquetteDegats(s: Sort): string {
  const d = s.degats
  if (!d) return ''
  const pu = puissance(s)
  const morceaux = [pu ? `${NOMS_PUISSANCE[pu]} ≈ ${Math.round(d.moyenne!)}` : 'Dégâts variables']
  if (d.types.length) morceaux.push(d.types.join(', '))
  morceaux.push(d.zone ? 'zone' : 'une cible')
  return morceaux.join(' · ')
}

const nomNiveau = (n: number) => (n === 0 ? 'Sorts mineurs' : `Niveau ${n}`)
export const niveauCourt = (s: Sort) => (s.niveau === 0 ? 'Mineur' : `Niv. ${s.niveau}`)

type Groupe = { cle: string; titre: string; aide?: string; sorts: Sort[] }

/**
 * Sorts groupés par niveau, style principal, élément des dégâts ou puissance.
 * Chaque groupe reste trié par niveau puis par nom ; un sort à deux éléments apparaît dans les deux.
 */
export function grouperSorts(sorts: Sort[], rangement: Rangement): Groupe[] {
  const tries = [...sorts].sort((a, b) => a.niveau - b.niveau || a.nom.localeCompare(b.nom))
  if (rangement === 'niveau' || !packAvecStyles(sorts)) {
    const niveaux = [...new Set(tries.map((s) => s.niveau))]
    return niveaux.map((n) => ({ cle: `n${n}`, titre: nomNiveau(n), sorts: tries.filter((s) => s.niveau === n) }))
  }
  const sansDegats: Groupe = { cle: 'sans', titre: 'Sans dégâts', sorts: tries.filter((s) => !s.degats) }
  if (rangement === 'element') {
    const types = [...new Set(tries.flatMap((s) => s.degats?.types ?? []))].sort((a, b) => a.localeCompare(b))
    const groupes = types.map((t) => ({ cle: `t-${t}`, titre: majuscule(t), sorts: tries.filter((s) => s.degats?.types.includes(t)) }))
    const sansType = tries.filter((s) => s.degats && !s.degats.types.length)
    if (sansType.length) groupes.push({ cle: 't-autre', titre: 'Divers', sorts: sansType })
    return [...groupes, sansDegats].filter((g) => g.sorts.length)
  }
  if (rangement === 'puissance') {
    // Du plus fort au plus faible ; à puissance égale, la plus forte moyenne d'abord.
    const parMoyenne = (l: Sort[]) => [...l].sort((a, b) => (b.degats?.moyenne ?? 0) - (a.degats?.moyenne ?? 0) || a.nom.localeCompare(b.nom))
    const groupes: Groupe[] = (['gros', 'moyens', 'petits'] as Puissance[]).map((pu) => ({
      cle: pu,
      titre: NOMS_PUISSANCE[pu],
      aide: pu === 'gros' ? '20 ou plus en moyenne' : pu === 'moyens' ? '10 à 19 en moyenne' : 'moins de 10 en moyenne',
      sorts: parMoyenne(tries.filter((s) => puissance(s) === pu)),
    }))
    groupes.push({ cle: 'variables', titre: 'Dégâts variables', aide: "selon l'arme ou la situation", sorts: tries.filter((s) => s.degats && !puissance(s)) })
    return [...groupes, sansDegats].filter((g) => g.sorts.length)
  }
  return STYLES_SORT.map((st) => ({ cle: st.id, titre: st.nom, aide: st.aide, sorts: tries.filter((s) => stylePrincipal(s) === st.id) })).filter((g) => g.sorts.length)
}

/** Choix du rangement : niveau, style, élément ou puissance. */
export function ChoixRangement({ sorts, valeur, onChange }: { sorts: Sort[]; valeur: Rangement; onChange: (r: Rangement) => void }) {
  if (!packAvecStyles(sorts)) return null
  return (
    <div className="puces defilantes choix-rangement" role="group" aria-label="Ranger les sorts">
      <span className="etiquette">Ranger par</span>
      {RANGEMENTS.map((r) => (
        <button key={r.id} className={`puce ${valeur === r.id ? 'choisi' : ''}`} aria-pressed={valeur === r.id} onClick={() => onChange(r.id)}>
          {r.nom}
        </button>
      ))}
    </div>
  )
}

/** Filtre par style ; seuls les styles présents dans la liste sont proposés. */
export function PucesStyle({ sorts, valeur, onChange }: { sorts: Sort[]; valeur: string | null; onChange: (v: string | null) => void }) {
  const presents = STYLES_SORT.filter((st) => sorts.some((s) => aLeStyle(s, st.id)))
  if (!packAvecStyles(sorts)) return null
  return (
    <div className="puces defilantes" role="group" aria-label="Filtrer par style">
      <button className={`puce ${valeur === null ? 'choisi' : ''}`} onClick={() => onChange(null)}>
        Tous styles
      </button>
      {presents.map((st) => (
        <button key={st.id} className={`puce puce-style ${valeur === st.id ? 'choisi' : ''}`} title={st.aide} onClick={() => onChange(valeur === st.id ? null : st.id)}>
          <Icone nom={`st-${st.id}` as NomIcone} taille={18} /> {st.nom}
        </button>
      ))}
    </div>
  )
}

/** Icône du style principal d'un sort. */
export function IconeStyle({ s, taille = 26 }: { s: Sort; taille?: number }) {
  if (!s.styles?.length) return null
  return (
    <span className={`icone-style st-${stylePrincipal(s)}`} title={nomStyle(stylePrincipal(s))}>
      <Icone nom={`st-${stylePrincipal(s)}` as NomIcone} taille={taille} />
    </span>
  )
}

/**
 * Une ligne de sort lisible d'un coup d'œil : icône du style, nom, styles, dégâts, puis le détail.
 * `infos` : ce que l'écran ajoute (niveau, temps, portée…).
 */
export function LigneSort({ s, infos, apresNom, onClick, droite }: { s: Sort; infos?: string; apresNom?: ReactNode; onClick: () => void; droite?: ReactNode }) {
  const degats = etiquetteDegats(s)
  const styles = s.styles?.map(nomStyle).join(' · ')
  return (
    <li>
      <button className="ligne-regle ligne-sort" onClick={onClick}>
        <IconeStyle s={s} />
        <span>
          <strong>
            {s.nom}
            {apresNom}
          </strong>
          {styles && <small className="styles-sort">{styles}</small>}
          {degats && <small className="degats-sort">{degats}</small>}
          <small>
            {infos ? `${infos} · ` : ''}
            {s.resume}
          </small>
        </span>
        {droite ?? <span className="page">p. {s.page}</span>}
      </button>
    </li>
  )
}
