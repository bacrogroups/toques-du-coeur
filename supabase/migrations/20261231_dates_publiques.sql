-- Prochaines dates visibles sur l'accueil, sans compte.
-- La table reste fermée aux visiteurs : seuls le type, le jour, les heures et le lieu des distributions sortent.
-- Le lieu d'un marché n'est jamais donné, ni la note, ni le nombre de paniers.
create or replace function public.prochaines_dates()
returns table (type text, jour date, heure_debut time, heure_fin time, lieu text)
language sql stable security definer set search_path = '' as
$$
  select e.type, e.jour, e.heure_debut, e.heure_fin, case when e.type = 'distribution' then e.lieu end
  from public.evenements e
  where e.publie and (e.jour + e.heure_fin) >= (now() at time zone 'Europe/Paris')
  order by e.jour, e.heure_debut
  limit 3
$$;
revoke all on function public.prochaines_dates() from public;
grant execute on function public.prochaines_dates() to anon, authenticated;
