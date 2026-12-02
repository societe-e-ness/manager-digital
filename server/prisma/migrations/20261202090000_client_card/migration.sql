-- Fiche du Client (Administration, ticket 01) : contact, adresse et SIRET, tous facultatifs.
-- AlterTable
ALTER TABLE "client" ADD COLUMN     "address" TEXT,
ADD COLUMN     "contact_email" TEXT,
ADD COLUMN     "contact_name" TEXT,
ADD COLUMN     "contact_phone" TEXT,
ADD COLUMN     "siret" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "client_siret_key" ON "client"("siret");

-- Nom de Client unique sans tenir compte des majuscules. Index sur expression, inconnu de Prisma.
-- Échoue si deux Clients existants ne diffèrent que par la casse : les renommer avant.
CREATE UNIQUE INDEX "client_name_lower_key" ON "client"(lower("name"));
