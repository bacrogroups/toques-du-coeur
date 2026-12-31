// Dépôt d'une demande depuis le formulaire public, après vérification du captcha.
// Le public n'a plus le droit d'écrire directement dans la table : tout passe par ici.
// Secret attendu : TURNSTILE_SECRET. À déployer sans vérification de JWT (visiteurs non connectés).
import { createClient } from 'npm:@supabase/supabase-js@2'

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info' }
const reponse = (status: number, corps: unknown) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return reponse(405, { erreur: 'Méthode refusée.' })
  const secret = Deno.env.get('TURNSTILE_SECRET')
  if (!secret) return reponse(503, { erreur: 'Captcha non configuré.' })

  let d: Record<string, unknown>
  try { d = await req.json() } catch { return reponse(400, { erreur: 'Demande illisible.' }) }
  if (!d || typeof d !== 'object' || typeof d.jeton !== 'string' || !d.jeton) return reponse(400, { erreur: 'Vérification manquante.' })

  const verif = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret, response: d.jeton }),
  }).then((r) => r.json()).catch(() => null)
  if (!verif) return reponse(502, { erreur: 'Vérification indisponible.' })
  if (verif.success !== true) return reponse(403, { erreur: 'Vérification refusée.' })

  const texte = (k: string) => (typeof d[k] === 'string' ? (d[k] as string).trim() || null : null)
  const base = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  // Les longueurs et la limite de 5 demandes par heure sont contrôlées par la base.
  const { error } = await base.from('demandes').insert({
    prenom: texte('prenom'), nom: texte('nom'), email: texte('email'), telephone: texte('telephone'),
    ville: texte('ville'), souhait: texte('souhait'), message: texte('message'),
  })
  if (error) return reponse(error.code === '42501' ? 429 : 400, { erreur: 'Demande refusée.' })
  return reponse(200, { ok: true })
})
