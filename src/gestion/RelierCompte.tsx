import { useMemo, useState } from 'react'
import { message, supabase, type Foyer } from '../adherent/supabase'
import { numero, recherche } from './outils'

const chiffres = (t: string | null) => (t ?? '').replace(/\D/g, '').slice(-9)
const nomComplet = (f: Foyer) => [recherche(f.prenom.trim()), recherche(f.nom.trim())].sort().join(' ')

/** Points communs entre deux fiches, du plus sûr au moins sûr. */
function pointsCommuns(a: Foyer, b: Foyer): string[] {
  const r: string[] = []
  if (a.email && b.email && a.email.trim().toLowerCase() === b.email.trim().toLowerCase()) r.push('même e-mail')
  if (chiffres(a.telephone).length === 9 && chiffres(a.telephone) === chiffres(b.telephone)) r.push('même téléphone')
  if (nomComplet(a) === nomComplet(b)) r.push('même nom')
  return r
}

/**
 * Un adhérent papier qui crée son compte en ligne obtient une deuxième fiche.
 * Depuis l'une ou l'autre, le bureau les réunit : la fiche papier (numéro, carte, paniers) est gardée.
 */
export default function RelierCompte({ foyer: f, tous, onRelie }: { foyer: Foyer; tous: Foyer[]; onRelie: (ficheGardee: string) => Promise<void> }) {
  const [choix, setChoix] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const candidats = useMemo(() => tous
    .filter((x) => x.id !== f.id && !x.user_id === !!f.user_id)
    .map((x) => ({ x, communs: pointsCommuns(f, x) }))
    // Un compte déjà validé appartient sans doute à quelqu'un d'autre : proposé seulement s'il ressemble à cette fiche.
    .filter(({ x, communs }) => !x.user_id || x.statut === 'en_attente' || communs.length > 0)
    .sort((a, b) => b.communs.length - a.communs.length || a.x.nom.localeCompare(b.x.nom, 'fr') || a.x.prenom.localeCompare(b.x.prenom, 'fr')), [f, tous])
  if (candidats.length === 0) return null

  async function relier() {
    const autre = candidats.find((c) => c.x.id === choix)?.x
    if (!autre) return
    const [fiche, compte] = f.user_id ? [autre, f] : [f, autre]
    if (!window.confirm(`Relier le compte ${compte.email ?? ''} (${compte.prenom} ${compte.nom}) à la fiche ${numero(fiche)} de ${fiche.prenom} ${fiche.nom} ?\n\nCette personne pourra voir et modifier cette fiche en ligne. Avez-vous vérifié avec elle que ce compte est bien le sien ? Cette action ne peut pas être annulée.`)) return
    setOccupe(true); setErreur('')
    const { error } = await supabase.rpc('relier_compte', { fiche: fiche.id, compte: compte.id })
    setOccupe(false)
    if (error) setErreur(message(error))
    else await onRelie(fiche.id)
  }

  return (
    <>
      <h3>{f.user_id ? 'Déjà adhérent sur papier ?' : 'Relier à un compte en ligne'}</h3>
      <p className="esp-small">{f.user_id
        ? 'Si cette personne a déjà une fiche, reliez-les : elle retrouvera son numéro, sa carte et ses paniers, et la fiche en double disparaîtra.'
        : 'Si cette personne a créé son compte, reliez-le à cette fiche : elle retrouvera ici son numéro, sa carte et ses paniers.'} Vérifiez d'abord avec elle que le compte est bien le sien.</p>
      <div className="ges-row">
        <select value={choix} onChange={(e) => setChoix(e.target.value)} aria-label={f.user_id ? 'Fiche papier' : 'Compte en ligne'}>
          <option value="">{f.user_id ? 'Choisir la fiche papier' : 'Choisir le compte'}</option>
          {candidats.map(({ x, communs }) => <option key={x.id} value={x.id}>{x.prenom} {x.nom} · {numero(x)}{communs.length ? ` (${communs.join(', ')})` : ''}</option>)}
        </select>
        <button className="ges-btn" disabled={occupe || !choix} onClick={relier}>Relier</button>
      </div>
      {erreur && <p className="esp-err" role="alert">{erreur}</p>}
    </>
  )
}
