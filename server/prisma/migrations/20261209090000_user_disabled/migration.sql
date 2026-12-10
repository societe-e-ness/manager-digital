-- Désactivation d'un Utilisateur : null = actif. Désactivé, il ne peut plus se connecter,
-- et ses sessions comme ses jetons du Plugin WP sont révoqués.
ALTER TABLE "users" ADD COLUMN "disabled_at" TIMESTAMP(3);
