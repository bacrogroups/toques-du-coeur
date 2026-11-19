-- Le bureau peut réserver un panier pour un foyer dont l'adhésion n'est pas
-- (encore) réglée : en attente ou expirée. Les bénévoles et les adhérents
-- gardent la règle habituelle. Un foyer suspendu reste bloqué pour tout le monde.
create or replace function public.reserver_panier(evt uuid, pour_foyer uuid default null)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  f public.foyers;
  e public.evenements;
  r public.reservations;
  par_bureau boolean := false;
begin
  if pour_foyer is not null then
    if not public.est_equipe() then raise exception 'Réservé à l''équipe.'; end if;
    select * into f from public.foyers where id = pour_foyer;
    if f.id is null then raise exception 'Ce foyer n''existe pas.'; end if;
    par_bureau := public.est_admin();
  else
    select * into f from public.foyers where user_id = auth.uid();
    if f.id is null then raise exception 'Complétez d''abord votre profil.'; end if;
  end if;
  if f.statut = 'suspendu' then
    raise exception '%', case when pour_foyer is null then 'Votre adhésion est suspendue. Contactez le bureau.' else 'L''adhésion de ce foyer est suspendue. Réactivez-la d''abord.' end;
  end if;
  if not par_bureau and (f.statut <> 'actif' or f.adhesion_fin is null or f.adhesion_fin < current_date) then
    raise exception '%', case
      when pour_foyer is null then 'Votre adhésion n''est pas encore active.'
      else 'L''adhésion de ce foyer n''est pas active. Seul un membre du bureau peut lui réserver un panier.' end;
  end if;
  select * into e from public.evenements where id = evt and (publie or public.est_equipe()) for update;
  if e.id is null or e.type <> 'distribution' then raise exception 'Cette distribution n''existe pas.'; end if;
  if e.jour < current_date then raise exception 'Cette distribution est passée.'; end if;
  if e.paniers_max is not null and (select count(*) from public.reservations where evenement_id = e.id and statut <> 'annulee') >= e.paniers_max then
    raise exception 'Il n''y a plus de panier pour cette date.';
  end if;
  begin
    insert into public.reservations (foyer_id, evenement_id, semaine)
    values (f.id, e.id, date_trunc('week', e.jour)::date) returning * into r;
  exception when unique_violation then
    raise exception '%', case when pour_foyer is null then 'Vous avez déjà un panier réservé cette semaine.' else 'Ce foyer a déjà un panier cette semaine.' end;
  end;
  return r;
end
$$;

revoke execute on function public.reserver_panier(uuid, uuid) from public, anon;
grant execute on function public.reserver_panier(uuid, uuid) to authenticated;
