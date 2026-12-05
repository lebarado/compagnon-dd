import { useCallback, useEffect, useRef, useState } from 'react'
import { chargerPack, definirRegles } from './regles/pack'
import type { Pack } from './regles/types'
import { incantationDe, sortsAccordes, sortsChoisis } from './regles/calculs'
import { reducteur, type Action, type Personnage } from './etat/personnage'
import { chargerTous, enregistrerTous } from './etat/stockage'
import { Perso } from './ecrans/Perso'
import { Combat } from './ecrans/Combat'
import { Sorts } from './ecrans/Sorts'
import { Sac } from './ecrans/Sac'
import { Carnet } from './ecrans/Carnet'
import { Encyclopedie } from './ecrans/Encyclopedie'
import { Creation } from './ecrans/Creation'
import { Personnages } from './ecrans/Personnages'
import { ImportPack } from './ecrans/ImportPack'
import { Icone } from './composants/Icone'
import { Bulle } from './composants/Nouveautes'
import { useSession } from './etat/useSession'
import { lireRecit } from './composants/Recit'
import { Feuille } from './composants/Feuille'
import { Annulation } from './composants/Annulation'
import { actionDeFond, libelleAnnulable } from './etat/annulable'

type IdOnglet = 'perso' | 'combat' | 'sorts' | 'sac' | 'carnet' | 'regles'
type Vue = 'onglets' | 'creation' | 'personnages' | 'pack'

const initial = chargerTous()

/** Un personnage dont la classe ou l'espèce manque au pack ne peut pas être affiché. */
function compatible(p: Personnage, pack: Pack) {
  return !!pack.classes[p.classe] && !!pack.especes[p.espece] && !!pack.historiques[p.historique]
}

export function App() {
  const [pack, setPack] = useState<Pack | null | undefined>(undefined)
  const [personnages, setPersonnages] = useState<Personnage[]>(initial.personnages)
  const [actif, setActif] = useState<string | null>(initial.actif)
  // Onglet gardé : après une mise en veille où le téléphone a fermé l'app, on revient au même endroit.
  const [onglet, setOnglet] = useState<IdOnglet>(() => (localStorage.getItem('onglet') as IdOnglet | null) ?? 'perso')
  useEffect(() => localStorage.setItem('onglet', onglet), [onglet])
  const [vue, setVue] = useState<Vue>('onglets')
  // Récit reçu par un lien (#recit=…) : proposé au personnage affiché.
  const [recitRecu, setRecitRecu] = useState(() => lireRecit(window.location.hash))
  const oublierRecit = () => {
    history.replaceState(null, '', window.location.pathname + window.location.search)
    setRecitRecu(null)
  }

  useEffect(() => {
    chargerPack().then((p) => {
      if (p) definirRegles(p)
      setPack(p)
    })
  }, [])

  // Lien ouvert alors que l'app est déjà affichée : seul le fragment change, sans rechargement.
  useEffect(() => {
    const surFragment = () => {
      const lu = lireRecit(window.location.hash)
      if (lu) setRecitRecu(lu)
    }
    window.addEventListener('hashchange', surFragment)
    return () => window.removeEventListener('hashchange', surFragment)
  }, [])

  useEffect(() => {
    enregistrerTous(personnages, actif)
  }, [personnages, actif])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [onglet, vue, actif])

  const p = personnages.find((x) => x.id === actif) ?? null
  // Dernier geste annulable : l'état d'avant, rendu tel quel par « Annuler ».
  // Les appuis répétés (−1 PV, −1 Credo…) se cumulent en un seul geste.
  const [annulable, setAnnulable] = useState<{ libelle: string; avant: Personnage; cle: number; serie?: string; total?: number } | null>(null)
  const courantRef = useRef(personnages)
  courantRef.current = personnages
  const annulableRef = useRef(annulable)
  annulableRef.current = annulable
  const dispatch = useCallback(
    (a: Action) => {
      const avant = courantRef.current.find((x) => x.id === actif)
      const apres = avant ? reducteur(avant, a) : null
      const libelle = avant && apres && apres !== avant ? libelleAnnulable(a, avant) : null
      if (libelle && avant) {
        const serie = a.type === 'degats' || a.type === 'soins' ? a.type : a.type === 'ressource' ? `res:${a.id}:${Math.sign(a.delta)}` : undefined
        const pas = a.type === 'degats' || a.type === 'soins' ? a.montant : a.type === 'ressource' ? a.delta : 0
        const prec = annulableRef.current
        if (serie && prec?.serie === serie && prec.avant.id === avant.id) {
          const total = (prec.total ?? 0) + pas
          const suite = { ...a, montant: Math.abs(total), delta: total } as unknown as Action
          annulableRef.current = { ...prec, libelle: libelleAnnulable(suite, prec.avant) ?? libelle, cle: Date.now(), total }
        } else annulableRef.current = { libelle, avant, cle: Date.now(), serie, total: pas }
        setAnnulable(annulableRef.current)
      } else if (!actionDeFond(a)) {
        annulableRef.current = null
        setAnnulable(null)
      }
      setPersonnages((liste) => liste.map((x) => (x.id === actif ? (reducteur(x, a) ?? x) : x)))
    },
    [actif],
  )
  const annuler = () => {
    if (!annulable) return
    const { avant } = annulable
    setPersonnages((liste) => liste.map((x) => (x.id === avant.id ? avant : x)))
    setAnnulable(null)
  }
  useEffect(() => setAnnulable(null), [actif])
  // La carte publique se calcule avec les règles : seulement une fois le pack chargé.
  const session = useSession(pack && p && compatible(p, pack) ? p : null, dispatch)
  const installer = (nouveau: Pack) => {
    definirRegles(nouveau)
    setPack(nouveau)
    setVue('onglets')
  }

  if (pack === undefined) return <main className="ecran vide" aria-busy="true" />
  if (pack === null || vue === 'pack') return <ImportPack onPack={installer} onAnnuler={pack ? () => setVue('onglets') : undefined} />

  const utilisables = personnages.filter((x) => compatible(x, pack))
  if (vue === 'creation' || utilisables.length === 0) {
    return (
      <Creation
        onAnnuler={utilisables.length ? () => setVue('onglets') : undefined}
        onCreer={(nouveau) => {
          const cree = reducteur(null, { type: 'creer', personnage: nouveau })!
          setPersonnages((l) => [...l, cree])
          setActif(cree.id)
          setOnglet('perso')
          setVue('onglets')
        }}
      />
    )
  }

  if (vue === 'personnages' || !p || !compatible(p, pack)) {
    return (
      <Personnages
        personnages={utilisables}
        actif={actif}
        version={pack.meta.version}
        onChoisir={(id) => (setActif(id), setVue('onglets'))}
        onNouveau={() => setVue('creation')}
        onSupprimer={(id) => setPersonnages((l) => l.filter((x) => x.id !== id))}
        onImporter={(liste) => setPersonnages((l) => [...l.filter((x) => !liste.some((y) => y.id === x.id)), ...liste])}
        onChangerPack={() => setVue('pack')}
        onFermer={p && compatible(p, pack) ? () => setVue('onglets') : undefined}
      />
    )
  }

  const lanceur = !!incantationDe(p) || sortsAccordes(p).length > 0 || sortsChoisis(p).length > 0
  const onglets: { id: IdOnglet; nom: string }[] = [
    { id: 'perso', nom: 'Perso' },
    { id: 'combat', nom: 'Combat' },
    ...(lanceur ? [{ id: 'sorts' as const, nom: 'Sorts' }] : []),
    { id: 'sac', nom: 'Sac' },
    { id: 'carnet', nom: 'Carnet' },
    { id: 'regles', nom: 'Règles' },
  ]
  const courant = onglet === 'sorts' && !lanceur ? 'perso' : onglet

  return (
    <>
      {courant === 'perso' && <Perso p={p} dispatch={dispatch} onPersonnages={() => setVue('personnages')} />}
      {courant === 'combat' && <Combat p={p} dispatch={dispatch} />}
      {courant === 'sorts' && <Sorts p={p} dispatch={dispatch} />}
      {courant === 'sac' && <Sac p={p} dispatch={dispatch} />}
      {courant === 'carnet' && <Carnet p={p} dispatch={dispatch} session={session} />}
      {courant === 'regles' && <Encyclopedie p={p} />}
      {recitRecu && (
        <Feuille titre="Récit reçu" onFermer={oublierRecit}>
          <p>
            Ajouter l'aspect, le passé et la personnalité{recitRecu.nom ? ` de ${recitRecu.nom}` : ''} à la fiche de <strong>{p.nom}</strong> ? Le récit actuel sera remplacé.
          </p>
          <div className="ligne-boutons">
            <button className="bouton" onClick={oublierRecit}>
              Non
            </button>
            <button
              className="bouton principal"
              onClick={() => {
                dispatch({ type: 'recit', recit: recitRecu.recit })
                oublierRecit()
                setOnglet('perso')
              }}
            >
              Ajouter
            </button>
          </div>
        </Feuille>
      )}
      {annulable && <Annulation libelle={annulable.libelle} cle={annulable.cle} onAnnuler={annuler} onFin={() => setAnnulable(null)} />}
      <nav className="barre" aria-label="Écrans" style={{ gridTemplateColumns: `repeat(${onglets.length}, 1fr)` }}>
        {onglets.map((o) => (
          <button key={o.id} className={o.id === courant ? 'actif' : ''} aria-current={o.id === courant ? 'page' : undefined} onClick={() => setOnglet(o.id)}>
            <Icone nom={o.id} taille={24} />
            <span>{o.nom}</span>
            <Bulle visible={(p.nouveautes?.liste ?? []).some((n) => n.ecran === o.id)} />
          </button>
        ))}
      </nav>
    </>
  )
}
