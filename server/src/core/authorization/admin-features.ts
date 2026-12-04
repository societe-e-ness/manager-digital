/**
 * Les Fonctionnalités d'Administration (`admin.*`) : réservées à l'agence, elles ne sont jamais
 * des Fonctionnalités du Site.
 */
export const ADMIN_FEATURE_PREFIX = "admin.";

export function isAdminFeature(slug: string) {
  return slug.startsWith(ADMIN_FEATURE_PREFIX);
}
