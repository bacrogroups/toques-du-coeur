-- 1. Relier un compte en ligne à la fiche créée par le bureau (adhésion papier).
--    Quand un adhérent papier crée son compte, il obtient une deuxième fiche. Le bureau les réunit :
--    la fiche papier est gardée (numéro, carte, historique), elle reçoit le compte et ce qui s'y rattache.
create or replace function public.relier_compte(fiche uuid, compte uuid) returns void
language plpgsql security definer set search_path = '' as
$$
declare
  a public.foyers;  -- la fiche papier, gardée
  b public.foyers;  -- la fiche née avec le compte, absorbée
begin
  if not public.est_admin() then raise exception 'Réservé au bureau.' using errcode = '42501'; end if;
  perform 1 from public.foyers f where f.id in (fiche, compte) order by f.id for update;
  select * into a from public.foyers f where f.id = fiche;
  select * into b from public.foyers f where f.id = compte;
  if a.id is null or b.id is null or a.id = b.id then raise exception 'Fiche introuvable.'; end if;
  if a.user_id is not null then raise exception 'Cette fiche a déjà un compte en ligne.'; end if;
  if b.user_id is null then raise exception 'La fiche choisie n''a pas de compte en ligne.'; end if;

  -- Un seul panier par semaine : si les deux fiches en ont un, on garde celui qui est retiré, sinon celui de la fiche papier.
  if exists (select 1 from public.reservations x join public.reservations y on y.semaine = x.semaine
             where x.foyer_id = a.id and y.foyer_id = b.id and x.statut = 'retiree' and y.statut = 'retiree') then
    raise exception 'Les deux fiches ont chacune un panier retiré la même semaine : ce sont peut-être deux foyers différents.';
  end if;
  update public.reservations x set statut = 'annulee'
    where x.foyer_id = a.id and x.statut = 'reservee'
      and exists (select 1 from public.reservations y where y.foyer_id = b.id and y.semaine = x.semaine and y.statut = 'retiree');
  update public.reservations y set statut = 'annulee'
    where y.foyer_id = b.id and y.statut = 'reservee'
      and exists (select 1 from public.reservations x where x.foyer_id = a.id and x.semaine = y.semaine and x.statut <> 'annulee');

  update public.reservations set foyer_id = a.id where foyer_id = b.id;
  update public.candidatures_benevoles set foyer_id = a.id where foyer_id = b.id;
  update public.locations set foyer_id = a.id where foyer_id = b.id;
  update public.paiements set foyer_id = a.id where foyer_id = b.id;
  update public.demandes set foyer_id = a.id where foyer_id = b.id;

  delete from public.foyers f where f.id = b.id;
  update public.foyers f set
    user_id = b.user_id,
    email = b.email,
    telephone = coalesce(a.telephone, b.telephone),
    ville = coalesce(a.ville, b.ville),
    rappel = b.rappel,
    -- Une suspension reste une suspension ; sinon une adhésion validée sur l'une des fiches compte.
    statut = case when 'suspendu' in (a.statut, b.statut) then 'suspendu' when 'actif' in (a.statut, b.statut) then 'actif' else a.statut end,
    adhesion_fin = greatest(a.adhesion_fin, b.adhesion_fin)
  where f.id = a.id;
end
$$;
revoke execute on function public.relier_compte(uuid, uuid) from public, anon;
grant execute on function public.relier_compte(uuid, uuid) to authenticated;

-- 2. Supprimer un adhérent efface aussi les demandes qu'il a envoyées par le formulaire.
--    Par e-mail seulement si aucune autre fiche n'a la même adresse (doublons, couples).
create or replace function public.supprimer_foyer(foyer uuid) returns void
language plpgsql security definer set search_path = '' as
$$
declare uid uuid; adresse text;
begin
  if not public.est_admin() then raise exception 'Réservé au bureau.' using errcode = '42501'; end if;
  select f.user_id, lower(trim(f.email)) into uid, adresse from public.foyers f where f.id = foyer;
  if not found then raise exception 'Adhérent introuvable.'; end if;
  if uid is not null and exists (select 1 from public.admins a where a.user_id = uid) then
    raise exception 'Cette personne fait partie de l''équipe : retirez d''abord son accès à la gestion.';
  end if;
  if uid is not null and exists (select 1 from public.collectivites c where c.user_id = uid) then
    raise exception 'Ce compte sert aussi à une collectivité : il ne peut pas être supprimé ici.';
  end if;
  delete from public.demandes d where d.foyer_id = foyer
    or (lower(trim(d.email)) = adresse
        and not exists (select 1 from public.foyers x where x.id <> foyer and lower(trim(x.email)) = adresse));
  delete from public.foyers f where f.id = foyer;
  if uid is not null then delete from auth.users u where u.id = uid; end if;
end
$$;
