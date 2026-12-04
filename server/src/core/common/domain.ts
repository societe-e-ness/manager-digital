/**
 * Le domaine d'un Site tel que le Manager Digital le range, à partir d'une adresse :
 * nom d'hôte en minuscules, sans schéma, chemin, port, `www.` ni point final.
 *   "https://www.Exemple.fr/blog/" → "exemple.fr"
 * L'Administration l'enregistre ainsi, et le serveur d'autorisation du Plugin WP retrouve un Site
 * par la même fonction : les deux restent forcément d'accord.
 * Lève une TypeError si l'adresse n'en est pas une.
 */
export function siteDomain(address: string): string {
  const url = /^[a-z][a-z\d+.-]*:\/\//i.test(address) ? address : `https://${address}`;
  return new URL(url).hostname
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^www\./, "");
}

/**
 * Les domaines enregistrés qui désignent ce Site : le domaine, et sa forme en `www.`
 * que peuvent encore porter des Sites saisis en base avant l'Administration.
 */
export function domainVariants(domain: string) {
  return [domain, `www.${domain}`];
}

/** Un nom d'hôte public : des étiquettes séparées par des points, et une extension qui commence par une lettre. */
const HOSTNAME =
  /^(?=.{1,253}$)(?:[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?\.)+[a-z](?:[a-z\d-]{0,61}[a-z\d])?$/;

/** Le domaine peut-il être celui d'un Site ? (ni adresse IP, ni nom sans point comme localhost) */
export function isSiteDomain(domain: string) {
  return HOSTNAME.test(domain);
}
