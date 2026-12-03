import { HttpStatus, Injectable } from "@nestjs/common";
import { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../database/database.service";
import { ProblemException } from "../common/problems/problem.exception";
import { domainVariants, isSiteDomain, siteDomain } from "../common/domain";
import {
  ADMIN_FEATURE_PREFIX,
  isAdminFeature,
} from "../authorization/admin-features";

/** Ce que l'Administration montre d'un Site ; ses Fonctionnalités sont mises à plat par `toSiteView`. */
const SITE_VIEW = {
  id: true,
  domain: true,
  name: true,
  description: true,
  features: {
    select: { feature: { select: { slug: true } } },
    orderBy: { feature: { slug: "asc" } },
  },
} as const;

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
  sites: { select: SITE_VIEW, orderBy: { domain: "asc" } },
} as const;

type WithFeatures = { features: { feature: { slug: string } }[] };

/** Les Fonctionnalités du Site en liste de slugs. */
function toSiteView<S extends WithFeatures>({ features, ...site }: S) {
  return { ...site, features: features.map((f) => f.feature.slug) };
}

function toClientView<C extends { sites: WithFeatures[] }>({
  sites,
  ...client
}: C) {
  return { ...client, sites: sites.map((s) => toSiteView(s)) };
}

/** Les informations d'un Client saisies dans l'Administration, une fois nettoyées. */
export interface ClientInput {
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  siret: string | null;
}

/** Un Site saisi dans l'Administration, une fois nettoyé : `domain` normalisé, `features` en slugs. */
export interface SiteInput {
  domain: string;
  name: string;
  description: string | null;
  features: string[];
}

/** Une modification de Site : un champ absent n'est pas modifié ; `features` remplace toute la liste. */
export interface SitePatch {
  name?: string;
  description?: string | null;
  features?: string[];
}

/** Clients et Sites : ce qui existe dans le Manager Digital (Administration, réservée à l'agence). */
@Injectable()
export class AccountsService {
  constructor(private readonly db: DatabaseService) {}

  async listClients() {
    const clients = await this.db.client.findMany({
      select: CLIENT_VIEW,
      orderBy: { name: "asc" },
    });
    return clients.map((c) => toClientView(c));
  }

  async createClient(input: ClientInput) {
    try {
      return toClientView(
        await this.db.client.create({ data: input, select: CLIENT_VIEW }),
      );
    } catch (e) {
      throw (await this.clientConflict(input, e)) ?? e;
    }
  }

  /** Un champ absent (`undefined`) n'est pas modifié, un champ `null` est effacé. */
  async updateClient(id: number, input: Partial<ClientInput>) {
    try {
      return toClientView(
        await this.db.client.update({
          where: { id },
          data: input,
          select: CLIENT_VIEW,
        }),
      );
    } catch (e) {
      if (isPrismaError(e, "P2025")) throw clientNotFound(id);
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
    if (!isPrismaError(e, "P2002")) return null;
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
    const fields = asFields(body);
    // absent → undefined en modification (null en création) ; null ou vide → null ; sinon le texte nettoyé
    const text = (key: string) => {
      const value = readText(fields, key, invalidClient);
      return value === undefined && !partial ? null : value;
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

  // --- Sites ---------------------------------------------------------------

  /** Les Fonctionnalités qu'on peut ouvrir sur un Site : toutes, sauf celles d'Administration. */
  async listFeatures() {
    const features = await this.db.feature.findMany({
      where: { NOT: { slug: { startsWith: ADMIN_FEATURE_PREFIX } } },
      select: { slug: true, label: true },
      orderBy: { slug: "asc" },
    });
    // `label` en base, `name` dans l'API, comme le nom d'un Client ou d'un Site
    return features.map(({ slug, label }) => ({ slug, name: label }));
  }

  async createSite(clientId: number, input: SiteInput) {
    // la requête d'abord (400), le Client ensuite (404), puis le domaine (409)
    const features = await this.siteFeatures(input.features);
    const client = await this.db.client.findUnique({
      where: { id: clientId },
      select: { id: true },
    });
    if (!client) throw clientNotFound(clientId);
    // l'index unique ne voit pas un ancien Site enregistré en www. : on le cherche avant
    const taken = await this.domainTaken(input.domain);
    if (taken) throw taken;
    try {
      const site = await this.db.site.create({
        data: {
          domain: input.domain,
          name: input.name,
          description: input.description,
          client_id: clientId,
          features: { create: features.map((f) => ({ feature_id: f.id })) },
        },
        select: SITE_VIEW,
      });
      return toSiteView(site);
    } catch (e) {
      // un Site créé entre-temps avec le même domaine
      if (isPrismaError(e, "P2002")) throw (await this.domainTaken(input.domain)) ?? e;
      throw e;
    }
  }

  /**
   * Retirer une Fonctionnalité du Site la ferme sur ce Site pour tous ses Utilisateurs (plafond
   * appliqué par RightsService), sans toucher à leurs Packs ni à leurs surcharges.
   */
  async updateSite(id: number, patch: SitePatch) {
    const features =
      patch.features && (await this.siteFeatures(patch.features));
    try {
      const site = await this.db.site.update({
        where: { id },
        data: {
          name: patch.name,
          description: patch.description,
          ...(features && {
            features: {
              deleteMany: {},
              create: features.map((f) => ({ feature_id: f.id })),
            },
          }),
        },
        select: SITE_VIEW,
      });
      return toSiteView(site);
    } catch (e) {
      if (isPrismaError(e, "P2025")) throw siteNotFound(id);
      throw e;
    }
  }

  /**
   * Supprime un Site. Partent avec lui (cascades) : ses Fonctionnalités, les Packs et surcharges
   * propres à ce Site, les codes et autorisations du Plugin WP, les Publications. Ses Ressources
   * restent, détachées (`site_id` à null).
   */
  async deleteSite(id: number) {
    try {
      await this.db.site.delete({ where: { id } });
    } catch (e) {
      if (isPrismaError(e, "P2025")) throw siteNotFound(id);
      throw e;
    }
  }

  /** Les Fonctionnalités du Site demandées, toutes connues et aucune d'Administration (400 sinon). */
  private async siteFeatures(slugs: string[]) {
    const admin = slugs.filter(isAdminFeature);
    if (admin.length > 0) {
      throw invalidSite(
        `features : ${admin.join(", ")} relève de l'Administration, jamais d'un Site`,
      );
    }
    const found = await this.db.feature.findMany({
      where: { slug: { in: slugs } },
      select: { id: true, slug: true },
    });
    const unknown = slugs.filter((s) => !found.some((f) => f.slug === s));
    if (unknown.length > 0) {
      throw invalidSite(`features : Fonctionnalité inconnue (${unknown.join(", ")})`);
    }
    return found;
  }

  /** Le 409 d'un domaine déjà pris (avec ou sans www.), avec le Client qui le possède ; null s'il est libre. */
  private async domainTaken(domain: string) {
    const owner = await this.db.site.findFirst({
      where: { domain: { in: domainVariants(domain) } },
      select: { client: { select: { id: true, name: true } } },
    });
    if (!owner) return null;
    return new ProblemException(
      HttpStatus.CONFLICT,
      "site-domain-taken",
      "Domaine déjà utilisé",
      `Le domaine ${domain} est déjà un Site du Client « ${owner.client.name} »`,
      { clientId: owner.client.id, clientName: owner.client.name },
    );
  }

  /** Lit le corps d'une création de Site : domaine normalisé, nom requis, Fonctionnalités en slugs. */
  parseSiteInput(body: unknown): SiteInput {
    const fields = asFields(body);
    const rawDomain = readText(fields, "domain", invalidSite);
    if (!rawDomain) throw invalidSite("domain requis");
    const domain = normalizeDomain(rawDomain);
    const name = readText(fields, "name", invalidSite);
    if (!name) throw invalidSite("name requis");
    return {
      domain,
      name,
      description: readDescription(fields) ?? null,
      features: readSlugs(fields.features) ?? [],
    };
  }

  /**
   * Lit le corps d'une modification de Site : `name`, `description`, `features`, tous facultatifs.
   * Le domaine (400 `site-domain-immutable`) et le Client du Site sont figés.
   */
  parseSitePatch(body: unknown): SitePatch {
    const fields = asFields(body);
    if ("domain" in fields) {
      throw new ProblemException(
        HttpStatus.BAD_REQUEST,
        "site-domain-immutable",
        "Domaine non modifiable",
        "Le domaine d'un Site ne se modifie pas : le Plugin WP le retrouve grâce à lui",
      );
    }
    if ("clientId" in fields) {
      throw invalidSite("clientId : un Site ne change pas de Client");
    }
    // absent : on garde le nom ; vide : refusé, un Site a toujours un nom
    const name = readText(fields, "name", invalidSite);
    if (name === null) throw invalidSite("name requis");
    return {
      name,
      description: readDescription(fields),
      features: readSlugs(fields.features),
    };
  }
}

/** Volontairement simple : une seule @, rien de vide autour, un point dans le domaine. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DESCRIPTION_MAX = 1000;

/** P2002 : violation d'unicité ; P2025 : enregistrement introuvable. */
function isPrismaError(e: unknown, code: "P2002" | "P2025") {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === code;
}

/** Le corps d'une requête, vu comme un objet (vide s'il n'en est pas un). */
function asFields(body: unknown) {
  return (typeof body === "object" && body !== null ? body : {}) as Record<
    string,
    unknown
  >;
}

/** Un champ texte du corps : absent → undefined, null ou vide → null, sinon nettoyé des espaces en bord. */
function readText(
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

/** Une adresse collée ramenée au domaine du Site, qui doit être un nom d'hôte valide. */
function normalizeDomain(address: string) {
  let domain: string;
  try {
    domain = siteDomain(address);
  } catch {
    throw invalidSite(`domain : « ${address} » n'est pas une adresse valide`);
  }
  if (!isSiteDomain(domain)) {
    throw invalidSite(`domain : « ${domain} » n'est pas un nom de domaine valide`);
  }
  return domain;
}

/** La description d'un Site : comme un champ texte, `DESCRIPTION_MAX` caractères au plus une fois nettoyée. */
function readDescription(fields: Record<string, unknown>) {
  const description = readText(fields, "description", invalidSite);
  if (description && description.length > DESCRIPTION_MAX) {
    throw invalidSite(`description : ${DESCRIPTION_MAX} caractères au plus`);
  }
  return description;
}

/** La liste `features` : absente → undefined ; sinon des slugs, sans doublon. */
function readSlugs(value: unknown) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || !value.every((s) => typeof s === "string")) {
    throw invalidSite("features : liste de slugs attendue");
  }
  return [...new Set(value)];
}

function siteNotFound(id: number) {
  return new ProblemException(
    HttpStatus.NOT_FOUND,
    "site-not-found",
    "Site introuvable",
    `Site ${id} introuvable`,
  );
}

function invalidSite(detail: string) {
  return new ProblemException(
    HttpStatus.BAD_REQUEST,
    "site-invalid-request",
    "Site invalide",
    detail,
  );
}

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
