import { useEffect, type ReactNode } from 'react'

const EMAIL = 'lestoquesducoeur@gmail.com'
const TEL = '06 45 84 22 15'

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return <section><h2>{titre}</h2>{children}</section>
}

/** Mentions légales et confidentialité, sur une seule page (/mentions-legales). */
export default function Legal() {
  useEffect(() => {
    document.title = 'Mentions légales et confidentialité · Les Toqués du Cœur'
    // La page est dessinée après le chargement : on rejoint nous-mêmes l'ancre demandée.
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
  }, [])
  return (
    <>
      <header className="nav">
        <a className="brand" href="/" aria-label="Les Toqués du Cœur, accueil"><img src="/assets/logo.png" alt="Les Toqués du Cœur" /></a>
        <nav aria-label="Navigation principale"><a href="/">Retour au site</a></nav>
      </header>
      <main className="textes">
        <h1>Mentions légales et confidentialité</h1>

        <Bloc titre="Qui édite ce site">
          <p>Les Toqués du Cœur, association loi 1901, 64 rue Charles Debarge, 62440 Harnes.</p>
          <ul>
            <li>RNA : W627011133</li>
            <li>SIRET : 995 188 547 00013</li>
            <li>E-mail : <a href={`mailto:${EMAIL}`}>{EMAIL}</a></li>
            <li>Téléphone : <a href="tel:+33645842215">{TEL}</a></li>
          </ul>
          <p>Directeur de la publication : Vincent Bacro, président de l'association.</p>
          <p>Conception du site : Studio Instinct. Photos : Les Toqués du Cœur.</p>
        </Bloc>

        <Bloc titre="Qui héberge ce site">
          <p>Netlify, Inc., 101 2nd Street, San Francisco, CA 94105, États-Unis, <a href="https://www.netlify.com" target="_blank" rel="noopener">netlify.com</a>.</p>
          <p>Les comptes, les adhésions et les réservations sont enregistrés chez Supabase, sur des serveurs situés à Paris.</p>
        </Bloc>

        <div id="confidentialite">
          <Bloc titre="Vos informations personnelles">
            <p>L'association est responsable de vos informations. Voici celles que nous utilisons, et pourquoi.</p>
            <ul>
              <li><b>Formulaire de contact</b> : nom, prénom, e-mail, téléphone, ville et message, pour vous répondre.</li>
              <li><b>Fiche d'adhésion papier</b> : coordonnées, composition du foyer, ressources et charges, pour étudier votre demande, gérer l'adhésion et organiser les retraits.</li>
              <li><b>Espace adhérent</b> : nom, prénom, e-mail, téléphone, ville, nombre de personnes du foyer, adhésion, paiements et réservations, pour préparer les paniers.</li>
              <li><b>Espace collectivités</b> : coordonnées de la structure et de son contact, commandes de paniers, pour les préparer et les suivre.</li>
            </ul>
            <p>Nous les utilisons pour répondre à vos demandes et gérer votre adhésion ou vos commandes. Sans les champs obligatoires, nous ne pouvons pas le faire. Les autres sont facultatifs.</p>
          </Bloc>
        </div>

        <Bloc titre="Qui y a accès">
          <p>Seulement le bureau et les bénévoles qui organisent les distributions. Vos informations ne sont ni vendues, ni louées, ni utilisées pour de la publicité.</p>
          <p>Des services techniques nous aident à faire fonctionner le site :</p>
          <ul>
            <li>Supabase conserve les comptes et les demandes, à Paris.</li>
            <li>Netlify affiche le site et reçoit votre adresse IP. Cette société est américaine et adhère au cadre de protection des données entre l'Union européenne et les États-Unis.</li>
            <li>Google fournit les polices d'écriture et la fiche à télécharger. Il reçoit alors votre adresse IP.</li>
            <li>Cloudflare vérifie que les formulaires sont remplis par une personne et non par un robot. Il reçoit votre adresse IP et des informations sur votre navigateur.</li>
            <li>Le service public geo.api.gouv.fr trouve votre ville à partir du code postal.</li>
          </ul>
        </Bloc>

        <Bloc titre="Combien de temps nous les gardons">
          <p>Votre fiche d'adhérent : pendant votre adhésion, puis 3 ans au plus après votre départ.</p>
          <p>Un message envoyé par le formulaire : le temps de traiter votre demande, puis jusqu'à sa suppression par le bureau.</p>
          <p>Vous pouvez demander leur suppression à tout moment.</p>
        </Bloc>

        <Bloc titre="Vos droits">
          <p>Vous pouvez demander à voir vos informations, à les corriger, à les supprimer ou à en recevoir une copie. Vous pouvez aussi demander d'en limiter l'usage ou vous y opposer.</p>
          <p>Écrivez à <a href={`mailto:${EMAIL}`}>{EMAIL}</a> ou appelez le <a href="tel:+33645842215">{TEL}</a>. Nous répondons dans un délai d'un mois.</p>
          <p>Si notre réponse ne vous convient pas, vous pouvez saisir la <a href="https://www.cnil.fr/fr/plaintes" target="_blank" rel="noopener">CNIL</a>.</p>
        </Bloc>

        <Bloc titre="Cookies">
          <p>Ce site n'utilise ni cookie publicitaire ni mesure d'audience. Si vous vous connectez à un espace, votre navigateur garde seulement de quoi rester connecté.</p>
        </Bloc>
      </main>
    </>
  )
}
