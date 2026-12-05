import { useEffect } from 'react'

/** Bandeau bref au-dessus des onglets : ce qui vient d'être fait, et « Annuler ». */
export function Annulation({ libelle, cle, onAnnuler, onFin }: { libelle: string; cle: number; onAnnuler: () => void; onFin: () => void }) {
  useEffect(() => {
    const t = setTimeout(onFin, 5000)
    return () => clearTimeout(t)
    // Un nouveau geste (cle) relance le délai.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle])
  return (
    <div className="annulation" role="status" aria-live="polite" key={cle}>
      <span>{libelle}</span>
      <button className="bouton discret" onClick={onAnnuler}>
        Annuler
      </button>
    </div>
  )
}
