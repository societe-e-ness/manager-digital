import { HttpStatus } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { ProblemException } from "../common/problems/problem.exception";

// Commun aux services de l'Administration (Clients et Sites, Utilisateurs).

// --- Lecture des corps de requête (validation manuelle) ----------------------

/** Volontairement simple : une seule @, rien de vide autour, un point dans le domaine. */
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Le corps d'une requête, vu comme un objet (vide s'il n'en est pas un). */
export function asFields(body: unknown) {
  return (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
}

/** Un champ texte du corps : absent → undefined, null ou vide → null, sinon nettoyé des espaces en bord. */
export function readText(
  fields: Record<string, unknown>,
  key: string,
  invalid: (detail: string) => ProblemException,
) {
  const value = fields[key];
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== "string") throw invalid(`${key} : texte attendu`);
  return value.trim() || null;
}

/** La liste `features` d'un corps : absente → undefined ; sinon des slugs, sans doublon. */
export function readSlugs(value: unknown, invalid: (detail: string) => ProblemException) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every((s) => typeof s === "string")) {
    throw invalid("features : liste de slugs attendue");
  }
  return [...new Set(value)];
}

// --- Erreurs ------------------------------------------------------------------

/** P2002 : violation d'unicité ; P2025 : enregistrement introuvable. */
export function isPrismaError(e: unknown, code: "P2002" | "P2025") {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === code;
}

export function clientNotFound(id: number) {
  return new ProblemException(HttpStatus.NOT_FOUND, "client-not-found", "Client introuvable", `Client ${id} introuvable`);
}

export function siteNotFound(id: number) {
  return new ProblemException(HttpStatus.NOT_FOUND, "site-not-found", "Site introuvable", `Site ${id} introuvable`);
}
