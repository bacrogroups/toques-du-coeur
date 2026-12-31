-- Les demandes publiques passent par la fonction « deposer-demande », qui vérifie le captcha.
-- À appliquer APRÈS le déploiement de la fonction et la mise en ligne du site qui l'utilise.
drop policy if exists "demandes : dépôt public" on public.demandes;
revoke insert on public.demandes from anon, authenticated;
revoke insert (prenom, nom, email, telephone, ville, souhait, message) on public.demandes from anon, authenticated;
