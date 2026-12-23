-- Intégrations Google (spec Avis Google, ticket 02) : un deuxième fournisseur, à côté de Meta.
-- Google donne un jeton d'accès d'une heure et un jeton de renouvellement durable, stocké chiffré.
ALTER TYPE "integration_provider" ADD VALUE 'GOOGLE';

ALTER TABLE "integration" ADD COLUMN "refresh_token" TEXT;
