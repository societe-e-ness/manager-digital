-- Fiche du Site : un nom (obligatoire) et une description (facultative).
-- Les Sites existants prennent leur domaine comme nom.
ALTER TABLE "site" ADD COLUMN "description" TEXT,
ADD COLUMN "name" TEXT;

UPDATE "site" SET "name" = "domain";

ALTER TABLE "site" ALTER COLUMN "name" SET NOT NULL;
