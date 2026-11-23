import { useEffect, useState, type CSSProperties } from 'react'

const NOTE: CSSProperties = { fontSize: 13, fontWeight: 500, opacity: 0.75 }

/**
 * Code postal + ville, pour n'importe quelle commune de France.
 * Le code postal sert seulement à trouver la commune (API publique geo.api.gouv.fr) :
 * seul le nom de la ville est enregistré, dans le champ `ville` du formulaire.
 * Si l'API ne répond pas, la ville reste saisissable à la main.
 * Rend deux <label>, à placer dans une ligne à deux colonnes.
 */
export default function ChampVille({ defaut = '', requis = false }: { defaut?: string; requis?: boolean }) {
  const [cp, setCp] = useState('')
  const [ville, setVille] = useState(defaut)
  const [communes, setCommunes] = useState<string[]>([])
  const [etat, setEtat] = useState<'idle' | 'cherche' | 'aucune'>('idle')

  useEffect(() => {
    if (!/^\d{5}$/.test(cp)) { setCommunes([]); setEtat('idle'); return }
    const ctrl = new AbortController()
    setEtat('cherche')
    fetch(`https://geo.api.gouv.fr/communes?codePostal=${cp}&fields=nom&format=json`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((liste: { nom: string }[]) => {
        const noms = [...new Set(liste.map((c) => c.nom))].sort((a, b) => a.localeCompare(b, 'fr'))
        setCommunes(noms)
        setEtat(noms.length ? 'idle' : 'aucune')
        if (noms.length) setVille((v) => (noms.includes(v) ? v : noms.length === 1 ? noms[0] : ''))
      })
      .catch(() => { if (!ctrl.signal.aborted) { setCommunes([]); setEtat('idle') } })
    return () => ctrl.abort()
  }, [cp])

  return (
    <>
      <label>Code postal
        <input inputMode="numeric" autoComplete="postal-code" maxLength={5} placeholder="62440"
          value={cp} onChange={(e) => setCp(e.target.value.replace(/\D/g, '').slice(0, 5))} />
        {etat === 'cherche' && <small style={NOTE} aria-live="polite">Recherche…</small>}
        {etat === 'aucune' && <small style={NOTE} aria-live="polite">Code inconnu, tapez la ville.</small>}
      </label>
      <label>Ville
        {communes.length > 1 ? (
          <select name="ville" value={ville} onChange={(e) => setVille(e.target.value)} required>
            <option value="" disabled>Choisir la commune</option>
            {communes.map((c) => <option key={c}>{c}</option>)}
          </select>
        ) : (
          <input name="ville" value={ville} onChange={(e) => setVille(e.target.value)} maxLength={80} required={requis} autoComplete="address-level2" />
        )}
      </label>
    </>
  )
}
