import { HttpStatus, Injectable } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../database/database.service";
import { ProblemException } from "../common/problems/problem.exception";

/** Ce que l'Administration montre d'un Client : ses informations et ses Sites. */
const CLIENT_VIEW = {
  id: true,
  name: true,
  contact_name: true,
  contact_email: true,
  contact_phone: true,
  address: true,
  siret: true,
  created_at: true,
  sites: { select: { id: true, domain: true }, orderBy: { domain: "asc" } },
} as const;

/** Les informations d'un Client saisies dans l'Administration, une fois nettoyées. */
export interface ClientInput {
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  siret: string | null;
}

/** Clients et Sites : ce qui existe dans le Manager Digital (Administration, réservée à l'agence). */
@Injectable()
export class AccountsService {
  constructor(private readonly db: DatabaseService) {}

  listClients() {
    return this.db.client.findMany({ select: CLIENT_VIEW, orderBy: { name: "asc" } });
  }

  async createClient(input: ClientInput) {
    try {
      return await this.db.client.create({ data: input, select: CLIENT_VIEW });
    } catch (e) {
      throw (await this.clientConflict(input, e)) ?? e;
    }
  }

  /**
   * Traduit une violation d'unicité (nom sans tenir compte des majuscules, SIRET) en 409.
   * On relit la base plutôt que les métadonnées de l'erreur, qui varient selon l'adaptateur
   * et ne nomment pas toujours l'index sur expression `lower(name)`.
   */
  private async clientConflict(input: ClientInput, e: unknown) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) return null;
    if (input.siret && (await this.db.client.findUnique({ where: { siret: input.siret }, select: { id: true } }))) {
      return new ProblemException(HttpStatus.CONFLICT, "client-siret-taken", "SIRET déjà utilisé",
        `Le SIRET ${input.siret} appartient déjà à un autre Client`);
    }
    return new ProblemException(HttpStatus.CONFLICT, "client-name-taken", "Nom déjà utilisé",
      `Un Client s'appelle déjà « ${input.name} » (sans tenir compte des majuscules)`);
  }

  /** Lit le corps d'une création de Client : espaces en bord retirés, champs vides → null. */
  parseClientInput(body: unknown): ClientInput {
    const fields = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
    const text = (key: string) => {
      const value = fields[key];
      if (value === undefined || value === null) return null;
      if (typeof value !== "string") throw invalidClient(`${key} : texte attendu`);
      return value.trim() || null;
    };

    const name = text("name");
    if (!name) throw invalidClient("name requis");
    const contactEmail = text("contactEmail");
    if (contactEmail && !EMAIL.test(contactEmail)) throw invalidClient("contactEmail : adresse e-mail invalide");
    const siret = text("siret")?.replace(/\s/g, "") ?? null;
    if (siret && !/^\d{14}$/.test(siret)) throw invalidClient("siret : 14 chiffres attendus");

    return {
      name,
      contact_name: text("contactName"),
      contact_email: contactEmail,
      contact_phone: text("contactPhone"),
      address: text("address"),
      siret,
    };
  }
}

/** Volontairement simple : une seule @, rien de vide autour, un point dans le domaine. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function invalidClient(detail: string) {
  return new ProblemException(HttpStatus.BAD_REQUEST, "client-invalid-request", "Client invalide", detail);
}
