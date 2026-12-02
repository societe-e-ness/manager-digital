-- Retour arrière de 20261202090000_client_card : retire la fiche du Client et ses index.
--   npx prisma db execute --file prisma/migrations/20261202090000_client_card/down.sql
--   puis supprimer la ligne de cette migration dans _prisma_migrations.
DROP INDEX "client_name_lower_key";
DROP INDEX "client_siret_key";
ALTER TABLE "client" DROP COLUMN "address",
DROP COLUMN "contact_email",
DROP COLUMN "contact_name",
DROP COLUMN "contact_phone",
DROP COLUMN "siret";
