import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { useCountUp, useMotion } from './motion'
import { dateLongue, heure } from './dates'
import { BasketScene, MarketScene, SharedDefs } from './scenes'
import ChampVille from './ChampVille'
import Captcha from './Captcha'

const FACEBOOK = 'https://www.facebook.com/profile.php?id=61570108281468'
const FICHE = '/fiche-adhesion.pdf'
const EMAIL = 'lestoquesducoeur@gmail.com'
const TEL = '06 45 84 22 15'
const ADHESION = 15
// Même projet Supabase que les espaces (clé publiable, les règles RLS n'autorisent que le dépôt).
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://gevmfeqxdrfcgdwsplyz.supabase.co'
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_8mqD6ooogCfXlBrGX_anQg_n_1mTjmZ'
const PANIER = 5

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

function Nav() {
  return (
    <header className="nav">
      <a className="brand" href="#top" aria-label="Les Toqués du Cœur, accueil">
        <img src="/assets/logo.png" alt="Les Toqués du Cœur" />
      </a>
      <nav aria-label="Navigation principale">
        <a href="#dates">Les dates</a>
        <a className="opt-xs" href="#panier">Le panier</a>
        <a className="opt" href="#actions">Nos actions</a>
        <a href="/adherent">Mon espace</a>
        <a className="pill sm" href="#adhesion">Adhérer</a>
      </nav>
    </header>
  )
}

function Hero() {
  return (
    <section className="hero" id="top">
        <div className="hero-copy">
          <span className="eyebrow">Association à Harnes et à Masny</span>
          <h1>La cuisine au service de la <em>solidarité</em></h1>
          <p className="body">
            Nous voulons rendre la vie plus douce aux enfants malades, handicapés ou en situation de précarité.
            Nous leur offrons, à eux et à leurs familles, des moments de partage et de bonheur, et nous aidons
            concrètement les adultes qui en ont besoin.
          </p>
          <div className="row">
            <a className="pill" href="#dates">Voir les prochaines dates</a>
            <a className="pill soft" href="#adhesion">Comment adhérer</a>
          </div>
          <p className="partners">Avec Habitat Solidaire, Masny Info, le CCAS de Harnes, la Ville de Masny et le Secours populaire.</p>
        </div>
        <div className="hero-art">
          <div className="hero-photo"><img src="/assets/paniers.jpg" alt="Des barquettes de tomates et des cagettes prêtes pour la distribution" /></div>
          <span className="badge one"><span><b>{PANIER} €</b>le panier</span></span>
          <span className="badge two"><span><b>2</b>villes</span></span>
        </div>
    </section>
  )
}

type DatePublique = { type: 'distribution' | 'marche'; jour: string; heure_debut: string; heure_fin: string; lieu: string | null }

/** Les prochaines dates, visibles sans compte (fonction SQL `prochaines_dates` : type, jour, heures et lieu des distributions). */
function Dates() {
  const [dates, setDates] = useState<DatePublique[] | 'panne' | null>(null)
  useEffect(() => {
    fetch(`${SUPABASE_URL}/rest/v1/rpc/prochaines_dates`, {
      method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}',
    })
      .then(async (r) => { if (!r.ok) throw new Error(String(r.status)); setDates(await r.json()) })
      .catch(() => setDates('panne'))
  }, [])
  const facebook = <a href={FACEBOOK} target="_blank" rel="noopener">notre page Facebook</a>
  return (
    <section className="bloc dates" id="dates">
      <div className="bloc-tete">
        <span className="eyebrow">Prochaines dates</span>
        <h2>Quand et où nous trouver.</h2>
      </div>
      {dates === null ? <p className="body" role="status">Chargement des dates…</p>
        : dates === 'panne' ? <p className="dates-vide">Les dates ne s'affichent pas pour le moment. Elles sont aussi sur {facebook}, ou au <a href="tel:+33645842215">{TEL}</a>.</p>
        : dates.length === 0 ? <p className="dates-vide">La prochaine date n'est pas encore fixée. Elle paraîtra ici et sur {facebook}.</p>
        : (
          <ul className="dates-liste">
            {dates.map((d) => (
              <li key={d.type + d.jour + d.heure_debut} className={d.type}>
                <span className={'eyebrow' + (d.type === 'marche' ? ' green' : '')}>{d.type === 'marche' ? 'Marché solidaire' : 'Distribution de paniers'}</span>
                <h3>{dateLongue(d.jour)}</h3>
                <p>De {heure(d.heure_debut)} à {heure(d.heure_fin)}{d.lieu && <><br />{d.lieu}</>}{d.type === 'marche' && <><br />Réservé aux adhérents</>}</p>
              </li>
            ))}
          </ul>
        )}
      <div className="dates-pied">
        <p><strong>Les paniers se réservent.</strong> Pensez à votre sac : les cagettes restent sur place.</p>
        <a className="pill" href="/adherent">Réserver mon panier</a>
      </div>
    </section>
  )
}

function Panier() {
  const produits = ['Pommes de terre', 'Carottes', 'Lait', 'Conserves', 'Légumes', 'Chou-fleur', 'Fruits']
  return (
    <section className="bloc duo panier" id="panier">
      <div className="bloc-texte">
        <span className="eyebrow">Le panier solidaire</span>
        <h2>Un panier de courses pour {PANIER} €.</h2>
        <ul className="produits" aria-label="Exemple de panier">{produits.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="body"><strong>Le contenu change selon les dons et les arrivages.</strong> C'est un panier par foyer et par semaine, sur réservation. Les adhérents passent en priorité.</p>
      </div>
      <div className="dessin" data-play><BasketScene /></div>
    </section>
  )
}

function Marche() {
  return (
    <section className="bloc duo marche" id="marche">
      <div className="bloc-texte">
        <span className="eyebrow green">Le marché solidaire</span>
        <h2>Un marché éphémère, à tout petits prix.</h2>
        <p className="body">Le temps d'une matinée, nous déballons un petit marché en plus des paniers. On y trouve bien plus de produits, à des prix très bas : chacun prend ce qu'il lui faut pour compléter son panier.</p>
      </div>
      <div className="dessin" data-play><MarketScene /></div>
    </section>
  )
}

function Actions() {
  const items: [string, string, string][] = [
    ['/assets/distribution.jpg', 'Paniers solidaires', `Des paniers à ${PANIER} € pour les familles, les personnes seules, les étudiants et les retraités.`],
    ['/assets/marche.jpg', 'Collecte et dons', 'Nous évitons le gaspillage et redistribuons, avec le CCAS de Harnes ou les Restos du Cœur de Masny.'],
    ['/assets/cuisine.jpg', 'Ateliers cuisine', "On cuisine ensemble, puis on passe à table. Par exemple pour la Semaine Bleue, aux Galibots."],
    ['/assets/repas.jpg', 'Repas solidaires', "Le dîner de la Saint-Valentin avec le Secours populaire, ou le barbecue des quartiers d'été."],
  ]
  return (
    <section className="bloc actions" id="actions">
      <div className="bloc-tete">
        <span className="eyebrow sun">Nos actions</span>
        <h2>Quatre façons d'aider.</h2>
      </div>
      <ul className="cartes">
        {items.map(([src, t, texte]) => (
          <li key={t}>
            <img src={src} alt="" width={800} height={1067} loading="lazy" decoding="async" />
            <div><h3>{t}</h3><p>{texte}</p></div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Stat({ to, suffix = '', label, d }: { to: number; suffix?: string; label: string; d: number }) {
  const { ref, value } = useCountUp(to)
  return <div className="stat" data-reveal style={delay(d)}><b ref={ref}>{(to < 100 ? to : value).toLocaleString('fr-FR')}{suffix}</b><span>{label}</span></div>
}

function Chiffres() {
  return (
    <section className="chiffres">
      <Stat d={0} to={PANIER} suffix=" €" label="le panier solidaire" />
      <Stat d={80} to={ADHESION} suffix=" €" label="l'adhésion, par an et par foyer" />
      <Stat d={160} to={140} label="personnes environ au dîner solidaire de la Saint-Valentin" />
      <Stat d={240} to={1200} label="sapins à 1 € distribués pour Noël, avec Habitat Solidaire" />
    </section>
  )
}

const SOUHAITS = ["Poser une question sur l'adhésion", 'Réserver un panier solidaire', 'Devenir bénévole', 'Faire un don', 'Louer des tables et bancs', 'Proposer un partenariat', 'Autre']

/** L'adhésion se fait sur papier ; le formulaire sert à toutes les autres demandes. */
function Adhesion() {
  const [state, setState] = useState<'idle' | 'sending' | 'ok' | 'err'>('idle')
  const [envois, setEnvois] = useState(0)
  const [jeton, setJeton] = useState<string | null>(null)
  const [essai, setEssai] = useState(0)
  const [panne, setPanne] = useState(false)
  // Le captcha n'est chargé que si la personne commence à remplir le formulaire.
  const [commence, setCommence] = useState(false)
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    if (data.get('bot-field')) { setState('ok'); form.reset(); return }
    const champ = (k: string) => String(data.get(k) ?? '').trim() || null
    setState('sending')
    try {
      // La demande est enregistrée dans la base, pour apparaître dans l'espace gestion.
      const res = await fetch(`${SUPABASE_URL}/functions/v1/deposer-demande`, {
        method: 'POST',
        headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ prenom: champ('prenom'), nom: champ('nom'), email: champ('email'), telephone: champ('telephone'), ville: champ('ville'), souhait: champ('souhait'), message: champ('message'), jeton }),
      })
      if (!res.ok) throw new Error(String(res.status))
      setState('ok')
      form.reset()
      setEnvois((n) => n + 1)
    } catch {
      setState('err')
    } finally {
      setEssai((n) => n + 1)
    }
  }
  return (
    <section className="adhesion" id="adhesion">
      <div className="adh-copy" data-reveal>
        <span className="eyebrow">Adhérer</span>
        <h2>Comment nous rejoindre.</h2>
        <p className="body">L'adhésion aux paniers solidaires se fait uniquement sur papier.</p>
        <ol className="adh-etapes">
          <li><b>Remplissez la fiche</b>, une seule par foyer. Pas d'imprimante ? Appelez-nous au <a href="tel:+33645842215">{TEL}</a>.</li>
          <li><b>Donnez-la-nous</b> à une distribution. Nous regardons chaque demande avec discrétion et bienveillance.</li>
          <li><b>Réglez l'adhésion</b> si votre demande est acceptée : {ADHESION} € par an et par foyer. Ensuite, chaque panier retiré coûte {PANIER} €.</li>
        </ol>
        <a className="pill" href={FICHE} target="_blank" rel="noopener">Ouvrir la fiche d'adhésion</a>
        <p className="note">Un don ouvre droit à une réduction d'impôt de 66 % : si vous donnez 30 €, il ne vous en coûte que 10,20 €. Nous vous remettons un reçu fiscal.</p>
        <p className="note">Une fête, une kermesse ? Nous louons des tables et des bancs en bois, et 100 % des bénéfices financent nos actions.</p>
      </div>
      <form onSubmit={onSubmit} onFocus={() => setCommence(true)} data-reveal style={delay(120)}>
        <h3>Nous écrire</h3>
        <p className="hp"><label>Ne pas remplir <input name="bot-field" tabIndex={-1} autoComplete="off" /></label></p>
        <div className="row2">
          <label>Prénom<input name="prenom" required maxLength={80} autoComplete="given-name" /></label>
          <label>Nom<input name="nom" required maxLength={80} autoComplete="family-name" /></label>
        </div>
        <div className="row2">
          <label>E-mail<input name="email" type="email" required autoComplete="email" /></label>
          <label>Téléphone (facultatif)<input name="telephone" type="tel" maxLength={30} autoComplete="tel" /></label>
        </div>
        <div className="row2">
          <ChampVille key={envois} />
        </div>
        <label>Je souhaite
          <select name="souhait">{SOUHAITS.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        <label>Votre message<textarea name="message" rows={3} maxLength={3000} /></label>
        {commence && <Captcha key={essai} onJeton={(j) => { setJeton(j); if (j) setPanne(false) }} onPanne={() => setPanne(true)} />}
        {panne && <p className="msg" role="alert">La vérification anti-robot ne se charge pas. Rechargez la page ou appelez le {TEL}.</p>}
        <button className="pill" type="submit" disabled={state === 'sending' || !jeton}>{state === 'sending' ? 'Envoi…' : 'Envoyer ma demande'}</button>
        {state === 'ok' && <p className="msg" role="status">Merci ! Votre demande est bien reçue, nous vous recontactons très vite.</p>}
        {state === 'err' && <p className="msg" role="alert">L'envoi a échoué. Écrivez-nous à {EMAIL} ou appelez le {TEL}.</p>}
        <p className="legal">Vos informations servent uniquement à vous répondre. <a href="/mentions-legales#confidentialite">Confidentialité et vos droits</a></p>
      </form>
    </section>
  )
}

function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="foot-top">
        <div><b>Nous trouver</b><p>64 rue Charles Debarge<br />62440 Harnes</p><p>Paniers à Masny : 49C rue de la Fabrique, cour des Galibots, chez Habitat Solidaire</p></div>
        <div><b>Nous écrire</b><p><a href={`mailto:${EMAIL}`}>{EMAIL}</a><br /><a href="tel:+33645842215">{TEL}</a></p></div>
        <div><b>Nous suivre</b><p><a href={FACEBOOK} target="_blank" rel="noopener">Facebook</a></p></div>
        <div><b>Collectivités</b><p>Mairies, CCAS, écoles : <a href="/collectivite">commandez des paniers</a> et suivez vos commandes.</p></div>
      </div>
      <p className="mega" data-reveal>Les Toqués du Cœur</p>
      <p className="credit">© {new Date().getFullYear()} Association loi 1901 d'intérêt général · Photos : Les Toqués du Cœur · Site créé par Studio Instinct · <a href="/mentions-legales">Mentions légales et confidentialité</a></p>
    </footer>
  )
}

export default function App() {
  useMotion()
  return (
    <>
      <SharedDefs />
      <Nav />
      <main>
        <Hero />
        <Dates />
        <Panier />
        <Marche />
        <Actions />
        <Chiffres />
        <Adhesion />
      </main>
      <Footer />
    </>
  )
}
