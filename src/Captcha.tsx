import { useEffect, useRef } from 'react'

// Clé publique du captcha Cloudflare Turnstile (la clé secrète est dans Supabase).
const CLE_SITE = import.meta.env.VITE_TURNSTILE_CLE ?? '0x4AAAAAAHLEB85247zdoszg'

type Turnstile = { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void }
declare global { interface Window { turnstile?: Turnstile } }

let chargement: Promise<Turnstile> | null = null
function charger(): Promise<Turnstile> {
  return (chargement ??= new Promise<Turnstile>((ok, ko) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => (window.turnstile ? ok(window.turnstile) : ko(new Error('captcha')))
    s.onerror = () => { chargement = null; s.remove(); ko(new Error('captcha')) }
    document.head.appendChild(s)
  }))
}

/**
 * Vérification anti-robot. `onJeton` reçoit le jeton, ou null quand il expire.
 * Un jeton ne sert qu'une fois : changer la `key` du composant après chaque envoi pour en obtenir un autre.
 */
export default function Captcha({ onJeton, onPanne }: { onJeton: (jeton: string | null) => void; onPanne: () => void }) {
  const boite = useRef<HTMLDivElement>(null)
  const retour = useRef({ onJeton, onPanne })
  retour.current = { onJeton, onPanne }
  useEffect(() => {
    let id: string | undefined
    let fini = false
    retour.current.onJeton(null)
    charger().then((t) => {
      if (fini || !boite.current) return
      id = t.render(boite.current, {
        sitekey: CLE_SITE, language: 'fr', theme: 'light', size: 'flexible',
        callback: (j: string) => retour.current.onJeton(j),
        'expired-callback': () => retour.current.onJeton(null),
        'error-callback': () => { retour.current.onJeton(null); retour.current.onPanne() },
      })
    }, () => { if (!fini) retour.current.onPanne() })
    return () => { fini = true; if (id) window.turnstile?.remove(id) }
  }, [])
  return <div ref={boite} style={{ minHeight: 65 }} />
}
