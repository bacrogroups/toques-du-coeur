import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { message, supabase } from './supabase'

/** Identifiant de l'application à code si cette session doit encore donner son code, sinon null. */
export async function codeAttendu(): Promise<string | null> {
  const { data: niveau } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (niveau?.currentLevel === 'aal2') return null
  const { data, error } = await supabase.auth.mfa.listFactors()
  if (error) throw error
  return data.totp[0]?.id ?? null
}

function erreurCode(e: unknown): string {
  const m = message(e)
  if (/invalid totp|invalid.*code|expired/i.test(m)) return 'Ce code n\'est pas bon ou a expiré. Attendez le suivant et réessayez.'
  if (/rate limit|too many/i.test(m)) return 'Trop d\'essais d\'un coup. Patientez quelques minutes.'
  return m
}

function ChampCode() {
  return <label>Code à 6 chiffres<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus /></label>
}

const lireCode = (f: HTMLFormElement) => String(new FormData(f).get('code')).replace(/\s/g, '')

/** Deuxième étape de la connexion : le code affiché sur le téléphone. */
export function CodeConnexion({ facteur, espace, onDone }: { facteur: string; espace: string; onDone?: () => void }) {
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState('')
  async function verifier(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const code = lireCode(e.currentTarget)
    setEnvoi(true); setErreur('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: facteur, code })
    setEnvoi(false)
    if (error) setErreur(erreurCode(error))
    else onDone?.()
  }
  return (
    <main className="esp-main">
      <section className="esp-card">
        <span className="eyebrow">{espace}</span>
        <h1>Votre code</h1>
        <form onSubmit={verifier} className="esp-form">
          <p>Ouvrez l'application à codes de votre téléphone et recopiez le code des Toqués du Cœur.</p>
          <ChampCode />
          <button className="esp-btn" disabled={envoi}>{envoi ? 'Un instant…' : 'Valider'}</button>
          {erreur && <p className="esp-err" role="alert">{erreur}</p>}
        </form>
        <p className="esp-small">Téléphone perdu ou changé ? Demandez à un autre membre du bureau de désactiver votre double authentification dans la page Équipe.</p>
        <button className="esp-btn soft" onClick={() => supabase.auth.signOut()}>Me déconnecter</button>
      </section>
    </main>
  )
}

/** Page « Ma sécurité » de la gestion : activer ou retirer la double authentification de son compte. */
export default function DoubleAuth() {
  const [actif, setActif] = useState<string | null | undefined>(undefined)
  const [nouveau, setNouveau] = useState<{ id: string; qr: string; secret: string } | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [etat, setEtat] = useState<{ ok: boolean; texte: string } | null>(null)

  const charger = useCallback(async () => {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) { setEtat({ ok: false, texte: message(error) }); return }
    setActif(data.totp[0]?.id ?? null)
  }, [])
  useEffect(() => { void charger() }, [charger])

  async function commencer() {
    setEnvoi(true); setEtat(null)
    // Une activation abandonnée en route laisse un essai non validé : on repart de zéro.
    const { data: liste } = await supabase.auth.mfa.listFactors()
    for (const f of liste?.all ?? []) if (f.status === 'unverified') await supabase.auth.mfa.unenroll({ factorId: f.id })
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Téléphone', issuer: 'Les Toqués du Cœur' })
    setEnvoi(false)
    if (error) setEtat({ ok: false, texte: message(error) })
    else setNouveau({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
  }
  async function valider(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!nouveau) return
    const code = lireCode(e.currentTarget)
    setEnvoi(true); setEtat(null)
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: nouveau.id, code })
    setEnvoi(false)
    if (error) { setEtat({ ok: false, texte: erreurCode(error) }); return }
    setNouveau(null)
    setEtat({ ok: true, texte: 'C\'est activé. Un code vous sera demandé à chaque connexion à la gestion.' })
    await charger()
  }
  async function retirer() {
    if (!actif || !window.confirm('Retirer la double authentification ? Votre mot de passe suffira de nouveau pour ouvrir la gestion.')) return
    setEnvoi(true); setEtat(null)
    const { error } = await supabase.auth.mfa.unenroll({ factorId: actif })
    setEnvoi(false)
    setEtat(error ? { ok: false, texte: message(error) } : { ok: true, texte: 'Double authentification retirée.' })
    await charger()
  }

  return (
    <>
      <div className="ges-head"><h1>Ma sécurité</h1></div>
      {etat && <p className={etat.ok ? 'esp-ok' : 'esp-err'} role={etat.ok ? 'status' : 'alert'}>{etat.texte}</p>}
      <section className="ges-card">
        <h2>Double authentification</h2>
        <p className="esp-small">En plus du mot de passe, un code affiché sur votre téléphone. Même si quelqu'un trouve votre mot de passe, il ne peut pas ouvrir les fiches des familles.</p>
        {actif === undefined ? <p className="esp-small">Chargement…</p> : actif ? (
          <>
            <p><span className="ges-tag active">Activée</span></p>
            <button className="ges-mini danger" disabled={envoi} onClick={retirer}>Retirer</button>
          </>
        ) : nouveau ? (
          <form className="esp-form" onSubmit={valider}>
            <p>1. Installez une application à codes sur votre téléphone (Google Authenticator, Microsoft Authenticator…).</p>
            <p>2. Dans l'application, scannez ce QR code :</p>
            <img src={nouveau.qr} alt="QR code à scanner avec l'application à codes" width={260} height={260} style={{ background: '#fff', padding: 8, borderRadius: 12 }} />
            <p className="esp-small">Impossible de scanner ? Saisissez cette clé dans l'application : <b style={{ overflowWrap: 'anywhere' }}>{nouveau.secret}</b></p>
            <p>3. Recopiez le code affiché :</p>
            <ChampCode />
            <button className="esp-btn" disabled={envoi}>{envoi ? 'Un instant…' : 'Activer'}</button>
            <button type="button" className="esp-btn soft" onClick={() => { setNouveau(null); setEtat(null) }}>Annuler</button>
          </form>
        ) : <button className="esp-btn" disabled={envoi} onClick={commencer}>{envoi ? 'Un instant…' : 'Activer la double authentification'}</button>}
      </section>
    </>
  )
}
