import { useEffect } from 'react'

const CONTACT = 'contact@eness.fr'

/**
 * Politique de confidentialité, publique (pas d'appel à l'API, pas de connexion) : c'est l'URL de
 * politique de confidentialité de l'app Meta, et `#suppression` celle des instructions de suppression
 * des données. Le contenu décrit ce que le serveur stocke réellement : à tenir à jour avec le schéma.
 */
export function ConfidentialitePage() {
  // rendue côté client : la page n'existe pas encore quand le navigateur cherche l'ancre
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])

  return (
    <main className="rs">
      <h1>Politique de confidentialité</h1>
      <p className="rs-muted">Dernière mise à jour : 8 décembre 2026</p>

      <section className="rs-card">
        <h2>Qui sommes-nous</h2>
        <p>
          Manager Digital est la plateforme de l'agence e-Ness pour piloter la présence digitale de ses clients : sites
          web, réseaux sociaux et contenus. Le responsable du traitement est Manager Digital, 2 rue Félix Le Dantec, 29000
          Quimper (<a href={`mailto:${CONTACT}`}>{CONTACT}</a>).
        </p>
        <p>
          Personne ne crée son propre compte : l'agence invite les utilisateurs de ses clients. Cette politique décrit
          les données que Manager Digital conserve et l'usage qui en est fait.
        </p>
      </section>

      <section className="rs-card">
        <h2>Données collectées</h2>
        <h3>Votre compte</h3>
        <ul>
          <li>Adresse e-mail et nom, saisis par l'agence lors de l'invitation.</li>
          <li>L'identifiant de votre compte e-Ness, si vous vous connectez par ce biais.</li>
          <li>Vos sessions de connexion et les droits que l'agence vous attribue sur les sites de votre entreprise.</li>
        </ul>
        <h3>Facebook et Instagram</h3>
        <p>Lorsque vous connectez un compte Facebook à Manager Digital, nous conservons :</p>
        <ul>
          <li>l'identifiant de votre compte Facebook et les permissions que vous avez accordées ;</li>
          <li>les jetons d'accès délivrés par Meta, chiffrés ;</li>
          <li>
            les pages Facebook, comptes Instagram professionnels et comptes publicitaires auxquels ce compte donne
            accès : identifiant, nom, photo et catégorie ;
          </li>
          <li>
            les publications envoyées depuis Manager Digital : texte, images, lien de l'article d'origine et lien de la
            publication sur le réseau.
          </li>
        </ul>
        <p>Nous ne collectons ni vos messages privés, ni votre liste d'amis, ni les données de vos abonnés.</p>
      </section>

      <section className="rs-card">
        <h2>Utilisation des données</h2>
        <p>Ces données servent uniquement à :</p>
        <ul>
          <li>vous connecter et limiter votre accès aux sites et réseaux sociaux de votre entreprise ;</li>
          <li>afficher les pages et comptes connectés, et les rattacher aux sites de votre entreprise ;</li>
          <li>publier sur ces pages et comptes les actualités que vous choisissez de diffuser ;</li>
          <li>vous montrer l'historique et l'état de ces publications.</li>
        </ul>
        <p>
          Elles ne sont ni vendues, ni louées, ni utilisées à des fins publicitaires. Les données obtenues de Meta ne
          servent qu'aux usages ci-dessus.
        </p>
      </section>

      <section className="rs-card">
        <h2>Partage</h2>
        <p>Vos données ne sont transmises qu'à :</p>
        <ul>
          <li>Meta, pour publier sur vos pages et comptes, à votre demande ;</li>
          <li>nos hébergeurs, Vercel (application) et Supabase (base de données), qui les stockent pour notre compte ;</li>
          <li>Infomaniak, qui achemine les e-mails de connexion ;</li>
          <li>l'agence e-Ness et les utilisateurs de votre entreprise autorisés sur les sites concernés.</li>
        </ul>
      </section>

      <section className="rs-card">
        <h2>Conservation</h2>
        <ul>
          <li>
            Les jetons d'accès Meta sont conservés jusqu'à la déconnexion du compte, ou jusqu'à leur expiration (environ
            60 jours sans renouvellement).
          </li>
          <li>Votre compte et l'historique des publications sont conservés tant que votre entreprise est suivie par l'agence.</li>
        </ul>
      </section>

      <section className="rs-card">
        <h2>Sécurité</h2>
        <ul>
          <li>Tous les échanges passent par HTTPS.</li>
          <li>Les jetons d'accès Meta sont chiffrés en base (AES-256-GCM).</li>
          <li>La connexion se fait par le compte e-Ness ou par un lien à usage unique, envoyé par e-mail et limité dans le temps.</li>
          <li>Chaque utilisateur n'accède qu'aux sites et fonctionnalités que l'agence lui a ouverts.</li>
        </ul>
      </section>

      <section className="rs-card" id="suppression">
        <h2>Suppression de vos données</h2>
        <p>Vous pouvez à tout moment retirer l'accès de Manager Digital à vos données Facebook et Instagram, et en demander la suppression.</p>
        <h3>1. Depuis Manager Digital</h3>
        <p>
          Ouvrez la page « Réseaux sociaux », puis cliquez sur « Déconnecter » à côté de votre compte Facebook. Les jetons
          d'accès sont supprimés immédiatement, ainsi que les pages et comptes auxquels plus aucune connexion ne mène.
        </p>
        <h3>2. Depuis Facebook</h3>
        <p>
          Dans Facebook, ouvrez « Paramètres et confidentialité », puis « Paramètres », puis « Intégrations
          professionnelles ». Sélectionnez Manager Digital et cliquez sur « Supprimer ». L'accès de Manager Digital cesse
          immédiatement.
        </p>
        <h3>3. Par e-mail</h3>
        <p>
          Pour supprimer l'ensemble de vos données, compte compris, écrivez à{' '}
          <a href={`mailto:${CONTACT}?subject=Suppression de mes données`}>{CONTACT}</a> en indiquant l'adresse e-mail de
          votre compte. Votre demande est traitée sous 30 jours, et nous vous confirmons la suppression par e-mail.
        </p>
      </section>

      <section className="rs-card">
        <h2>Vos droits</h2>
        <p>
          Conformément au Règlement général sur la protection des données (RGPD), vous disposez d'un droit d'accès, de
          rectification, d'effacement, de limitation, de portabilité et d'opposition sur vos données. Pour l'exercer,
          écrivez à <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
        </p>
        <p>
          Si vous estimez que vos droits ne sont pas respectés, vous pouvez adresser une réclamation à la CNIL
          (<a href="https://www.cnil.fr">www.cnil.fr</a>).
        </p>
      </section>

      <section className="rs-card">
        <h2>Contact</h2>
        <p>
          Manager Digital
          <br />
          2 rue Félix Le Dantec, 29000 Quimper
          <br />
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
        </p>
      </section>
    </main>
  )
}
