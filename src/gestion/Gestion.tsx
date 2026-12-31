import { useEffect, useState, type ReactNode } from 'react'
import { Connexion, NouveauMotDePasse, useSession } from '../adherent/Connexion'
import DoubleAuth, { CodeConnexion, codeAttendu } from '../adherent/DoubleAuth'
import { supabase, type Evenement } from '../adherent/supabase'
import type { Role } from './outils'
import Tableau from './Tableau'
import Adherents from './Adherents'
import Demandes from './Demandes'
import Distributions from './Distributions'
import Collectivites from './Collectivites'
import Planning from './Planning'
import Messages from './Messages'
import Statistiques from './Statistiques'
import Equipe from './Equipe'
import '../adherent/espace.css'
import './gestion.css'

export type Page = 'tableau' | 'demandes' | 'adherents' | 'distributions' | 'collectivites' | 'planning' | 'messages' | 'statistiques' | 'equipe' | 'securite'

/** Cinq entrées de menu ; les pages d'une même entrée se suivent en onglets. */
const MENU: { label: string; icone: string; pages: { id: Page; label: string; admin?: boolean }[] }[] = [
  { label: 'Accueil', icone: '🏠', pages: [{ id: 'tableau', label: 'Accueil' }] },
  { label: 'Distributions', icone: '🧺', pages: [{ id: 'distributions', label: 'Dates' }, { id: 'planning', label: 'Bénévoles' }] },
  { label: 'Adhérents', icone: '👥', pages: [{ id: 'adherents', label: 'Adhérents' }, { id: 'demandes', label: 'Demandes' }] },
  { label: 'Collectivités', icone: '🏛️', pages: [{ id: 'collectivites', label: 'Collectivités' }] },
  { label: 'Plus', icone: '⚙️', pages: [{ id: 'messages', label: 'Messages', admin: true }, { id: 'statistiques', label: 'Statistiques' }, { id: 'equipe', label: 'Équipe', admin: true }, { id: 'securite', label: 'Sécurité' }] },
]
const PAGES = MENU.flatMap((m) => m.pages)

export default function Gestion() {
  const { session, reinitialisation, finReinitialisation } = useSession()
  const [role, setRole] = useState<Role | null | undefined>(undefined)
  const [facteur, setFacteur] = useState<string | null>(null)
  const [panne, setPanne] = useState(false)
  useEffect(() => { document.title = 'Gestion · Les Toqués du Cœur' }, [])
  useEffect(() => {
    if (!session) { setRole(undefined); setFacteur(null); setPanne(false); return }
    void (async () => {
      try {
        const attendu = await codeAttendu()
        setPanne(false)
        setFacteur(attendu)
        if (attendu) { setRole(null); return }
        setRole((r) => r ?? undefined)
      } catch { setPanne(true); return }
      const [{ data: equipe }, { data: admin }] = await Promise.all([supabase.rpc('est_equipe'), supabase.rpc('est_admin')])
      setRole(admin ? 'admin' : equipe ? 'benevole' : null)
    })()
  }, [session])

  let contenu: ReactNode
  if (session && panne && role === undefined) contenu = (
    <main className="esp-main"><p className="esp-err" role="alert">Connexion impossible pour le moment. Vérifiez votre réseau, puis rechargez la page.</p>
      <button className="esp-btn soft" onClick={() => supabase.auth.signOut()}>Me déconnecter</button></main>
  )
  else if (session === undefined || (session && role === undefined && !reinitialisation)) contenu = <main className="esp-main"><p className="esp-wait" role="status">Chargement…</p></main>
  else if (session && reinitialisation) contenu = <NouveauMotDePasse espace="Espace gestion" onDone={finReinitialisation} />
  else if (!session) contenu = <Connexion espace="Espace gestion" />
  else if (facteur) contenu = <CodeConnexion espace="Espace gestion" facteur={facteur} />
  else if (!role) contenu = (
    <main className="esp-main">
      <section className="esp-card">
        <span className="eyebrow">Espace gestion</span>
        <h1>Accès réservé à l'équipe</h1>
        <p>Votre compte n'a pas encore accès à la gestion. Demandez à un membre du bureau de vous ajouter dans l'équipe.</p>
        <a className="esp-btn" href="/adherent">Aller à mon espace adhérent</a>
        <button className="esp-btn soft" onClick={() => supabase.auth.signOut()}>Me déconnecter</button>
      </section>
    </main>
  )
  else return <Interface role={role} email={session.user.email ?? ''} userId={session.user.id} />

  return (
    <div className="esp">
      <header className="esp-top">
        <a href="/" aria-label="Retour au site"><img src="/assets/logo.png" alt="Les Toqués du Cœur" /></a>
        <span>Gestion</span>
      </header>
      {contenu}
    </div>
  )
}

function pageDepuisUrl(): Page {
  const h = window.location.hash.slice(1) as Page
  return PAGES.some((p) => p.id === h) ? h : 'tableau'
}

function Interface({ role, email, userId }: { role: Role; email: string; userId: string }) {
  const [page, setPage] = useState<Page>(pageDepuisUrl)
  useEffect(() => {
    const ecoute = () => setPage(pageDepuisUrl())
    window.addEventListener('hashchange', ecoute)
    return () => window.removeEventListener('hashchange', ecoute)
  }, [])
  // Date à ouvrir directement en arrivant sur « Distributions » depuis l'accueil.
  const [dateOuverte, setDateOuverte] = useState<Evenement | null>(null)
  const aller = (p: Page, date?: Evenement) => { setDateOuverte(date ?? null); window.location.hash = p; window.scrollTo(0, 0) }
  const menu = MENU.map((m) => ({ ...m, pages: m.pages.filter((x) => !x.admin || role === 'admin') }))
  const p = menu.some((m) => m.pages.some((x) => x.id === page)) ? page : 'tableau'
  const groupe = menu.find((m) => m.pages.some((x) => x.id === p))!
  const [nouvelles, setNouvelles] = useState(0)
  useEffect(() => {
    void supabase.from('demandes').select('id', { count: 'exact', head: true }).eq('statut', 'nouvelle').then(({ count }) => setNouvelles(count ?? 0))
  }, [page])

  return (
    <div className="ges">
      <aside className="ges-side">
        <a href="/" className="ges-logo" aria-label="Retour au site"><img src="/assets/logo.png" alt="Les Toqués du Cœur" /></a>
        <nav aria-label="Gestion">
          {menu.map((m) => (
            <a key={m.label} href={'#' + m.pages[0].id} onClick={() => setDateOuverte(null)} aria-current={m === groupe ? 'page' : undefined}>
              <span aria-hidden="true">{m.icone}</span>{m.label}
              {nouvelles > 0 && m.pages.some((x) => x.id === 'demandes') && <b className="ges-count" aria-label={`${nouvelles} demande${nouvelles > 1 ? 's' : ''} à traiter`}>{nouvelles}</b>}
            </a>
          ))}
        </nav>
        <div className="ges-me">
          <span>{email}</span>
          <b>{role === 'admin' ? 'Bureau' : 'Bénévole'}</b>
          <a href="/adherent">Mon espace adhérent</a>
          <button onClick={() => supabase.auth.signOut()}>Me déconnecter</button>
        </div>
      </aside>
      <main className="ges-main">
        {groupe.pages.length > 1 && (
          <nav className="ges-onglets" aria-label={groupe.label}>
            {groupe.pages.map((x) => (
              <a key={x.id} href={'#' + x.id} onClick={() => setDateOuverte(null)} aria-current={p === x.id ? 'page' : undefined}>{x.label}{x.id === 'demandes' && nouvelles > 0 ? ` (${nouvelles})` : ''}</a>
            ))}
          </nav>
        )}
        {p === 'tableau' && <Tableau role={role} aller={aller} />}
        {p === 'demandes' && <Demandes role={role} />}
        {p === 'adherents' && <Adherents role={role} />}
        {p === 'distributions' && <Distributions key={dateOuverte?.id ?? 'liste'} role={role} date={dateOuverte} />}
        {p === 'collectivites' && <Collectivites role={role} />}
        {p === 'planning' && <Planning role={role} userId={userId} />}
        {p === 'messages' && <Messages />}
        {p === 'statistiques' && <Statistiques />}
        {p === 'equipe' && <Equipe userId={userId} />}
        {p === 'securite' && <DoubleAuth />}
      </main>
    </div>
  )
}
