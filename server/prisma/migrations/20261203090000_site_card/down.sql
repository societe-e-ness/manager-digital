-- Retour arrière de 20261203090000_site_card : retire le nom et la description des Sites.
--   npx prisma db execute --file prisma/migrations/20261203090000_site_card/down.sql
--   puis supprimer la ligne de cette migration dans _prisma_migrations.
ALTER TABLE "site" DROP COLUMN "description",
DROP COLUMN "name";
