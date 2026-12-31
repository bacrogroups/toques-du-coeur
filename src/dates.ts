// Mise en forme des dates, à part pour que l'accueil n'embarque pas la bibliothèque Supabase.

/** « 1 janvier » s'écrit « 1er janvier ». */
const premier = (s: string) => s.replace(/(^|\s)1 (?=\p{L})/u, '$11er ')

export const dateLongue = (iso: string) =>
  premier(new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))

export const dateCourte = (iso: string) =>
  premier(new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))

export const heure = (t: string) => t.slice(0, 5).replace(/^0/, '').replace(':', '\u00a0h\u00a0').replace('\u00a0h\u00a000', '\u00a0h')
