-- Double authentification facultative pour l'équipe (bureau et bénévoles).
-- Tant qu'une personne ne l'a pas activée, rien ne change pour elle.
-- Dès qu'elle l'active, sa session n'a accès à la gestion qu'après le code de son téléphone (niveau aal2).

create or replace function public.double_auth_ok() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified')
$$;

create or replace function public.est_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()) and role = 'admin') and public.double_auth_ok()
$$;

create or replace function public.est_equipe() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid())) and public.double_auth_ok()
$$;

-- Qui a activé la double authentification dans l'équipe.
create or replace function public.equipe_double_auth() returns setof uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.est_equipe() then raise exception 'Réservé à l''équipe.' using errcode = '42501'; end if;
  return query select distinct f.user_id from auth.mfa_factors f join public.admins a on a.user_id = f.user_id where f.status = 'verified';
end
$$;

-- Téléphone perdu ou changé : le bureau désactive la double authentification d'un membre, qui pourra la remettre.
create or replace function public.retirer_double_auth(membre uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.est_admin() then raise exception 'Réservé au bureau.' using errcode = '42501'; end if;
  if not exists (select 1 from public.admins a where a.user_id = membre) then raise exception 'Cette personne ne fait pas partie de l''équipe.'; end if;
  delete from auth.mfa_factors f where f.user_id = membre;
end
$$;

revoke all on function public.double_auth_ok(), public.equipe_double_auth(), public.retirer_double_auth(uuid) from public, anon;
grant execute on function public.double_auth_ok(), public.equipe_double_auth(), public.retirer_double_auth(uuid) to authenticated;
