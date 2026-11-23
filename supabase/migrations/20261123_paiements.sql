-- Recettes : chaque adhésion réglée (validation, renouvellement, foyer créé « payé »)
-- laisse une ligne ici, datée du jour du paiement. Les paniers ne sont pas stockés ici :
-- ils comptent quand ils sont pointés « retirés » dans `reservations`.
-- Le paiement reste si le foyer est supprimé, pour garder le total juste.

create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  foyer_id uuid references public.foyers(id) on delete set null,
  type text not null default 'adhesion' check (type in ('adhesion')),
  montant numeric(8,2) not null check (montant >= 0),
  jour date not null default current_date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index paiements_jour on public.paiements (jour);

alter table public.paiements enable row level security;
create policy "paiements : équipe lecture" on public.paiements for select to authenticated using ((select public.est_equipe()));
create policy "paiements : admin création" on public.paiements for insert to authenticated with check ((select public.est_admin()));
create policy "paiements : admin suppression" on public.paiements for delete to authenticated using ((select public.est_admin()));
revoke all on public.paiements from anon;
revoke update on public.paiements from authenticated;
grant select, insert, delete on public.paiements to authenticated;

-- Reprise des adhésions déjà validées : la fin d'adhésion est fixée à « jour du paiement + 1 an - 1 jour »,
-- on retrouve donc le jour du paiement.
insert into public.paiements (foyer_id, type, montant, jour, created_by)
select id, 'adhesion', 15, (adhesion_fin + 1 - interval '1 year')::date, null
from public.foyers
where statut = 'actif' and adhesion_fin is not null;
