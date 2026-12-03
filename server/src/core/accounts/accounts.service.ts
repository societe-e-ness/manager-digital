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
    return this.db.client.findMany({
      select: CLIENT_VIEW,
      orderBy: { name: "asc" },
    });
  }

  async createClient(input: ClientInput) {
    try {
      return await this.db.client.create({ data: input, select: CLIENT_VIEW });
    } catch (e) {
      throw (await this.clientConflict(input, e)) ?? e;
    }
  }

  /** Un champ absent (`undefined`) n'est pas modifié, un champ `null` est effacé. */
  async updateClient(id: number, input: Partial<ClientInput>) {
    try {
      return await this.db.client.update({
        where: { id },
        data: input,
        select: CLIENT_VIEW,
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")
        throw clientNotFound(id);
      throw (await this.clientConflict(input, e, id)) ?? e;
    }
  }

  /**
   * Supprime un Client qui n'a plus de Site ; ses liens Utilisateur–Client et ses Intégrations
   * partent avec lui (cascades). La condition « sans Site » est posée dans le DELETE lui-même, plutôt
   * que comptée avant : la fenêtre où un Site créé en parallèle partirait en cascade est minime
   * (pas de verrou, suffisant tant que les Sites ne se créent que dans l'Administration).
   */
  async deleteClient(id: number) {
    const { count } = await this.db.client.deleteMany({
      where: { id, sites: { none: {} } },
    });
    if (count) return;
    const client = await this.db.client.findUnique({
      where: { id },
      select: { _count: { select: { sites: true } } },
    });
    if (!client) throw clientNotFound(id);
    const siteCount = client._count.sites;
    throw new ProblemException(
      HttpStatus.CONFLICT,
      "client-has-sites",
      "Le Client a des Sites",
      `Ce Client a encore ${siteCount} Site${siteCount > 1 ? "s" : ""} : supprimez-les d'abord`,
      { siteCount },
    );
  }

  /**
   * Traduit une violation d'unicité (nom sans tenir compte des majuscules, SIRET) en 409.
   * On relit la base plutôt que les métadonnées de l'erreur, qui varient selon l'adaptateur
   * et ne nomment pas toujours l'index sur expression `lower(name)`.
   */
  private async clientConflict(
    input: Partial<ClientInput>,
    e: unknown,
    exceptId?: number,
  ) {
    if (
      !(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
    )
      return null;
    if (
      input.siret &&
      (await this.db.client.findFirst({
        where: { siret: input.siret, id: { not: exceptId } },
        select: { id: true },
      }))
    ) {
      return new ProblemException(
        HttpStatus.CONFLICT,
        "client-siret-taken",
        "SIRET déjà utilisé",
        `Le SIRET ${input.siret} appartient déjà à un autre Client`,
      );
    }
    return new ProblemException(
      HttpStatus.CONFLICT,
      "client-name-taken",
      "Nom déjà utilisé",
      input.name
        ? `Un Client s'appelle déjà « ${input.name} » (sans tenir compte des majuscules)`
        : "Un autre Client porte déjà ce nom (sans tenir compte des majuscules)",
    );
  }

  /** Lit le corps d'un Client : espaces en bord retirés, champs vides → null. En création, tout est lu. */
  parseClientInput(body: unknown): ClientInput;
  /** En modification (`partial`) : un champ absent reste `undefined`, Prisma n'y touche pas. */
  parseClientInput(
    body: unknown,
    opts: { partial: true },
  ): Partial<ClientInput>;
  parseClientInput(
    body: unknown,
    { partial = false } = {},
  ): Partial<ClientInput> {
    const fields = (
      typeof body === "object" && body !== null ? body : {}
    ) as Record<string, unknown>;
    // absent → undefined en modification (null en création) ; null ou vide → null ; sinon le texte nettoyé
    const text = (key: string) => {
      const value = fields[key];
      if (value === undefined) return partial ? undefined : null;
      if (value === null) return null;
      if (typeof value !== "string")
        throw invalidClient(`${key} : texte attendu`);
      return value.trim() || null;
    };

    // absent en modification : on garde le nom ; vide : refusé, un Client a toujours un nom
    const name = text("name");
    if (name === null) throw invalidClient("name requis");
    const contactEmail = text("contactEmail");
    if (contactEmail && !EMAIL.test(contactEmail))
      throw invalidClient("contactEmail : adresse e-mail invalide");
    // pas de `?? null` ici : un SIRET absent en modification doit rester `undefined`
    const rawSiret = text("siret");
    const siret = rawSiret ? rawSiret.replace(/\s/g, "") : rawSiret;
    if (siret && !/^\d{14}$/.test(siret))
      throw invalidClient("siret : 14 chiffres attendus");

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

function clientNotFound(id: number) {
  return new ProblemException(
    HttpStatus.NOT_FOUND,
    "client-not-found",
    "Client introuvable",
    `Client ${id} introuvable`,
  );
}

function invalidClient(detail: string) {
  return new ProblemException(
    HttpStatus.BAD_REQUEST,
    "client-invalid-request",
    "Client invalide",
    detail,
  );
}
