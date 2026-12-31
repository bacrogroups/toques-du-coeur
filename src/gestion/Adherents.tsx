import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ENVOIS_ACTIFS, aujourdhui, dateCourte, dateLongue, message, supabase, type Evenement, type Foyer } from '../adherent/supabase'
import ChampVille from '../ChampVille'
import RelierCompte from './RelierCompte'
import { etatAdhesion, finDansUnAn, LIBELLE_ETAT, noterAdhesionPayee, numero, recherche, telechargerCsv, type EtatAdhesion, type Role } from './outils'

type Filtre = 'tous' | EtatAdhesion
type Acces = Record<string, 'admin' | 'benevole'>
const LIBELLE_ROLE = { admin: 'Bureau', benevole: 'Bénévole' } as const
type Resa = { id: string; statut: string; evenements: { jour: string } }

export default function Adherents({ role }: { role: Role }) {
  const [foyers, setFoyers] = useState<Foyer[] | null>(null)
  const [filtre, setFiltre] = useState<Filtre>('tous')
  const [q, setQ] = useState('')
  const [ouvert, setOuvert] = useState<Foyer | null>(null)
  const [creation, setCreation] = useState(false)
  const [erreur, setErreur] = useState('')
  const [acces, setAcces] = useState<Acces>({})

  const charger = useCallback(async () => {
    const [{ data, error }, { data: eq }] = await Promise.all([
      supabase.from('foyers').select('*').order('nom').order('prenom'),
      supabase.rpc('equipe'),
    ])
    if (error) setErreur(message(error))
    setAcces(Object.fromEntries(((eq ?? []) as { user_id: string; role: 'admin' | 'benevole' }[]).map((m) => [m.user_id, m.role])))
    const list = (data ?? []) as Foyer[]
    setFoyers(list)
    setOuvert((o) => (o ? list.find((f) => f.id === o.id) ?? null : null))
    return list
  }, [])
  useEffect(() => { void charger() }, [charger])

  const visibles = useMemo(() => {
    const s = recherche(q.trim())
    return (foyers ?? []).filter((f) =>
      (filtre === 'tous' || etatAdhesion(f) === filtre) &&
      (!s || recherche(`${f.prenom} ${f.nom} ${f.numero} ${f.email ?? ''} ${f.telephone ?? ''} ${f.ville ?? ''}`).includes(s)))
  }, [foyers, filtre, q])

  const compte = (e: EtatAdhesion) => (foyers ?? []).filter((f) => etatAdhesion(f) === e).length

  function exporter() {
    telechargerCsv(`adherents-${aujourdhui()}.csv`, [
      ['Numéro', 'Prénom', 'Nom', 'E-mail', 'Téléphone', 'Ville', 'Personnes', 'Adhésion', 'Fin d\'adhésion', 'Inscrit le'],
      ...visibles.map((f) => [f.numero, f.prenom, f.nom, f.email, f.telephone, f.ville, f.nb_personnes, LIBELLE_ETAT[etatAdhesion(f)], f.adhesion_fin, f.created_at.slice(0, 10)]),
    ])
  }

  const filtres: [Filtre, string][] = [
    ['tous', `Tous (${foyers?.length ?? 0})`],
    ['attente', `En attente (${compte('attente')})`],
    ['active', `Actives (${compte('active')})`],
    ['bientot', `Expirent bientôt (${compte('bientot')})`],
    ['terminee', `Terminées (${compte('terminee')})`],
    ['suspendue', `Suspendues (${compte('suspendue')})`],
  ]

  return (
    <>
      <div className="ges-head">
        <h1>Adhérents</h1>
        <div className="ges-row">
          {role === 'admin' && <button className="ges-btn" onClick={() => setCreation(true)}>Ajouter un foyer sans compte</button>}
          <button className="ges-btn soft" onClick={exporter} disabled={!visibles.length}>Exporter pour Excel</button>
        </div>
      </div>
      {erreur && <p className="esp-err" role="alert">{erreur}</p>}
      <div className="ges-filters">
        <input type="search" placeholder="Nom, numéro, téléphone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un adhérent" />
        <div className="ges-chips" role="group" aria-label="Filtrer par adhésion">
          {filtres.map(([id, l]) => <button key={id} aria-pressed={filtre === id} onClick={() => setFiltre(id)}>{l}</button>)}
        </div>
      </div>

      {foyers === null ? <p className="esp-wait">Chargement…</p> : visibles.length === 0 ? <p className="ges-empty">Aucun adhérent ne correspond.</p> : (
        <div className="ges-table-wrap">
          <table className="ges-table">
            <thead><tr><th>N°</th><th>Nom</th><th className="hide-s">Contact</th><th className="hide-s">Foyer</th><th>Adhésion</th></tr></thead>
            <tbody>
              {visibles.map((f) => {
                const etat = etatAdhesion(f)
                return (
                  <tr key={f.id} onClick={() => setOuvert(f)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOuvert(f)}>
                    <td className="num">{String(f.numero).padStart(4, '0')}</td>
                    <td><b>{f.prenom} {f.nom}</b>{!f.user_id && <small className="ges-muted"> · sans compte</small>}{f.user_id && acces[f.user_id] && <small className="ges-muted"> · {LIBELLE_ROLE[acces[f.user_id]]}</small>}</td>
                    <td className="hide-s">{f.telephone ?? f.email ?? '—'}</td>
                    <td className="hide-s">{f.nb_personnes} pers. · {f.ville ?? '—'}</td>
                    <td><span className={'ges-tag ' + etat}>{LIBELLE_ETAT[etat]}</span>{f.adhesion_fin && etat !== 'attente' && <small className="ges-muted"> {dateCourte(f.adhesion_fin)}</small>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {ouvert && <Fiche key={ouvert.id} foyer={ouvert} tous={foyers ?? []} onRelie={async (id) => { const l = await charger(); setOuvert(l.find((f) => f.id === id) ?? null) }} role={role} acces={ouvert.user_id ? acces[ouvert.user_id] : undefined} onClose={() => setOuvert(null)} onChange={async () => { await charger() }} />}
      {creation && <NouveauFoyer onClose={() => setCreation(false)} onCreated={async () => { await charger() }} />}
    </>
  )
}

function Fiche({ tous, onRelie, foyer: f, role, acces, onClose, onChange }: { tous: Foyer[]; onRelie: (id: string) => Promise<void>; foyer: Foyer; role: Role; acces?: 'admin' | 'benevole'; onClose: () => void; onChange: () => Promise<void> }) {
  const [resas, setResas] = useState<Resa[]>([])
  const [dates, setDates] = useState<Evenement[]>([])
  const [evt, setEvt] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [edition, setEdition] = useState(false)
  const etat = etatAdhesion(f)

  const charger = useCallback(async () => {
    const [{ data: rs }, { data: es }] = await Promise.all([
      supabase.from('reservations').select('id, statut, evenements!inner(jour)').eq('foyer_id', f.id).neq('statut', 'annulee'),
      supabase.from('evenements').select('*').eq('type', 'distribution').gte('jour', aujourdhui()).order('jour').limit(12),
    ])
    const list = (rs ?? []) as unknown as Resa[]
    list.sort((a, b) => b.evenements.jour.localeCompare(a.evenements.jour))
    setResas(list)
    setDates((es ?? []) as Evenement[])
    setEvt((v) => v || (es?.[0] as Evenement | undefined)?.id || '')
  }, [f.id])
  useEffect(() => { void charger() }, [charger])
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])

  // `payee` : l'adhésion vient d'être réglée, elle compte dans les recettes du jour.
  async function adhesion(champs: Partial<Foyer>, texte: string, payee = false) {
    setOccupe(true); setMsg(null)
    let { error } = await supabase.from('foyers').update(champs).eq('id', f.id)
    if (!error && payee) ({ error } = await noterAdhesionPayee(f.id))
    setMsg(error ? { ok: false, texte: message(error) } : { ok: true, texte })
    await onChange(); setOccupe(false)
  }
  const valider = () => adhesion({ statut: 'actif', adhesion_fin: finDansUnAn(aujourdhui()) }, 'Adhésion validée pour un an.', true)
  // Une adhésion encore en cours est prolongée d'un an ; une adhésion terminée repart d'aujourd'hui.
  const renouveler = () => {
    const enCours = !!f.adhesion_fin && f.adhesion_fin >= aujourdhui()
    void adhesion({ statut: 'actif', adhesion_fin: enCours ? plusUnAn(f.adhesion_fin!) : finDansUnAn(aujourdhui()) }, 'Adhésion renouvelée pour un an.', true)
  }

  // Accès à la gestion : bénévole ou bureau, directement depuis la fiche.
  async function donnerAcces(nouveau: 'admin' | 'benevole' | null) {
    if (!f.user_id || !f.email) return
    const qui = `${f.prenom} ${f.nom}`
    const question = nouveau === null ? `Retirer l'accès à la gestion pour ${qui} ?`
      : nouveau === 'admin' ? `Passer ${qui} au bureau ? Il ou elle aura tous les droits (valider les adhésions, messages, équipe, suppression).`
      : `Donner à ${qui} l'accès bénévole à la gestion ?`
    if (!window.confirm(question)) return
    setOccupe(true); setMsg(null)
    const { error } = nouveau === null
      ? await supabase.rpc('retirer_membre', { membre: f.user_id })
      : await supabase.rpc('ajouter_membre', { email: f.email, role: nouveau, nom: f.prenom })
    setMsg(error ? { ok: false, texte: message(error) } : { ok: true, texte: nouveau === null ? 'Accès à la gestion retiré.' : `${f.prenom} est maintenant ${nouveau === 'admin' ? 'au bureau' : 'bénévole'}.` })
    await onChange(); setOccupe(false)
  }

  async function supprimer() {
    const qui = `${f.prenom} ${f.nom}`
    if (!window.confirm(`Supprimer définitivement ${qui} (${numero(f)}) ?\n\nSa carte, ses réservations de paniers, ses demandes de location et les messages envoyés par le formulaire seront effacés${f.user_id ? ', ainsi que son compte en ligne' : ''}. Cette action ne peut pas être annulée.`)) return
    setOccupe(true); setMsg(null)
    const { error } = await supabase.rpc('supprimer_foyer', { foyer: f.id })
    setOccupe(false)
    if (error) { setMsg({ ok: false, texte: message(error) }); return }
    onClose()
    await onChange()
  }

  async function reserver() {
    if (!evt) return
    setOccupe(true); setMsg(null)
    const { error } = await supabase.rpc('reserver_panier', { evt, pour_foyer: f.id })
    setMsg(error ? { ok: false, texte: message(error) } : { ok: true, texte: 'Panier réservé.' })
    await charger(); setOccupe(false)
  }
  async function annuler(id: string) {
    setOccupe(true); setMsg(null)
    const { error } = await supabase.rpc('annuler_reservation', { resa: id })
    setMsg(error ? { ok: false, texte: message(error) } : { ok: true, texte: 'Réservation annulée.' })
    await charger(); setOccupe(false)
  }

  return (
    <div className="ges-overlay" onClick={onClose}>
      <aside className="ges-drawer" role="dialog" aria-modal="true" aria-label={`Fiche de ${f.prenom} ${f.nom}`} onClick={(e) => e.stopPropagation()}>
        <button className="ges-close" onClick={onClose} aria-label="Fermer">×</button>
        <span className={'ges-tag ' + etat}>{LIBELLE_ETAT[etat]}</span>
        <h2>{f.prenom} {f.nom}</h2>
        {edition ? (
          <ModifierFiche foyer={f} onClose={() => setEdition(false)} onSaved={async () => { setEdition(false); setMsg({ ok: true, texte: 'Fiche enregistrée.' }); await onChange() }} />
        ) : (
        <>
        <dl className="ges-dl">
          <dt>Carte</dt><dd>{numero(f)}</dd>
          <dt>Foyer</dt><dd>{f.nb_personnes} personne{f.nb_personnes > 1 ? 's' : ''}{f.ville ? ` · ${f.ville}` : ''}</dd>
          <dt>E-mail</dt><dd>{role === 'admin' && !f.user_id
            ? <EmailFoyer foyer={f} onSaved={onChange} />
            : f.email ? <a href={`mailto:${f.email}`}>{f.email}</a> : '—'}</dd>
          <dt>Téléphone</dt><dd>{f.telephone ? <a href={`tel:${f.telephone.replace(/\s/g, '')}`}>{f.telephone}</a> : '—'}</dd>
          {ENVOIS_ACTIFS && <><dt>Rappels</dt><dd>{{ email: 'Par e-mail', sms: 'Par SMS', aucun: 'Aucun' }[f.rappel]}</dd></>}
          <dt>Fin d'adhésion</dt><dd>{f.adhesion_fin ? dateCourte(f.adhesion_fin) : '—'}</dd>
          <dt>Inscrit le</dt><dd>{dateCourte(f.created_at.slice(0, 10))}{!f.user_id && ' · sans compte'}</dd>
        </dl>
        {role === 'admin' && <button className="esp-btn soft" onClick={() => { setEdition(true); setMsg(null) }}>Modifier la fiche</button>}
        </>
        )}

        {role === 'admin' && (
          <div className="ges-actions">
            {etat === 'attente' && <button className="esp-btn" disabled={occupe} onClick={valider}>Valider l'adhésion (15 € réglés)</button>}
            {(etat === 'active' || etat === 'bientot' || etat === 'terminee') && <button className="esp-btn" disabled={occupe} onClick={renouveler}>Renouveler pour un an</button>}
            {etat === 'suspendue' && <button className="esp-btn" disabled={occupe} onClick={() => adhesion({ statut: 'actif' }, 'Adhésion réactivée.')}>Réactiver</button>}
            {etat !== 'suspendue' && etat !== 'attente' && <button className="esp-btn soft" disabled={occupe} onClick={() => window.confirm('Suspendre cette adhésion ?') && adhesion({ statut: 'suspendu' }, 'Adhésion suspendue.')}>Suspendre</button>}
          </div>
        )}

        {role === 'admin' && f.user_id && <MotDePasse foyer={f} />}

        {role === 'admin' && (!f.user_id || etat === 'attente') && <RelierCompte foyer={f} tous={tous} onRelie={onRelie} />}

        {role === 'admin' && f.user_id && (
          <>
            <h3>Accès à la gestion</h3>
            <p className="esp-small">{acces ? <>Actuellement : <b>{LIBELLE_ROLE[acces]}</b>.</> : 'Aucun accès pour l\'instant.'}</p>
            <div className="ges-row wrap">
              {acces !== 'benevole' && <button className="ges-mini" disabled={occupe} onClick={() => donnerAcces('benevole')}>{acces ? 'Passer bénévole' : 'Donner l\'accès bénévole'}</button>}
              {acces !== 'admin' && <button className="ges-mini" disabled={occupe} onClick={() => donnerAcces('admin')}>Passer au bureau</button>}
              {acces && <button className="ges-mini" disabled={occupe} onClick={() => donnerAcces(null)}>Retirer l'accès</button>}
            </div>
          </>
        )}

        <h3>Réserver un panier pour ce foyer</h3>
        {etat === 'suspendue' ? <p className="esp-small">Adhésion suspendue : réactivez-la pour réserver un panier.</p>
        : (etat === 'attente' || etat === 'terminee') && role !== 'admin' ? <p className="esp-small">Adhésion non réglée : seul un membre du bureau peut réserver un panier pour ce foyer.</p>
        : dates.length === 0 ? <p className="esp-small">Aucune distribution à venir.</p> : (
          <div className="ges-row">
            <select value={evt} onChange={(e) => setEvt(e.target.value)} aria-label="Distribution">
              {dates.map((d) => <option key={d.id} value={d.id}>{dateLongue(d.jour)}</option>)}
            </select>
            <button className="ges-btn" disabled={occupe || !evt} onClick={reserver}>Réserver</button>
          </div>
        )}
        {role === 'admin' && (etat === 'attente' || etat === 'terminee') && dates.length > 0 && <p className="esp-small">Adhésion non réglée : en tant que membre du bureau, vous pouvez quand même lui réserver un panier.</p>}
        {msg && <p className={msg.ok ? 'esp-ok' : 'esp-err'} role={msg.ok ? 'status' : 'alert'}>{msg.texte}</p>}

        <h3>Paniers</h3>
        {resas.length === 0 ? <p className="esp-small">Aucun panier pour l'instant.</p> : (
          <ul className="ges-list">
            {resas.map((r) => (
              <li key={r.id}>
                <span className="cap">{dateLongue(r.evenements.jour)}</span>
                <span className="ges-row">
                  <span className={'ges-tag ' + (r.statut === 'retiree' ? 'active' : 'attente')}>{r.statut === 'retiree' ? 'Retiré' : 'Réservé'}</span>
                  {r.statut === 'reservee' && r.evenements.jour >= aujourdhui() && <button className="ges-mini" disabled={occupe} onClick={() => annuler(r.id)}>Annuler</button>}
                </span>
              </li>
            ))}
          </ul>
        )}

        {role === 'admin' && (
          <>
            <h3>Supprimer</h3>
            <p className="esp-small">Efface définitivement ce foyer{f.user_id ? ' et son compte en ligne' : ''}, avec ses réservations et les demandes envoyées par le formulaire. À réserver aux départs et aux demandes de suppression.</p>
            <button className="ges-mini danger" disabled={occupe} onClick={supprimer}>Supprimer cet adhérent</button>
          </>
        )}
      </aside>
    </div>
  )
}

/** E-mail d'un foyer sans compte, modifiable par le bureau. Pour un foyer avec compte, l'e-mail vient du compte. */
function EmailFoyer({ foyer: f, onSaved }: { foyer: Foyer; onSaved: () => Promise<void> }) {
  const [edition, setEdition] = useState(false)
  const [valeur, setValeur] = useState(f.email ?? '')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = valeur.trim().toLowerCase() || null
    setEnvoi(true); setErreur('')
    const champs: Partial<Foyer> = { email }
    // Sans e-mail, plus de rappel par e-mail ; avec un e-mail, on l'active si aucun rappel n'était prévu.
    if (!email && f.rappel === 'email') champs.rappel = f.telephone ? 'sms' : 'aucun'
    if (email && f.rappel === 'aucun') champs.rappel = 'email'
    const { error } = await supabase.from('foyers').update(champs).eq('id', f.id)
    setEnvoi(false)
    if (error) { setErreur(message(error)); return }
    setEdition(false)
    await onSaved()
  }
  if (!edition) return (
    <>
      {f.email ? <a href={`mailto:${f.email}`}>{f.email}</a> : '—'}{' '}
      <button type="button" className="ges-mini" onClick={() => { setValeur(f.email ?? ''); setEdition(true) }}>{f.email ? 'Modifier' : 'Ajouter'}</button>
    </>
  )
  return (
    <form className="ges-row wrap" onSubmit={enregistrer}>
      <input type="email" value={valeur} onChange={(e) => setValeur(e.target.value)} maxLength={120} autoFocus aria-label="E-mail du foyer" placeholder="prenom.nom@exemple.fr" />
      <button className="ges-mini" disabled={envoi}>{envoi ? '…' : 'Enregistrer'}</button>
      <button type="button" className="ges-mini" onClick={() => setEdition(false)}>Annuler</button>
      {erreur && <span className="esp-err" role="alert">{erreur}</span>}
    </form>
  )
}

function ModifierFiche({ foyer: f, onClose, onSaved }: { foyer: Foyer; onClose: () => void; onSaved: () => Promise<void> }) {
  const [rappel, setRappel] = useState<Foyer['rappel']>(f.rappel)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const texte = (k: string) => String(d.get(k) ?? '').trim() || null
    const telephone = texte('telephone')
    const email = f.user_id ? f.email : texte('email')?.toLowerCase() ?? null
    if (ENVOIS_ACTIFS && rappel === 'sms' && !telephone) { setErreur('Indiquez un numéro de portable pour les rappels par SMS.'); return }
    if (ENVOIS_ACTIFS && rappel === 'email' && !email) { setErreur('Indiquez un e-mail pour les rappels par e-mail.'); return }
    const champs: Partial<Foyer> = {
      prenom: texte('prenom') ?? f.prenom,
      nom: texte('nom') ?? f.nom,
      telephone,
      ville: texte('ville'),
      nb_personnes: Number(d.get('nb_personnes')),
      ...(ENVOIS_ACTIFS ? { rappel } : {}),
      adhesion_fin: texte('adhesion_fin'),
    }
    if (!f.user_id) champs.email = email
    setEnvoi(true); setErreur('')
    const { error } = await supabase.from('foyers').update(champs).eq('id', f.id)
    setEnvoi(false)
    if (error) setErreur(message(error))
    else await onSaved()
  }
  return (
    <form className="esp-form" onSubmit={enregistrer}>
      <div className="esp-two">
        <label>Prénom<input name="prenom" required maxLength={80} defaultValue={f.prenom} /></label>
        <label>Nom<input name="nom" required maxLength={80} defaultValue={f.nom} /></label>
      </div>
      <label>Téléphone<input name="telephone" type="tel" maxLength={30} defaultValue={f.telephone ?? ''} /></label>
      {f.user_id
        ? <p className="esp-small">E-mail de connexion : <b>{f.email ?? '—'}</b>. Il se change depuis le compte de l'adhérent.</p>
        : <label>E-mail (facultatif)<input name="email" type="email" maxLength={120} defaultValue={f.email ?? ''} /></label>}
      <div className="esp-two"><ChampVille defaut={f.ville ?? ''} /></div>
      <div className="esp-two">
        <label>Personnes<input name="nb_personnes" type="number" min={1} max={20} defaultValue={f.nb_personnes} required /></label>
        <label>Fin d'adhésion<input name="adhesion_fin" type="date" defaultValue={f.adhesion_fin ?? ''} /></label>
      </div>
      {ENVOIS_ACTIFS && <label>Rappel la veille
        <select value={rappel} onChange={(e) => setRappel(e.target.value as Foyer['rappel'])}>
          <option value="email">Par e-mail</option>
          <option value="sms">Par SMS</option>
          <option value="aucun">Aucun</option>
        </select>
      </label>}
      <div className="ges-row">
        <button className="esp-btn" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>
        <button type="button" className="esp-btn soft" onClick={onClose}>Annuler</button>
      </div>
      {erreur && <p className="esp-err" role="alert">{erreur}</p>}
    </form>
  )
}

function plusUnAn(iso: string): string {
  const d = new Date(iso + 'T12:00:00')
  d.setFullYear(d.getFullYear() + 1)
  return d.toISOString().slice(0, 10)
}

function NouveauFoyer({ onClose, onCreated }: { onClose: () => void; onCreated: () => Promise<void> }) {
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  async function creer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const payee = d.get('payee') === 'on'
    const email = String(d.get('email') ?? '').trim().toLowerCase() || null
    const telephone = String(d.get('telephone') ?? '').trim() || null
    setEnvoi(true)
    let { data: cree, error } = await supabase.from('foyers').insert({
      prenom: String(d.get('prenom')).trim(),
      nom: String(d.get('nom')).trim(),
      email,
      telephone,
      ville: String(d.get('ville') ?? '').trim() || null,
      nb_personnes: Number(d.get('nb_personnes')),
      rappel: email ? 'email' : telephone ? 'sms' : 'aucun',
      statut: payee ? 'actif' : 'en_attente',
      adhesion_fin: payee ? finDansUnAn(aujourdhui()) : null,
    }).select('id').single()
    if (!error && payee && cree) ({ error } = await noterAdhesionPayee(cree.id))
    setEnvoi(false)
    if (error) setErreur(message(error))
    else { await onCreated(); onClose() }
  }
  return (
    <div className="ges-overlay" onClick={onClose}>
      <aside className="ges-drawer" role="dialog" aria-modal="true" aria-label="Ajouter un foyer" onClick={(e) => e.stopPropagation()}>
        <button className="ges-close" onClick={onClose} aria-label="Fermer">×</button>
        <h2>Ajouter un foyer sans compte</h2>
        <p className="esp-small">Pour une personne sans smartphone : l'équipe réserve et pointe ses paniers à sa place. Sa carte se retrouve par son nom ou son numéro.{ENVOIS_ACTIFS && ' Avec un e-mail, elle recevra aussi les rappels et les messages du bureau.'}</p>
        <form className="esp-form" onSubmit={creer}>
          <div className="esp-two">
            <label>Prénom<input name="prenom" required maxLength={80} /></label>
            <label>Nom<input name="nom" required maxLength={80} /></label>
          </div>
          <div className="esp-two">
            <label>E-mail (facultatif)<input name="email" type="email" maxLength={120} autoComplete="off" /></label>
            <label>Téléphone (facultatif)<input name="telephone" type="tel" maxLength={30} /></label>
          </div>
          <div className="esp-two"><ChampVille /></div>
          <label>Personnes dans le foyer<input name="nb_personnes" type="number" min={1} max={20} defaultValue={1} required /></label>
          <label className="ges-check"><input type="checkbox" name="payee" defaultChecked /> Adhésion de 15 € réglée : activer pour un an</label>
          <button className="esp-btn" disabled={envoi}>Ajouter</button>
          {erreur && <p className="esp-err" role="alert">{erreur}</p>}
        </form>
      </aside>
    </div>
  )
}

/** Mot de passe facile à dicter au téléphone : un mot, un tiret, quatre chiffres. */
function motDePasseLisible(): string {
  const mots = ['Panier', 'Tomate', 'Carotte', 'Poireau', 'Navet', 'Pomme', 'Cerise', 'Radis', 'Melon', 'Fraise']
  const n = new Uint32Array(2)
  crypto.getRandomValues(n)
  return `${mots[n[0] % mots.length]}-${String(n[1] % 10000).padStart(4, '0')}`
}

function MotDePasse({ foyer }: { foyer: Foyer }) {
  const [ouvert, setOuvert] = useState(false)
  const [mdp, setMdp] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null)
  async function enregistrer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setEnvoi(true); setMsg(null)
    const { error } = await supabase.rpc('bureau_mot_de_passe', { foyer: foyer.id, mot_de_passe: mdp })
    setEnvoi(false)
    setMsg(error ? { ok: false, texte: message(error) } : { ok: true, texte: `C'est fait. Donnez ce mot de passe à ${foyer.prenom} : ${mdp}. Son compte est aussi activé.` })
  }
  if (!ouvert) return <button className="esp-btn soft" onClick={() => { setMdp(motDePasseLisible()); setOuvert(true); setMsg(null) }}>Donner un nouveau mot de passe</button>
  return (
    <form className="esp-form" onSubmit={enregistrer}>
      <h3>Nouveau mot de passe</h3>
      <p className="esp-small">Pour un adhérent qui a oublié son mot de passe ou dont le compte n'est pas activé. Communiquez-le-lui de vive voix ou par téléphone ; il pourra se connecter avec {foyer.email ?? 'son e-mail'}.</p>
      <label>Mot de passe<input value={mdp} onChange={(e) => setMdp(e.target.value)} minLength={8} required autoComplete="off" /></label>
      <div className="ges-row">
        <button className="esp-btn" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer ce mot de passe'}</button>
        <button type="button" className="esp-btn soft" onClick={() => setOuvert(false)}>Fermer</button>
      </div>
      {msg && <p className={msg.ok ? 'esp-ok' : 'esp-err'} role={msg.ok ? 'status' : 'alert'}>{msg.texte}</p>}
    </form>
  )
}
